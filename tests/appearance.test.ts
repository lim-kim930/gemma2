import assert from 'node:assert/strict';
import test from 'node:test';
import Matter from 'matter-js';
import { appearanceExample } from '../src/core/document/examples';
import { applyAppearance,parseAppearanceOutput,proposalsFromPlan,suggestAppearance,validateAppearancePlan } from '../src/core/appearance/proposals';
import { compileSketch } from '../src/core/scene/compile';
import { validateDocument,validateScene } from '../src/core/scene/schema';
import { createSceneRuntime } from '../src/core/physics/sceneRuntime';
import { worldVisualPoints } from '../src/render/visuals';

test('rectangle and triangle become one independently skinned payload while original strokes stay editable',()=>{
  const original=appearanceExample(),before=JSON.stringify(original);
  const suggestions=suggestAppearance(original,[],'把方形与三角形组合成导弹，车身和轮胎写实化');
  const missile=suggestions.find(p=>p.assetId==='missile')!;
  assert.deepEqual(new Set(missile.strokeIds),new Set(['casing','nose']));
  assert.equal(suggestions.length,4);
  const styled=validateDocument(applyAppearance(original,suggestions)),scene=compileSketch(styled);
  assert.equal(JSON.stringify(original),before);assert.deepEqual(styled.strokes,original.strokes);
  assert.equal(scene.skins!.length,4);assert.equal(scene.bodies.length,4);
  const skin=scene.skins!.find(s=>s.assetId==='missile')!;
  assert.equal(scene.entities.find(e=>e.bodyIds.includes(skin.bodyId))!.role,'payload');
  assert.ok(scene.joints.some(j=>j.releasable&&j.bodyB===skin.bodyId));
  assert.ok(scene.visuals.length===original.strokes.length,'original visual paths remain available for comparison');
  assert.deepEqual(validateScene(JSON.parse(JSON.stringify(scene))),scene);
});

test('nose direction follows rotated sketches and remains correct in local bindings',()=>{
  const original=appearanceExample();
  for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const doc={revision:0,parts:[],strokes:original.strokes.slice(0,2).map(s=>({...s,points:s.points.map(p=>{const x=p.x-340,y=p.y-360;return{x:340+x*Math.cos(angle)-y*Math.sin(angle),y:300+x*Math.sin(angle)+y*Math.cos(angle)};})}))};
    const proposals=suggestAppearance(doc,[],'导弹'),scene=compileSketch(applyAppearance(doc,proposals)),skin=scene.skins![0];
    assert.ok(Math.abs(Math.atan2(Math.sin(skin.angle-angle),Math.cos(skin.angle-angle)))<1e-8);
    const body=scene.bodies.find(b=>b.id===skin.bodyId)!;
    for(const v of scene.visuals){const stroke=doc.strokes.find(s=>s.id===v.strokeId)!;worldVisualPoints(v,{position:body,angle:body.angle}).forEach((p,i)=>assert.ok(Math.hypot(p.x-stroke.points[i].x,p.y-stroke.points[i].y)<1e-8));}
  }
});

test('appearance plans reject hallucinated assets, duplicate strokes and broken skin bindings',()=>{
  const doc=appearanceExample();
  const plan=parseAppearanceOutput('```json\n'+JSON.stringify({items:[{name:'弹体',strokeIds:['casing','nose'],assetId:'missile'}]})+'\n```',doc);
  assert.equal(plan.items.length,1);
  assert.throws(()=>validateAppearancePlan({items:[{...plan.items[0],assetId:'remote-url'}]},doc),/素材/);
  assert.throws(()=>validateAppearancePlan({items:[{...plan.items[0],strokeIds:['missing']}]},doc),/引用/);
  assert.throws(()=>validateAppearancePlan({items:[plan.items[0],plan.items[0]]},doc),/重复/);
  const scene=compileSketch(applyAppearance(doc,proposalsFromPlan(plan,doc)));
  assert.throws(()=>validateScene({...scene,skins:[{...scene.skins![0],bodyId:'missing'}]}),/不存在/);
  assert.throws(()=>validateScene({...scene,skins:[{...scene.skins![0],width:Infinity}]}),/必须在/);
  assert.throws(()=>validateScene({...scene,skins:[scene.skins![0],{...scene.skins![0],id:'duplicate'}]}),/重复/);
});

test('styled vehicle remains supported and its original payload separates without image-dependent physics',()=>{
  const doc=appearanceExample(),scene=compileSketch(applyAppearance(doc,suggestAppearance(doc,[],'导弹和车身轮胎')));
  const engine=Matter.Engine.create({constraintIterations:8,positionIterations:8,velocityIterations:6});
  Matter.Composite.add(engine.world,Matter.Bodies.rectangle(700,562,5000,64,{isStatic:true,friction:1.2}));
  const runtime=createSceneRuntime(Matter,scene,engine.world),frame=runtime.bodies.get(scene.bodies.find(b=>b.id.includes('chassis'))!.id)!;
  const initial=frame.position.x;
  for(let i=0;i<240;i++){runtime.update(1000/60);Matter.Engine.update(engine,1000/60);assert.ok(Math.abs(frame.angle)<.2);}
  assert.ok(frame.position.x-initial>300);
  const mount=scene.joints.find(j=>j.releasable)!,payload=runtime.bodies.get(mount.bodyB!)!;
  const count=Matter.Composite.allBodies(engine.world).length;
  assert.equal(runtime.detach(mount.id),true);assert.equal(runtime.bodies.get(mount.bodyB!),payload);
  runtime.update(300);assert.equal(Matter.Composite.allBodies(engine.world).length,count);
  assert.notEqual(payload.collisionFilter.group,frame.collisionFilter.group);
});
