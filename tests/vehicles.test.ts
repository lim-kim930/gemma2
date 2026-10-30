import assert from 'node:assert/strict';
import test from 'node:test';
import Matter from 'matter-js';
import { starterDocument } from '../src/core/document/examples';
import { compileSketch } from '../src/core/scene/compile';
import { worldVisualPoints } from '../src/render/visuals';
import { toMatterSource } from '../src/core/codegen';
import { parseMachineOutput } from '../src/core/schema';
import { buildGeometry } from '../src/core/sketch';

for(const id of ['catapult','ram','spider'])for(const drop of [0,140])test(`${id} survives a ${drop}px drop and travels under ground contact for ten seconds`,async()=>{
  const document=starterDocument(id);
  document.strokes=document.strokes.map(s=>({...s,points:s.points.map(p=>({...p,y:p.y-drop}))}));
  document.parts=document.parts.map(p=>p.hinge?{...p,hinge:{...p.hinge,anchor:{...p.hinge.anchor,y:p.hinge.anchor.y-drop}}}:p);
  const scene=compileSketch(document),engine=Matter.Engine.create({constraintIterations:8,positionIterations:8,velocityIterations:6});
  Matter.Composite.add(engine.world,Matter.Bodies.rectangle(700,562,10000,64,{isStatic:true,friction:1.2}));
  // Exercise the actual downloadable runtime as well as the page's compilation.
  const module=await import('data:text/javascript;base64,'+Buffer.from(toMatterSource(scene)).toString('base64'));
  const runtime=module.buildMachine(Matter,engine.world);
  const frame=runtime.bodies[scene.bodies[0].id] as Matter.Body,start={...frame.position};
  assert.equal(scene.bodies.length,3,`${id} has a rigid frame and exactly two independent driven supports`);
  assert.equal(scene.joints.length,2);
  assert.equal(scene.actuators.filter(a=>a.kind==='legacyMotor').length,2);
  if(id!=='spider')assert.ok(scene.bodies[0].sourcePartIds!.length>=5,'permanent chassis parts are welded, not pinned');
  for(const visual of scene.visuals){
    const stroke=document.strokes.find(s=>s.id===visual.strokeId)!;
    worldVisualPoints(visual,runtime.bodies[visual.bodyId!]).forEach((p,i)=>assert.ok(Math.hypot(p.x-stroke.points[i].x,p.y-stroke.points[i].y)<1e-7,'welding preserves the drawing'));
  }
  let grounded=false,maxTilt=0,maxJointGap=0;
  for(let step=0;step<600;step++){
    runtime.update(1000/60);Matter.Engine.update(engine,1000/60);
    maxTilt=Math.max(maxTilt,Math.abs(frame.angle));
    for(const j of runtime.joints)maxJointGap=Math.max(maxJointGap,Matter.Constraint.currentLength(j));
    for(const b of Object.values(runtime.bodies) as Matter.Body[]){
      assert.ok(Number.isFinite(b.position.x)&&Number.isFinite(b.position.y));
      assert.ok(b.position.y>-100&&b.position.y<550,'no solver launch or ground penetration');
      if(b!==frame&&b.bounds.max.y>529)grounded=true;
    }
  }
  assert.ok(grounded,`${id} supports actually touch the ground`);
  assert.ok(frame.position.x-start.x>800,`${id} must travel, not merely keep finite coordinates`);
  assert.ok(maxTilt<.2,`${id} keeps its frame upright (${maxTilt})`);
  assert.ok(maxJointGap<.1,`${id} axles remain joined (${maxJointGap})`);
  runtime.dispose();assert.equal(Matter.Composite.allBodies(engine.world).length,1);
});

test('compact AI plans preserve fixed frame semantics through compilation',()=>{
  const document=starterDocument('ram'),base=buildGeometry(document.strokes);
  const planned=parseMachineOutput(JSON.stringify({name:'驱动车',description:'向右行驶',motors:base.motors,weapons:[]}),base);
  const scene=compileSketch(document,planned);
  assert.equal(scene.bodies.length,3);
  assert.equal(scene.joints.length,2);
  assert.ok(scene.joints.every(j=>j.kind==='hinge'));
  assert.ok(scene.bodies[0].sourcePartIds!.length>=5);
});
