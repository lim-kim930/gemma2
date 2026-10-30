import type { BodySpec, MachineSpec, Point } from '../types';
import { MATERIAL_COLORS, WORLD } from '../types';
import { buildGeometry } from '../sketch';
import { resolveParts } from '../document/parts';
import type { SketchDocument } from '../document/parts';
import type { Collider, SceneBody, SceneSpec, SkinSpec } from './types';
import { validateDocument, validateScene } from './schema';
import { assembleRigidParts } from './assembly';
import { appearanceFrame } from '../appearance/geometry';
import { SKIN_ASSETS } from '../appearance/registry';

function visualPaths(document: SketchDocument, bindings: Map<string, SceneBody>) {
  return document.strokes.map(s => {
    const body = bindings.get(s.id);
    // Joint hints follow their nearest body; they remain visible even without geometry.
    const owner = body ?? (s.tool === 'joint' ? [...new Set(bindings.values())].sort((a,b) => Math.hypot(a.x-s.points[0].x,a.y-s.points[0].y)-Math.hypot(b.x-s.points[0].x,b.y-s.points[0].y))[0] : undefined);
    const angle = -(owner?.angle ?? 0), cos = Math.cos(angle), sin = Math.sin(angle);
    return { id: `visual_${s.id}`, strokeId: s.id, bodyId: owner?.id ?? null, color: s.tool === 'joint' ? '#ed623b' : MATERIAL_COLORS[s.material], width: s.tool === 'joint' ? 3 : 5, tool: s.tool,
      points: s.points.map(p => { const x = p.x-(owner?.x ?? 0), y = p.y-(owner?.y ?? 0); return { x:x*cos-y*sin, y:x*sin+y*cos }; }),
    };
  });
}

