import Matter from 'matter-js';
import type { BodySpec, MachineSpec, WorldStats, Point } from './types';
import { WORLD, MATERIAL_COLORS } from './types';
import type { SceneSpec } from './scene/types';
import { isScene } from './migration/v1';
import { createSceneRuntime } from './physics/sceneRuntime';
import { drawVisuals } from '../render/visuals';

const { Bodies, Body, Composite, Constraint, Engine, Events, Query, Vector } = Matter;
type StyledBody = Matter.Body & { plugin: { kind?: string; material?: string; source?: BodySpec; original?: Point; health?: number; trail?: Point[]; hasVisual?: boolean } };
export type Level = 'outpost' | 'fortress' | 'citadel';
export const LEVELS: { id: Level; name: string; note: string }[] = [
  { id: 'outpost', name: '风车前哨', note: '初级 · 木石城墙' },
  { id: 'fortress', name: '赤岩堡垒', note: '中级 · 双层防线' },
  { id: 'citadel', name: '王国壁垒', note: '高级 · 三塔要塞' },
];

export function createMachine(spec: MachineSpec, world: Matter.World) {
  const group = Body.nextGroup(true);
  const bodies = new Map<string, StyledBody>();
  for (const part of spec.bodies) {
    const options: Matter.IBodyDefinition = {
      label: part.id, angle: part.angle ?? 0,
      friction: part.shape === 'circle' ? .9 : .65,
      frictionStatic: 2, restitution: .05, frictionAir: .003,
      density: part.material === 'metal' ? .006 : part.material === 'stone' ? .004 : .002,
      collisionFilter: { group },
      plugin: { kind: 'machine', material: part.material, source: part },
    };
    const body = (part.shape === 'circle' ? Bodies.circle(part.x, part.y, part.radius!, options) : Bodies.rectangle(part.x, part.y, part.width!, part.height!, options as Matter.IChamferableBodyDefinition)) as StyledBody;
    bodies.set(part.id, body);
  }
  const joints = spec.joints.map(joint => {
    const a = bodies.get(joint.bodyA)!, b = joint.bodyB ? bodies.get(joint.bodyB)! : undefined;
    // Matter's initial point offsets are in the body's current world orientation.
    return Constraint.create({ bodyA: a, bodyB: b,
      pointA: Vector.sub(joint, a.position), pointB: b ? Vector.sub(joint, b.position) : { x: joint.x, y: joint.y },
      length: 0, stiffness: joint.stiffness ?? .85, damping: .12,
    });
  });
  Composite.add(world, [...bodies.values(), ...joints]);
  return { bodies, joints };
}

