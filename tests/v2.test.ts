import assert from 'node:assert/strict';
import test from 'node:test';
import Matter from 'matter-js';
import { compileSketch } from '../src/core/scene/compile';
import { validateDocument, validateScene } from '../src/core/scene/schema';
import { groupStrokes } from '../src/core/document/parts';
import { separationExample } from '../src/core/document/examples';
import { exampleSketch } from '../src/core/sketch';
import { importScene, migrateV1 } from '../src/core/migration/v1';
import { createSceneRuntime } from '../src/core/physics/sceneRuntime';
import { worldVisualPoints } from '../src/render/visuals';
import { toMatterSource } from '../src/core/codegen';

const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
test('three drawing styles preserve every original path, decoration and local transform',()=>{
  for(let style=0;style<3;style++){
    const document=separationExample(style),scene=compileSketch(document);
    assert.equal(scene.bodies.length,2);assert.equal(scene.entities.length,2);
    assert.equal(scene.visuals.length,document.strokes.length);
    assert.deepEqual(scene.document,document);
    assert.equal(scene.visuals.find(v=>v.strokeId==='paint')!.bodyId,'body_payload');
    const engine=Matter.Engine.create(),runtime=createSceneRuntime(Matter,scene,engine.world);
    for(const visual of scene.visuals){
      const body=runtime.bodies.get(visual.bodyId!)!,original=document.strokes.find(s=>s.id===visual.strokeId)!;
      worldVisualPoints(visual,body).forEach((p,i)=>assert.ok(distance(p,original.points[i])<1e-8));
    }
    const payload=runtime.bodies.get('body_payload')!;
    Matter.Body.setPosition(payload,{x:600,y:200});Matter.Body.setAngle(payload,Math.PI/2);
    const visual=scene.visuals.find(v=>v.strokeId==='paint')!,p=visual.points[0];
    assert.ok(distance(worldVisualPoints(visual,payload)[0],{x:600-p.y,y:200+p.x})<1e-8);
    runtime.dispose();assert.equal(Matter.Composite.allBodies(engine.world).length,0);
  }
});

test('grouping is atomic, preserves provenance and compiles multi-stroke structure into a compound',()=>{
  const original=separationExample(1),before=JSON.stringify(original);
  const grouped=groupStrokes({...original,parts:[]},['base_a','base_b'],{id:'frame',name:'车架',role:'structure'});
  const scene=compileSketch(grouped),body=scene.bodies.find(b=>b.partId==='frame')!;
  assert.equal(body.colliders.length,2);
  assert.equal(scene.visuals.filter(v=>v.bodyId===body.id).length,2);
  assert.equal(JSON.stringify(original),before);
  assert.throws(()=>groupStrokes(original,['missing'],{id:'bad',name:'无效',role:'structure'}),/有效/);
  const runtime=createSceneRuntime(Matter,scene,Matter.Engine.create().world);
  assert.equal(runtime.bodies.get(body.id)!.parts.length,3);
  assert.ok(Math.abs(runtime.bodies.get(body.id)!.mass-scene.bodies.find(b=>b.id===body.id)!.colliders.reduce((n,c)=>n+(c.shape==='rectangle'?c.width*c.height:Math.PI*c.radius*c.radius)*.002,0))<.01);
});

test('release removes both fixed anchors, preserves the actual object, and restores collision within the grace budget',()=>{
  const scene=compileSketch(separationExample(1)),engine=Matter.Engine.create({constraintIterations:8});
  const runtime=createSceneRuntime(Matter,scene,engine.world),payload=runtime.bodies.get('body_payload')!,base=runtime.bodies.get('body_base')!;
  const count=Matter.Composite.allBodies(engine.world).length;
  assert.equal(runtime.joints.length,2);
  for(let i=0;i<120;i++){runtime.update(1000/60);Matter.Engine.update(engine,1000/60);}
  assert.ok(runtime.joints.every(j=>Matter.Constraint.currentLength(j)<2));
  Matter.Body.setVelocity(payload,{x:2,y:-1});Matter.Body.setAngularVelocity(payload,.02);
  const pose={...payload.position},velocity={...payload.velocity},spin=payload.angularVelocity;
  assert.equal(runtime.detach('mount_payload'),true);
  assert.equal(runtime.detach('mount_payload'),false);
  assert.equal(runtime.detach('missing'),false);
  assert.equal(runtime.bodies.get('body_payload'),payload);
  assert.deepEqual(payload.position,pose);assert.deepEqual(payload.velocity,velocity);assert.equal(payload.angularVelocity,spin);
  assert.equal(runtime.joints.length,0);assert.equal(Matter.Composite.allConstraints(engine.world).length,0);
  assert.equal(Matter.Composite.allBodies(engine.world).length,count);
  for(let i=0;i<16;i++)runtime.update(1000/60);
  assert.notEqual(payload.collisionFilter.group,base.collisionFilter.group);
  for(const fixture of payload.parts)assert.equal(fixture.collisionFilter.group,payload.collisionFilter.group);
  Matter.Body.setPosition(payload,{...base.position});
  const collisions=Matter.Query.collides(payload,[base]);assert.ok(collisions.length>0);
  assert.ok(Matter.Detector.canCollide(payload.collisionFilter,base.collisionFilter));
  Matter.Body.setVelocity(payload,{x:0,y:0});Matter.Body.setVelocity(base,{x:0,y:0});
  let contacted=false;
  Matter.Events.on(engine,'collisionStart',event=>{if(event.pairs.some(p=>(p.bodyA.parent===payload&&p.bodyB.parent===base)||(p.bodyB.parent===payload&&p.bodyA.parent===base)))contacted=true;});
  Matter.Engine.update(engine,1000/60);assert.equal(contacted,true);
  const reset=createSceneRuntime(Matter,scene,Matter.Engine.create().world);
  assert.equal(reset.isDetached('mount_payload'),false);assert.equal(reset.joints.length,2);
});

