import { test } from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { createMachine } from '../src/core/physics';
import { parseRange } from '../server/model';
import { parseMachineOutput, validateMachine } from '../src/core/schema';
import { analyzeSketch, buildGeometry, exampleSketch } from '../src/core/sketch';
import { toMatterSource } from '../src/core/codegen';
import type { MachineSpec } from '../src/core/types';

const sample:MachineSpec={
  name:'试验小车',description:'双轮驱动车',
  bodies:[{id:'frame',shape:'rectangle',x:240,y:448,width:150,height:14,material:'wood'},{id:'wheel',shape:'circle',x:190,y:495,radius:34,material:'wood'}],
  joints:[{bodyA:'frame',bodyB:'wheel',x:190,y:495}],motors:[{bodyId:'wheel',speed:.07}],weapons:[],
};
test('local model supports large files, suffix ranges and rejects invalid ranges',()=>{
  const size=2969059328;
  assert.deepEqual(parseRange('bytes=2147483648-',size),{start:2147483648,end:size-1});
  assert.deepEqual(parseRange('bytes=-100',size),{start:size-100,end:size-1});
  assert.deepEqual(parseRange('bytes=0-900',100),{start:0,end:99});
  for(const bad of ['bytes=','bytes=-0','bytes=100-99','bytes=3000000000-','bytes=0-4,9-10','items=1-5','bytes=9007199254740999-'])assert.equal(parseRange(bad,size),null,bad);
});
test('model output tolerates code fences and validates references and finite coordinates',()=>{
  assert.equal(parseMachineOutput('```json\n'+JSON.stringify(sample)+'\n```').name,sample.name);
  assert.throws(()=>parseMachineOutput('Hello'),/完整/);
  assert.throws(()=>validateMachine({...sample,joints:[{bodyA:'missing',bodyB:'wheel',x:0,y:0}]}),/不存在/);
  assert.throws(()=>validateMachine({...sample,bodies:[{...sample.bodies[0],x:Infinity}]}),/必须在/);
  assert.throws(()=>validateMachine({...sample,bodies:[sample.bodies[0],sample.bodies[0]]}),/重复/);
  assert.throws(()=>validateMachine({...sample,motors:[{bodyId:'frame',speed:10}]}),/必须在/);
  assert.throws(()=>validateMachine({...sample,weapons:[{bodyId:'frame',offsetX:0,offsetY:0,speed:25,angle:-.5,interval:.001}]}),/必须在/);
});
test('compact AI plans preserve sketch geometry and validate every added reference',()=>{
  const plan={name:'新机关',description:'向右行驶',motors:[{bodyId:'wheel',speed:.06}],weapons:[],addJoints:[]};
  const spec=parseMachineOutput(JSON.stringify(plan),sample);
  assert.deepEqual(spec.bodies,validateMachine(sample).bodies);
  assert.deepEqual(spec.joints,validateMachine(sample).joints);
  assert.equal(spec.motors[0].speed,.06);
  assert.throws(()=>parseMachineOutput(JSON.stringify({...plan,motors:[{bodyId:'unknown',speed:.06}]}),sample),/不存在/);
});
test('all starter sketches compile into connected, finite geometry',()=>{
  for(const id of ['catapult','spider','ram']){
    const strokes=exampleSketch(id),features=analyzeSketch(strokes);
    const spec=validateMachine(buildGeometry(strokes));
    assert.ok(spec.bodies.length>=strokes.length);
    assert.ok(spec.joints.length>0);
    if(id!=='spider')assert.equal(features.filter(f=>f.kind==='wheel').length,2);
    const engine=Matter.Engine.create({constraintIterations:8});
    Matter.Composite.add(engine.world,Matter.Bodies.rectangle(700,560,1400,60,{isStatic:true}));
    const machine=createMachine(spec,engine.world);
    for(let i=0;i<180;i++){
      for(const motor of spec.motors)Matter.Body.setAngularVelocity(machine.bodies.get(motor.bodyId)!,motor.speed);
      Matter.Engine.update(engine,1000/60);
    }
    for(const body of machine.bodies.values())assert.ok(Number.isFinite(body.position.x)&&Number.isFinite(body.position.y),`${id} stays finite`);
    Matter.Composite.clear(engine.world,false);Matter.Engine.clear(engine);
  }
});
test('rotated-body pin joints start at the requested world anchor and remain joined',()=>{
  const spec={...sample,bodies:[{...sample.bodies[0],angle:-.6},sample.bodies[1]]};
  const engine=Matter.Engine.create({constraintIterations:8});
  const machine=createMachine(spec,engine.world),joint=machine.joints[0];
  const a=Matter.Constraint.pointAWorld(joint),b=Matter.Constraint.pointBWorld(joint);
  assert.ok(Matter.Vector.magnitude(Matter.Vector.sub(a,b))<.001);
  for(let i=0;i<240;i++)Matter.Engine.update(engine,1000/60);
  assert.ok(Matter.Constraint.currentLength(joint)<2);
});
test('exported JavaScript executes and reproduces bodies and constraints',async()=>{
  const source=toMatterSource(sample);
  const module=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const engine=Matter.Engine.create();const built=module.buildMachine(Matter,engine.world);
  assert.equal(Object.keys(built.bodies).length,2);assert.equal(built.joints.length,1);
  built.update(1000/60);Matter.Engine.update(engine,1000/60);
  assert.ok(Math.abs(built.bodies.wheel.angularVelocity-.07)<.001);
  built.dispose();assert.equal(Matter.Composite.allBodies(engine.world).length,0);
});