export class PhysicsWorld {
  engine = Engine.create({ constraintIterations: 8, positionIterations: 8, velocityIterations: 6, enableSleeping: false });
  machine: ReturnType<typeof createMachine> | null = null;
  spec: MachineSpec | SceneSpec | null = null;
  sceneRuntime: ReturnType<typeof createSceneRuntime> | null = null;
  showColliders = false;
  showOriginalArt = false;
  running = false;
  speed = 1;
  elapsed = 0;
  hits = 0;
  damage = 0;
  private castle: StyledBody[] = [];
  private lastShots: number[] = [];
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private frameId = 0;
  private lastTime = 0;
  private lastStats = 0;
  private accumulator = 0;
  private disposed = false;
  private drag?: Matter.Constraint;
  private dpr = 1;
  private onStats: (stats: WorldStats) => void;
  private resizeObserver: ResizeObserver;
  private frame = (time: number) => {
    if (this.disposed) return;
    const delta = this.lastTime ? Math.min(time - this.lastTime, 64) : 16.67;
    this.lastTime = time;
    if (this.running) {
      this.accumulator += delta * this.speed;
      while (this.accumulator >= 1000 / 60) { this.step(); this.accumulator -= 1000 / 60; }
    }
    this.draw();
    if (time - this.lastStats > 200) {
      this.lastStats = time;
      const reference=this.spec?.bodies[0],body=reference?this.machine?.bodies.get(reference.id):undefined;
      this.onStats({ elapsed: this.elapsed, hits: this.hits, damage: this.damage, bodies: this.machine?.bodies.size ?? 0, settled: this.damage >= 80, displacement:body&&reference?body.position.x-reference.x:0 });
    }
    this.frameId = requestAnimationFrame(this.frame);
  };
  constructor(canvas: HTMLCanvasElement, onStats: (stats: WorldStats) => void) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d')!;
    this.onStats = onStats;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.reset(null, 'outpost');
    this.frameId = requestAnimationFrame(this.frame);
  }
  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1,this.canvas.clientWidth * this.dpr);
    this.canvas.height = Math.max(1,this.canvas.clientHeight * this.dpr);
  }
  reset(spec: MachineSpec | SceneSpec | null, level: Level) {
    this.running = false; this.elapsed = 0; this.hits = 0; this.damage = 0; this.accumulator = 0; this.drag = undefined;
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
    this.engine.timing.timestamp = 0;
    this.spec = spec;
    this.lastShots = spec && !isScene(spec) ? spec.weapons.map((_,i) => .5 + i*.4) : [];
    const ground = Bodies.rectangle(700, 562, 3200, 64, { isStatic: true, friction: 1.2, label: 'ground', plugin: { kind: 'ground' } });
    const wall = Bodies.rectangle(-40, 300, 50, 700, { isStatic: true, plugin: { kind: 'invisible' } });
    Composite.add(this.engine.world, [ground, wall]);
    this.castle = [];
    const tower = (x: number, rows: number, cols: number) => {
      for (let row=0; row<rows; row++) for (let col=0; col<cols; col++) {
        const bx = x + (col-(cols-1)/2)*37 + (row%2 ? 1.5 : 0), by = WORLD.ground - 16 - row*32;
        const block = Bodies.rectangle(bx, by, 35, 30, { density: .002, friction: .75, restitution: .02, chamfer: { radius: 2 }, label: 'castle', plugin: { kind: 'castle', original: { x: bx, y: by }, health: 1 } }) as StyledBody;
        this.castle.push(block);
      }
      for (let c=0; c<cols; c+=2) {
        const bx = x + (c-(cols-1)/2)*37, by = WORLD.ground-rows*32-10;
        this.castle.push(Bodies.rectangle(bx, by, 30, 18, { density: .0015, label: 'castle', plugin: { kind: 'castle', original: { x: bx, y: by }, health: 1 } }) as StyledBody);
      }
    };
    tower(1110, level === 'citadel' ? 8 : 6, 3);
    tower(1250, level === 'outpost' ? 5 : 7, 3);
    if (level !== 'outpost') tower(971, level === 'citadel' ? 6 : 3, 2);
    for (let i=0; i<3; i++) {
      const bx=1180, by=514-i*32;
      this.castle.push(Bodies.rectangle(bx,by,28,30,{ density:.0015,friction:.75,label:'castle',plugin:{ kind:'castle',original:{x:bx,y:by},health:1 } }) as StyledBody);
    }
    Composite.add(this.engine.world, this.castle);
    this.sceneRuntime = spec && isScene(spec) ? createSceneRuntime(Matter,spec,this.engine.world) : null;
    this.machine = this.sceneRuntime ?? (spec && !isScene(spec) ? createMachine(spec,this.engine.world) : null);
    Events.off(this.engine, 'collisionStart');
    Events.on(this.engine, 'collisionStart', event => {
      for (const pair of event.pairs) {
        const a = pair.bodyA.parent as StyledBody, b = pair.bodyB.parent as StyledBody;
        const target = a.plugin.kind === 'castle' ? a : b.plugin.kind === 'castle' ? b : null;
        const attacker = target === a ? b : a;
        if (target && ['projectile','machine'].includes(attacker.plugin.kind ?? '') && Vector.magnitude(Vector.sub(a.velocity,b.velocity)) > 1.5) this.hits++;
      }
    });
    this.draw();
  }
  private step() {
    this.elapsed += 1/60;
    if(this.sceneRuntime)this.sceneRuntime.update(1000/60);
    if (this.spec && !isScene(this.spec) && this.machine) {
      for (const motor of this.spec.motors) {
        const body = this.machine.bodies.get(motor.bodyId)!;
        Body.setAngularVelocity(body, motor.speed);
      }
      this.spec.weapons.forEach((weapon,i) => {
        if (this.elapsed >= this.lastShots[i]) { this.shoot(i); this.lastShots[i] = this.elapsed + weapon.interval; }
      });
    }
    Engine.update(this.engine, 1000/60);
    // Score real displacement, never award damage from elapsed time or launch count.
    this.damage = Math.round(100 * this.castle.filter(b => {
      const p = b.plugin.original!;
      return Math.hypot(b.position.x-p.x,b.position.y-p.y) > 28 || Math.abs(b.angle) > .42;
    }).length / this.castle.length);
    for (const body of Composite.allBodies(this.engine.world) as StyledBody[]) {
      if (body.plugin.kind === 'projectile') {
        const trail = body.plugin.trail!;
        trail.push({ ...body.position }); if (trail.length>25) trail.shift();
        if (body.position.y>800 || body.position.x>1700 || this.elapsed-(body.plugin.health ?? 0)>12) Composite.remove(this.engine.world,body);
      }
      if (body.plugin.kind === 'machine' && (!Number.isFinite(body.position.x) || !Number.isFinite(body.position.y))) { this.running = false; }
    }
  }
  detach(jointId: string) { return this.sceneRuntime?.detach(jointId) ?? false; }
  fire() { if(this.sceneRuntime)this.sceneRuntime.fire();else if (this.spec && !isScene(this.spec)) this.spec.weapons.forEach((_,i) => this.shoot(i)); }
  private shoot(index: number) {
    if(!this.spec || isScene(this.spec))return;
    const weapon = this.spec.weapons[index];
    const mount = this.machine!.bodies.get(weapon.bodyId)!;
    const offset = Vector.rotate({ x: weapon.offsetX, y: weapon.offsetY }, mount.angle);
    const p = Vector.add(mount.position, offset);
    const angle = mount.angle+weapon.angle;
    const shot = Bodies.circle(p.x,p.y,14,{ density:.018,restitution:.25,friction:.6,collisionFilter:{ group:mount.collisionFilter.group },plugin:{ kind:'projectile',material:'stone',trail:[],health:this.elapsed } }) as StyledBody;
    Body.setVelocity(shot,{ x:Math.cos(angle)*weapon.speed + mount.velocity.x,y:Math.sin(angle)*weapon.speed + mount.velocity.y });
    Composite.add(this.engine.world,shot);
  }
  pointerDown(point: Point) {
    const body = Query.point(Composite.allBodies(this.engine.world),point).find(b => !b.isStatic);
    if (!body) return;
    this.drag = Constraint.create({ bodyB:body,pointA:point,pointB:Vector.sub(point,body.position),length:0,stiffness:.12,damping:.08 });
    Composite.add(this.engine.world,this.drag);
  }
  pointerMove(point: Point) { if (this.drag) this.drag.pointA=point; }
  pointerUp() { if (this.drag) Composite.remove(this.engine.world,this.drag); this.drag=undefined; }
  private draw() {
    const ctx=this.context;
    ctx.setTransform(this.canvas.width/WORLD.width,0,0,this.canvas.height/WORLD.height,0,0);
    ctx.clearRect(0,0,WORLD.width,WORLD.height);
    ctx.lineCap='round'; ctx.lineJoin='round';
    // Distant terrain, engraved into the paper.
    ctx.strokeStyle='#d9ddd3'; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.moveTo(700,530); ctx.lineTo(804,449);ctx.lineTo(843,475);ctx.lineTo(937,389);ctx.lineTo(1041,476);ctx.lineTo(1138,409);ctx.lineTo(1295,493);ctx.lineTo(1400,449);ctx.stroke();
    ctx.beginPath();ctx.moveTo(720,530);ctx.lineTo(838,492);ctx.lineTo(950,513);ctx.lineTo(1060,478);ctx.lineTo(1395,530);ctx.stroke();
    for (const [x,y,s] of [[859,214,1],[1193,170,.8],[693,289,.55]]) {
      ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.beginPath();ctx.moveTo(-35,5);ctx.bezierCurveTo(-42,-9,-25,-17,-15,-10);ctx.bezierCurveTo(-12,-35,25,-32,29,-10);ctx.bezierCurveTo(50,-15,57,5,42,8);ctx.lineTo(-35,8);ctx.stroke();ctx.restore();
    }
    ctx.strokeStyle='#6f7867';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(18,531);ctx.lineTo(1382,531);ctx.stroke();
    ctx.fillStyle='#eeeee4';ctx.fillRect(0,533,1400,107);
    ctx.strokeStyle='#d4d6ca';ctx.lineWidth=1;
    for(let x=15;x<1400;x+=19){ctx.beginPath();ctx.moveTo(x,537);ctx.lineTo(x-9,547);ctx.stroke();}
    for (const body of Composite.allBodies(this.engine.world) as StyledBody[]) {
      const kind=body.plugin.kind;
      if(kind==='ground'||kind==='invisible') continue;
      if(kind==='machine' && body.plugin.hasVisual && !this.showColliders)continue;
      if(kind==='projectile' && body.plugin.trail!.length>1){
        ctx.strokeStyle='#df91695c';ctx.lineWidth=2;ctx.beginPath();body.plugin.trail!.forEach((p:Point,i:number)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
      }
      ctx.save();ctx.translate(body.position.x,body.position.y);ctx.rotate(body.angle);
      const source=body.plugin.source;
      const color=kind==='castle'?'#89917d':MATERIAL_COLORS[(body.plugin.material as keyof typeof MATERIAL_COLORS)??'wood'];
      ctx.fillStyle=kind==='castle'?'#dce0d1':kind==='projectile'?'#74796d':source?.material==='metal'?'#d3dedb':'#e1ccaa';
      ctx.strokeStyle=color;ctx.lineWidth=kind==='machine'?2.6:1.3;
      ctx.beginPath();
      if(body.circleRadius){ctx.arc(0,0,body.circleRadius,0,Math.PI*2);}
      else {for(const fixture of body.parts.length>1?body.parts.slice(1):[body]){fixture.vertices.forEach((p,i)=>{const local=Vector.rotate(Vector.sub(p,body.position),-body.angle);i?ctx.lineTo(local.x,local.y):ctx.moveTo(local.x,local.y);});ctx.closePath();}}
      if(kind==='machine' && body.plugin.hasVisual)ctx.globalAlpha=.22;
      ctx.fill();ctx.stroke();
      if(source?.shape==='circle'){
        const radius=source.radius!;
        ctx.beginPath();ctx.arc(0,0,Math.max(3,radius-7),0,Math.PI*2);ctx.stroke();
        for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(i*Math.PI/3)*(radius-7),Math.sin(i*Math.PI/3)*(radius-7));ctx.stroke();}
        ctx.fillStyle='#f8f5eb';ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.stroke();
      } else if(kind==='castle') {
        ctx.strokeStyle='#b2b9a6';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(-9,-9);ctx.lineTo(-5,-9);ctx.moveTo(8,8);ctx.lineTo(12,8);ctx.stroke();
      } else if(source?.shape==='rectangle' && source.material==='wood') {
        ctx.strokeStyle='#a5845f88';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(-source.width!/2+5,-2);ctx.lineTo(source.width!/2-5,-2);ctx.stroke();
      }
      ctx.restore();
    }
    if(this.spec && isScene(this.spec) && this.machine)drawVisuals(ctx,this.spec.visuals,this.machine.bodies,this.spec.skins,this.showOriginalArt);
    if(this.machine && (!this.sceneRuntime || this.showColliders)) for(const joint of this.machine.joints){
      const p=Constraint.pointAWorld(joint);ctx.fillStyle='#f8f6ec';ctx.strokeStyle='#667a76';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    // Flags follow the top block; they fall with the actual tower.
    for (const x of [1110,1250]) {
      const top=this.castle.filter(b=>Math.abs(b.plugin.original!.x-x)<10).sort((a,b)=>a.plugin.original!.y-b.plugin.original!.y)[0];
      if(!top)continue;
      ctx.save();ctx.translate(top.position.x,top.position.y-12);ctx.rotate(top.angle);ctx.strokeStyle='#7e8974';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-52);ctx.stroke();ctx.fillStyle='#dd7654';ctx.beginPath();ctx.moveTo(1,-51);ctx.lineTo(34,-43);ctx.lineTo(1,-32);ctx.closePath();ctx.fill();ctx.restore();
    }
  }
  dispose() { this.disposed=true;cancelAnimationFrame(this.frameId);this.resizeObserver.disconnect();Events.off(this.engine,'collisionStart');Composite.clear(this.engine.world,false);Engine.clear(this.engine); }
}