test('overlapping released parts get only bounded temporary collision immunity',()=>{
  const scene=compileSketch(separationExample(1)),engine=Matter.Engine.create(),runtime=createSceneRuntime(Matter,scene,engine.world);
  const payload=runtime.bodies.get('body_payload')!,base=runtime.bodies.get('body_base')!;
  Matter.Body.setPosition(payload,{...base.position});
  runtime.detach('mount_payload');runtime.update(1000/60);
  assert.equal(payload.collisionFilter.group,base.collisionFilter.group);
  for(let i=0;i<16;i++)runtime.update(1000/60);
  assert.notEqual(payload.collisionFilter.group,base.collisionFilter.group);
});

test('V2 validation rejects invalid references, identity conflicts, unsupported programs and malformed appearance',()=>{
  const scene=compileSketch(separationExample());
  assert.deepEqual(importScene(JSON.parse(JSON.stringify(scene))),scene);
  assert.throws(()=>validateScene({...scene,schemaVersion:3}),/版本/);
  assert.throws(()=>validateScene({...scene,programs:[{id:'future'}]}),/programs/);
  assert.throws(()=>validateScene({...scene,bodies:[...scene.bodies,scene.bodies[0]]}),/重复/);
  assert.throws(()=>validateScene({...scene,joints:[{...scene.joints[0],bodyB:'missing'}]}),/不存在/);
  assert.throws(()=>validateScene({...scene,visuals:[{...scene.visuals[0],bodyId:'missing'}]}),/不存在/);
  assert.throws(()=>validateScene({...scene,visuals:scene.visuals.slice(1)}),/原始笔画/);
  assert.throws(()=>validateScene({...scene,bodies:[{...scene.bodies[0],x:Infinity}]}),/必须在/);
  assert.throws(()=>validateDocument({...scene.document,parts:[...scene.document.parts,{...scene.document.parts[0],id:'duplicate'}]}),/重复/);
  assert.throws(()=>validateScene({...scene,entities:scene.entities.map(e=>({...e,id:'other_'+e.id}))}),/所属关系/);
});

test('V1 migration runs rotated geometry, motors and physical projectiles without inventing artwork',()=>{
  const legacy={name:'兼容机关',description:'旧文件仍可运行',bodies:[{id:'base',shape:'rectangle',x:300,y:400,width:100,height:20,angle:-.5,material:'metal'}],joints:[{bodyA:'base',bodyB:null,x:300,y:400}],motors:[{bodyId:'base',speed:.05}],weapons:[{bodyId:'base',offsetX:20,offsetY:-20,speed:20,angle:-.3,interval:1}]};
  const scene=migrateV1(legacy),engine=Matter.Engine.create(),runtime=createSceneRuntime(Matter,scene,engine.world);
  assert.equal(scene.schemaVersion,2);assert.equal(scene.visuals.length,0);assert.equal(scene.provenance.source,'v1');
  assert.ok(runtime.joints.every(j=>Matter.Constraint.currentLength(j)<1e-8));
  const b=runtime.bodies.get('base')!;
  assert.ok(Math.abs(Math.atan2(b.vertices[1].y-b.vertices[0].y,b.vertices[1].x-b.vertices[0].x)+.5)<1e-8);
  runtime.update(1000/60);assert.ok(Math.abs(b.angularVelocity-.05)<1e-8);
  runtime.fire();assert.equal(Matter.Composite.allBodies(engine.world).length,2);
  runtime.dispose();assert.equal(Matter.Composite.allBodies(engine.world).length,0);
});

test('V2 code export executes the same runtime, including compound release and filtering',async()=>{
  const scene=compileSketch(separationExample(1));
  const module=await import('data:text/javascript;base64,'+Buffer.from(toMatterSource(scene)).toString('base64'));
  const engine=Matter.Engine.create(),runtime=module.buildMachine(Matter,engine.world);
  assert.deepEqual(module.scene,scene);
  assert.equal(Object.keys(runtime.bodies).length,2);
  assert.equal(runtime.bodies.body_payload.parts.length,3);
  assert.equal(runtime.detach('mount_payload'),true);runtime.update(300);Matter.Engine.update(engine,1000/60);
  assert.notEqual(runtime.bodies.body_payload.collisionFilter.group,runtime.bodies.body_base.collisionFilter.group);
  runtime.dispose();assert.equal(Matter.Composite.allBodies(engine.world).length,0);
});

test('all V1 starter drawings run through V2 compilation and remain finite',()=>{
  for(const id of ['catapult','spider','ram']){
    const scene=compileSketch({revision:0,strokes:exampleSketch(id),parts:[]}),engine=Matter.Engine.create({constraintIterations:8});
    const runtime=createSceneRuntime(Matter,scene,engine.world);
    Matter.Composite.add(engine.world,Matter.Bodies.rectangle(700,560,1400,60,{isStatic:true}));
    for(let i=0;i<240;i++){runtime.update(1000/60);Matter.Engine.update(engine,1000/60);}
    for(const b of runtime.bodies.values())assert.ok(Number.isFinite(b.position.x)&&Number.isFinite(b.position.y));
    assert.equal(scene.visuals.length,scene.document.strokes.length);
  }
});