export function compileSketch(input: SketchDocument, controls?: MachineSpec): SceneSpec {
  const document = validateDocument(input), parts = resolveParts(document);
  const decorative = new Set(parts.filter(p=>p.role==='decoration').flatMap(p=>p.strokeIds));
  const base = buildGeometry(document.strokes.filter(s=>!decorative.has(s.id))), geometry = controls ?? base;
  const source = new Map(base.bodies.map(b => [b.id, b.sourceStrokeId!]));
  const bodies: SceneBody[] = [], skins:SkinSpec[]=[],bindings = new Map<string, SceneBody>(), oldToNew = new Map<string, string>();
  for (const part of parts.filter(p => p.role !== 'decoration')) {
    const originals = geometry.bodies.filter(b => part.strokeIds.includes(source.get(b.id) ?? ''));
    if (!originals.length) throw new Error(`部件「${part.name}」没有可用碰撞结构`);
    const strokes = document.strokes.filter(s => part.strokeIds.includes(s.id)), points = strokes.flatMap(s => s.points);
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const frame=part.appearance?appearanceFrame(strokes,part.appearance):null;
    const x = frame?.x??(Math.min(...xs)+Math.max(...xs))/2, y = frame?.y??(Math.min(...ys)+Math.max(...ys))/2;
    const colliders: Collider[] = frame ? (part.appearance!.assetId==='wheel'?[{shape:'circle',x:0,y:0,angle:0,radius:Math.min(120,frame.width/2)}]:[{shape:'rectangle',x:0,y:0,angle:frame.angle,width:frame.width*.88,height:frame.height*(part.appearance!.assetId==='missile'?.58:.84)}]) : part.role === 'wheel' ? [{ shape:'circle', x:0, y:0, angle:0, radius:Math.max(4, Math.min(120, (Math.max(...xs)-Math.min(...xs)+Math.max(...ys)-Math.min(...ys))/4)) }] : originals.map(b => (
      // An explicit structure/payload annotation corrects a circular semantic guess.
      b.shape === 'circle' && document.parts.some(p => p.id === part.id) ? { shape:'rectangle', x:b.x-x, y:b.y-y, angle:b.angle??0, width:b.radius!*2, height:b.radius!*2 } : collider(b,x,y)
    ));
    const body: SceneBody = { id:`body_${part.id}`, entityId:`entity_${part.id}`, partId:part.id, x,y,angle:0,material:part.appearance?SKIN_ASSETS[part.appearance.assetId].material:strokes[0].material,colliders };
    if(frame&&part.appearance)skins.push({id:`skin_${part.id}`,partId:part.id,bodyId:body.id,assetId:part.appearance.assetId,sourceStrokeIds:part.strokeIds,x:0,y:0,width:frame.width,height:frame.height,angle:frame.angle});
    bodies.push(body); part.strokeIds.forEach(s => bindings.set(s,body)); originals.forEach(b => oldToNew.set(b.id,body.id));
  }
  if (!bodies.length) throw new Error('至少保留一个结构部件，再将其他笔画设为装饰');
  const bodyForPart = (partId: string) => bodies.find(b => b.partId === partId);
  const nearest = (p: Point, exclude?: string) => [...bodies].filter(b => b.partId !== exclude && parts.find(p => p.id === b.partId)?.role !== 'payload').sort((a,b) => Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  for (const p of parts.filter(p => p.role === 'decoration')) {
    const stroke = document.strokes.find(s => s.id === p.strokeIds[0])!;
    const owner = p.attachTo ? bodyForPart(p.attachTo) : nearest(stroke.points[0]);
    if (!owner) throw new Error(`装饰「${p.name}」需要绑定到一个结构部件`);
    p.strokeIds.forEach(s => bindings.set(s,owner));
  }
  const payloadIds = new Set(parts.filter(p => p.role === 'payload').map(p => bodyForPart(p.id)!.id));
  const seen = new Set<string>();
  const driven=new Set(geometry.motors.map(m=>oldToNew.get(m.bodyId)));
  const wheelIds=new Set(parts.filter(p=>p.role==='wheel').map(p=>bodyForPart(p.id)!.id));
  const explicitHinges=new Set(parts.filter(p=>p.hinge).map(p=>bodyForPart(p.id)!.id));
  const joints: SceneSpec['joints'] = [];
  geometry.joints.forEach((j,i) => {
    const a = oldToNew.get(j.bodyA), b = j.bodyB === null ? null : oldToNew.get(j.bodyB);
    if (!a || b === undefined || a === b || payloadIds.has(a) || b && payloadIds.has(b)) return;
    if(explicitHinges.has(a)||b&&explicitHinges.has(b))return;
    const key = [a,b??'world'].sort().join(':'); if (seen.has(key)) return; seen.add(key);
    const articulated=b===null||wheelIds.has(a)||wheelIds.has(b)||driven.has(a)||driven.has(b)||j.kind==='hinge';
    joints.push({ id:`joint_${i}`, kind:articulated?'hinge':'fixed', bodyA:a,bodyB:b,anchor:{x:j.x,y:j.y},stiffness:j.stiffness??.85,releasable:false });
  });
  for(const part of parts.filter(p=>p.hinge))joints.push({id:`hinge_${part.id}`,kind:'hinge',bodyA:bodyForPart(part.id)!.id,bodyB:bodyForPart(part.hinge!.partId)!.id,anchor:part.hinge!.anchor,stiffness:.85,releasable:false});
  for (const part of parts.filter(p => p.role === 'payload')) {
    const body = bodyForPart(part.id)!, carrier = part.attachTo ? bodyForPart(part.attachTo) : nearest(body,part.id);
    if (carrier) joints.push({ id:`mount_${part.id}`,kind:'fixed',bodyA:carrier.id,bodyB:body.id,anchor:{x:body.x,y:body.y},stiffness:1,releasable:true });
  }
  const actuators: SceneSpec['actuators'] = [];
  for(const part of parts.filter(p=>p.driveSpeed!==undefined))actuators.push({id:`drive_body_${part.id}`,kind:'legacyMotor',bodyId:bodyForPart(part.id)!.id,speed:part.driveSpeed!});
  for (const b of bodies) if (parts.find(p => p.id === b.partId)?.role === 'wheel') {
    if(actuators.some(a=>a.bodyId===b.id))continue;
    const old = geometry.motors.find(m => oldToNew.get(m.bodyId) === b.id);
    actuators.push({ id:`drive_${b.id}`,kind:'legacyMotor',bodyId:b.id,speed:old?.speed??.065 });
  }
  if (controls) {
    for (const m of controls.motors) {
      const bodyId = oldToNew.get(m.bodyId);
      if(parts.find(p=>bodyForPart(p.id)?.id===bodyId)?.role==='payload')continue;
      if (bodyId && !actuators.some(a => a.bodyId === bodyId && a.kind === 'legacyMotor')) actuators.push({id:`drive_${bodyId}`,kind:'legacyMotor',bodyId,speed:m.speed});
    }
    controls.weapons.forEach((w,i) => {
      const bodyId = oldToNew.get(w.bodyId); if (!bodyId) return;
      const old = geometry.bodies.find(b => b.id === w.bodyId)!, body = bodies.find(b => b.id === bodyId)!;
      const cos = Math.cos(old.angle??0),sin = Math.sin(old.angle??0);
      actuators.push({...w,id:`emitter_${i}`,kind:'legacyEmitter',bodyId,offsetX:old.x-body.x+w.offsetX*cos-w.offsetY*sin,offsetY:old.y-body.y+w.offsetX*sin+w.offsetY*cos,angle:(old.angle??0)+w.angle});
    });
  }
  return validateScene(assembleRigidParts({ schemaVersion:2, name:geometry.name,description:geometry.description,document,visuals:visualPaths(document,bindings),bodies,
    ...(skins.length?{skins}:{}),entities:bodies.map(b => { const p = parts.find(p => p.id === b.partId)!; return { id:b.entityId,name:p.name,role:p.role==='decoration'?'structure':p.role,bodyIds:[b.id] }; }),
    joints,actuators,sensors:[],effects:[],programs:[],world:{width:WORLD.width,height:WORLD.height,ground:WORLD.ground},
    provenance:{source:'sketch',approximations:['相接的固定骨架合并为复合刚体；轮轴、明确转轴和可释放挂点保留独立连接。碰撞结构使用圆、矩形及其复合。']},
  }));
}

export function collider(b: BodySpec, x=0, y=0): Collider {
  return b.shape === 'circle' ? {shape:'circle',x:b.x-x,y:b.y-y,angle:b.angle??0,radius:b.radius!} : {shape:'rectangle',x:b.x-x,y:b.y-y,angle:b.angle??0,width:b.width!,height:b.height!};
}
