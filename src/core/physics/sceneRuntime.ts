import type Matter from 'matter-js';
import type { SceneSpec } from '../scene/types';

/** Self-contained on purpose: the code exporter embeds this exact runtime. */
export function createSceneRuntime(M: typeof Matter, scene: SceneSpec, world: Matter.World) {
  const { Bodies, Body, Composite, Constraint, Vector, Query } = M;
  const bodies = new Map<string, Matter.Body>();
  const joints: Matter.Constraint[] = [];
  const connections = new Map<string, { spec: SceneSpec['joints'][number]; constraints: Matter.Constraint[]; active: boolean; grace: number }>();
  const visualBodies = new Set(scene.visuals.map(v => v.bodyId));
  for (const b of scene.bodies) {
    const density = b.material === 'metal' ? .006 : b.material === 'stone' ? .004 : .002;
    const parts = b.colliders.map(c => {
      const material=c.material??b.material;
      const offset = Vector.rotate(c,b.angle), options = { angle:b.angle+c.angle,density:material==='metal'?.006:material==='stone'?.004:.002,friction:c.shape==='circle'?.9:.65,frictionStatic:2,restitution:.05,frictionAir:.003 };
      return c.shape === 'circle' ? Bodies.circle(b.x+offset.x,b.y+offset.y,c.radius,options) : Bodies.rectangle(b.x+offset.x,b.y+offset.y,c.width,c.height,options);
    });
    const body = parts.length === 1 ? parts[0] : Body.create({parts,density,friction:.65,frictionStatic:2,restitution:.05,frictionAir:.003});
    // Matter recentres compounds on their centre of mass. Set the document origin
    // without translating fixtures so visual bindings and anchors keep their frame.
    Body.setCentre(body,{x:b.x,y:b.y});
    // Include fixture offsets about the assembly origin (Matter 0.20 scales inertia by 4).
    if(parts.length>1)Body.setInertia(body,parts.reduce((sum,p)=>sum+p.inertia+4*p.mass*((p.position.x-b.x)**2+(p.position.y-b.y)**2),0));
    body.angle = b.angle; (body as Matter.Body & {anglePrev:number}).anglePrev = b.angle;
    body.label = b.id;
    const c = b.colliders[0];
    body.plugin = {kind:'machine',material:b.material,hasVisual:visualBodies.has(b.id),source:parts.length===1?{id:b.id,...c,x:b.x,y:b.y,material:b.material}:undefined};
    for (const fixture of body.parts) { fixture.collisionFilter = {...body.collisionFilter}; fixture.plugin = body.plugin; }
    bodies.set(b.id,body);
  }
  for (const j of scene.joints) {
    const a = bodies.get(j.bodyA)!, b = j.bodyB ? bodies.get(j.bodyB)! : undefined;
    const constraints = (j.kind === 'fixed' ? [-12,12] : [0]).map(offset => {
      const anchor = {x:j.anchor.x+offset,y:j.anchor.y};
      return Constraint.create({bodyA:a,bodyB:b,pointA:Vector.sub(anchor,a.position),pointB:b?Vector.sub(anchor,b.position):anchor,length:0,stiffness:j.stiffness,damping:.12});
    });
    connections.set(j.id,{spec:j,constraints,active:true,grace:0}); joints.push(...constraints);
  }
  Composite.add(world,[...bodies.values(),...joints]);
  const updateFilters = () => {
    const root = new Map([...bodies.keys()].map(id => [id,id]));
    const find = (id: string): string => { let p=id; while (root.get(p)!==p) p=root.get(p)!; return p; };
    for (const c of connections.values()) if ((c.active || c.grace>0) && c.spec.bodyB) root.set(find(c.spec.bodyA),find(c.spec.bodyB));
    const groups = new Map<string,number>();
    for (const [id,body] of bodies) {
      const key=scene.provenance.source==='v1'?'v1-machine':find(id); if (!groups.has(key)) groups.set(key,Body.nextGroup(true));
      for (const fixture of body.parts) fixture.collisionFilter.group=groups.get(key)!;
    }
  };
  updateFilters();
  let elapsed=0;
  const disabledMotors = new Set<string>();
  const emitters=scene.actuators.filter(a => a.kind==='legacyEmitter');
  const nextShots=emitters.map((_,i) => .5+i*.4);
  const projectiles: {body: Matter.Body; born: number}[]=[];
  const fireOne = (index: number) => {
    const w=emitters[index],mount=bodies.get(w.bodyId)!;
    if (projectiles.length>=128) return;
    const p=Vector.add(mount.position,Vector.rotate({x:w.offsetX,y:w.offsetY},mount.angle)), angle=mount.angle+w.angle;
    const body=Bodies.circle(p.x,p.y,14,{density:.018,restitution:.25,friction:.6,collisionFilter:{group:mount.collisionFilter.group},plugin:{kind:'projectile',material:'stone',trail:[],health:elapsed}});
    Body.setVelocity(body,{x:Math.cos(angle)*w.speed+mount.velocity.x,y:Math.sin(angle)*w.speed+mount.velocity.y});
    projectiles.push({body,born:elapsed}); Composite.add(world,body);
  };
  const detach = (jointId: string) => {
    const c=connections.get(jointId);
    if (!c || !c.spec.releasable || !c.active) return false;
    c.active=false;c.grace=.25;
    for (const constraint of c.constraints) { Composite.remove(world,constraint); const i=joints.indexOf(constraint);if(i>=0)joints.splice(i,1); }
    // A detached payload keeps its identity, pose and velocities. Stop its old drives.
    const payloads=[c.spec.bodyA,c.spec.bodyB].filter((id): id is string => !!id && scene.entities.some(e => e.role==='payload' && e.bodyIds.includes(id)));
    payloads.forEach(id => disabledMotors.add(id));
    return true;
  };
  const update = (deltaMs: number) => {
    elapsed+=deltaMs/1000;
    let changed=false;
    for (const c of connections.values()) if (!c.active && c.grace>0) {
      c.grace=Math.max(0,c.grace-deltaMs/1000);
      // Check the entire separated components, including multi-body payloads.
      const side=(seed:string) => {
        const ids=new Set([seed]); let grew=true;
        while(grew){grew=false;for(const link of connections.values())if(link.active&&link.spec.bodyB){const a=link.spec.bodyA,b=link.spec.bodyB;if(ids.has(a)!==ids.has(b)){ids.add(a);ids.add(b);grew=true;}}}
        return [...ids].map(id => bodies.get(id)!);
      };
      const left=side(c.spec.bodyA),right=c.spec.bodyB?side(c.spec.bodyB):[];
      if (!left.some(a => Query.collides(a,right).length)) c.grace=0;
      if(c.grace===0)changed=true;
    }
    if(changed)updateFilters();
    for (const a of scene.actuators) if(a.kind==='legacyMotor'&&!disabledMotors.has(a.bodyId)) Body.setAngularVelocity(bodies.get(a.bodyId)!,a.speed);
    emitters.forEach((w,i) => {if(elapsed>=nextShots[i]){fireOne(i);nextShots[i]=elapsed+w.interval;}});
    for (let i=projectiles.length-1;i>=0;i--){const p=projectiles[i];if(p.body.position.y>800||p.body.position.x>1700||elapsed-p.born>12){Composite.remove(world,p.body);projectiles.splice(i,1);}}
  };
  const dispose=() => { [...bodies.values(),...joints,...projectiles.map(p => p.body)].forEach(item => Composite.remove(world,item)); };
  return {bodies,joints,detach,update,fire:()=>emitters.forEach((_,i)=>fireOne(i)),dispose,isDetached:(id:string)=>connections.get(id)?.active===false};
}
