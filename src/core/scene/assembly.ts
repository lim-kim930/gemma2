import type { Point } from '../types';
import type { Collider, SceneSpec } from './types';

const rotate=(p:Point,angle:number):Point=>({x:p.x*Math.cos(angle)-p.y*Math.sin(angle),y:p.x*Math.sin(angle)+p.y*Math.cos(angle)});

/** Weld permanent structure before simulation; constraint chains are not rigid chassis. */
export function assembleRigidParts(scene:SceneSpec):SceneSpec {
  const originals=new Map(scene.bodies.map(b=>[b.id,b]));
  const parent=new Map(scene.bodies.map(b=>[b.id,b.id]));
  const root=(id:string):string=>{let next=id;while(parent.get(next)!==next)next=parent.get(next)!;return next;};
  for(const j of scene.joints)if(j.kind==='fixed'&&!j.releasable&&j.bodyB)parent.set(root(j.bodyB),root(j.bodyA));
  const clusters=new Map<string,SceneSpec['bodies']>();
  for(const b of scene.bodies){const key=root(b.id);if(!clusters.has(key))clusters.set(key,[]);clusters.get(key)!.push(b);}
  const remap=new Map<string,string>();
  const bodies=[...clusters].map(([id,members])=>{
    members.forEach(b=>remap.set(b.id,id));
    if(members.length===1)return members[0];
    const primary=originals.get(id)!;
    const fixtures=members.flatMap(b=>b.colliders.map(c=>{const p=rotate(c,b.angle);return {...c,x:b.x+p.x,y:b.y+p.y,angle:b.angle+c.angle,material:c.material??b.material};}));
    const masses=fixtures.map(c=>(c.shape==='circle'?Math.PI*c.radius*c.radius:c.width*c.height)*(c.material==='metal'?.006:c.material==='stone'?.004:.002));
    const mass=masses.reduce((a,b)=>a+b,0),x=fixtures.reduce((n,c,i)=>n+c.x*masses[i],0)/mass,y=fixtures.reduce((n,c,i)=>n+c.y*masses[i],0)/mass;
    return {...primary,x,y,angle:0,sourcePartIds:members.flatMap(b=>b.sourcePartIds??(b.partId?[b.partId]:[])),colliders:fixtures.map(c=>({...c,x:c.x-x,y:c.y-y})) as Collider[]};
  });
  const byId=new Map(bodies.map(b=>[b.id,b]));
  const rebase=(p:Point,oldId:string):Point=>{
    const old=originals.get(oldId)!,next=byId.get(remap.get(oldId)!)!,world=rotate(p,old.angle);
    return rotate({x:world.x+old.x-next.x,y:world.y+old.y-next.y},-next.angle);
  };
  const joints=scene.joints.filter(j=>!j.bodyB||remap.get(j.bodyA)!==remap.get(j.bodyB)).map(j=>({...j,bodyA:remap.get(j.bodyA)!,bodyB:j.bodyB?remap.get(j.bodyB)!:null}));
  const visuals=scene.visuals.map(v=>v.bodyId?{...v,bodyId:remap.get(v.bodyId)!,points:v.points.map(p=>rebase(p,v.bodyId!))}:v);
  const skins=scene.skins?.map(s=>{const p=rebase(s,s.bodyId);return {...s,x:p.x,y:p.y,bodyId:remap.get(s.bodyId)!,angle:s.angle+originals.get(s.bodyId)!.angle-byId.get(remap.get(s.bodyId)!)!.angle};});
  const actuators=scene.actuators.map(a=>{
    const bodyId=remap.get(a.bodyId)!;
    if(a.kind==='legacyMotor')return {...a,bodyId};
    const offset=rebase({x:a.offsetX,y:a.offsetY},a.bodyId);
    return {...a,bodyId,offsetX:offset.x,offsetY:offset.y,angle:originals.get(a.bodyId)!.angle+a.angle-byId.get(bodyId)!.angle};
  });
  const entities=bodies.map(b=>{
    const entity=scene.entities.find(e=>e.id===b.entityId)!;
    return {...entity,bodyIds:[b.id]};
  });
  return {...scene,bodies,entities,joints,visuals,actuators,...(skins?{skins}:{})};
}
