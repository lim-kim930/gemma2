import type { Material, Point, Stroke } from '../types';
import type { PartSpec, SketchDocument } from '../document/parts';
import { resolveParts } from '../document/parts';
import type { Collider, SceneSpec, SceneEntity, SceneJoint, VisualSpec } from './types';
import { isSkinAssetId } from '../appearance/registry';

const object = (v: unknown, path: string): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${path} 必须是对象`);
  return v as Record<string, unknown>;
};
const list = (v: unknown, path: string, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length > max) throw new Error(`${path} 最多允许 ${max} 项`);
  return v;
};
const num = (v: unknown, path: string, min = -10000, max = 10000): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`${path} 必须在 ${min}～${max} 之间`);
  return v;
};
const str = (v: unknown, path: string, max = 100): string => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error(`${path} 文本无效`);
  return v;
};
const id = (v: unknown, path: string) => {
  const s = str(v, path, 120);
  if (!/^[\w-]+$/.test(s)) throw new Error(`${path} ID 无效`);
  return s;
};
const unique = (ids: string[], path: string) => {
  if (new Set(ids).size !== ids.length) throw new Error(`${path} ID 重复`);
};
const ref = (v: unknown, ids: Set<string>, path: string) => {
  const s = id(v, path);
  if (!ids.has(s)) throw new Error(`${path} 引用 ${s} 不存在`);
  return s;
};
const material = (v: unknown): Material => {
  if (v !== 'wood' && v !== 'metal' && v !== 'stone') throw new Error('材质无效');
  return v;
};
const point = (v: unknown, path: string): Point => { const p = object(v, path); return { x: num(p.x, `${path}.x`), y: num(p.y, `${path}.y`) }; };
const bool = (v: unknown, path: string) => { if (typeof v !== 'boolean') throw new Error(`${path} 必须是布尔值`); return v; };

export function validateDocument(value: unknown): SketchDocument {
  const d = object(value, 'document');
  const revision = num(d.revision, 'revision', 0, Number.MAX_SAFE_INTEGER);
  if (!Number.isInteger(revision)) throw new Error('revision 必须是整数');
  const strokes = list(d.strokes, '笔画', 48).map((raw): Stroke => {
    const s = object(raw, '笔画');
    if (s.tool !== 'pen' && s.tool !== 'wheel' && s.tool !== 'joint') throw new Error('笔画工具无效');
    const points = list(s.points, '笔画.points', 1500).map(p => point(p, '笔画点'));
    if (!points.length) throw new Error('笔画不能为空');
    return { id: id(s.id, 'stroke.id'), tool: s.tool, material: material(s.material), points };
  });
  unique(strokes.map(s => s.id), '笔画');
  const strokeIds = new Set(strokes.filter(s => s.tool !== 'joint').map(s => s.id));
  const parts = list(d.parts, '部件', 48).map((raw): PartSpec => {
    const p = object(raw, '部件');
    if (!['structure', 'wheel', 'payload', 'decoration'].includes(String(p.role))) throw new Error('部件角色无效');
    const ids = list(p.strokeIds, '部件笔画', 48).map(s => ref(s, strokeIds, 'part.strokeIds'));
    if (!ids.length) throw new Error('部件至少需要一笔外观');
    const hinge=p.hinge===undefined?undefined:object(p.hinge,'part.hinge');
    const appearance=p.appearance===undefined?undefined:object(p.appearance,'part.appearance');
    if(appearance&&(!isSkinAssetId(appearance.assetId)||p.role==='decoration'))throw new Error('写实造型需要有效的实体部件和本地素材');
    return { id: id(p.id, 'part.id'), name: str(p.name, 'part.name'), role: p.role as PartSpec['role'], strokeIds: ids, ...(p.attachTo === undefined ? {} : { attachTo: id(p.attachTo, 'part.attachTo') }), ...(hinge?{hinge:{partId:id(hinge.partId,'part.hinge.partId'),anchor:point(hinge.anchor,'part.hinge.anchor')}}:{}), ...(p.driveSpeed===undefined?{}:{driveSpeed:num(p.driveSpeed,'part.driveSpeed',-.15,.15)}), ...(appearance?{appearance:{assetId:appearance.assetId as 'missile'|'chassis'|'wheel',angle:num(appearance.angle,'appearance.angle',-Math.PI*2,Math.PI*2)}}:{}) };
  });
  const document = { revision, strokes, parts };
  unique(resolveParts(document).map(p => p.id), '部件');
  unique(parts.flatMap(p => p.strokeIds), '部件来源笔画');
  const solidIds = new Set(resolveParts(document).filter(p => p.role !== 'decoration').map(p => p.id));
  for (const p of parts) if (p.attachTo) {
    ref(p.attachTo, solidIds, `part.${p.id}.attachTo`);
    if (p.attachTo === p.id) throw new Error('部件不能绑定自身');
  }
  for(const p of parts){
    if(p.hinge){ref(p.hinge.partId,solidIds,`part.${p.id}.hinge.partId`);if(p.hinge.partId===p.id||p.role==='decoration')throw new Error('转轴必须连接两个不同的实体部件');}
    if(p.driveSpeed!==undefined&&!p.hinge&&p.role!=='wheel')throw new Error('部件驱动需要转轴或轮轴');
  }
  return document;
}

/** M1 is a versioned, bounded subset. Later behavior data must never be silently discarded. */
export function validateScene(value: unknown): SceneSpec {
  const v = object(value, 'scene');
  if (v.schemaVersion !== 2) throw new Error('不支持的场景版本');
  for (const key of ['programs', 'sensors', 'effects']) if (list(v[key], key, 0).length) throw new Error(`M1 尚不支持 ${key}`);
  const document = validateDocument(v.document);
  const partIds = new Set(resolveParts(document).map(p => p.id));
  const bodies = list(v.bodies, 'bodies', 48).map(raw => {
    const b = object(raw, 'body');
    const colliders = list(b.colliders, 'colliders', 48).map((raw): Collider => {
      const c = object(raw, 'collider');
      const base = { x: num(c.x, 'collider.x'), y: num(c.y, 'collider.y'), angle: num(c.angle, 'collider.angle', -Math.PI * 2, Math.PI * 2), ...(c.material===undefined?{}:{material:material(c.material)}) };
      if (c.shape === 'circle') return { ...base, shape: 'circle', radius: num(c.radius, 'radius', 4, 120) };
      if (c.shape !== 'rectangle') throw new Error('M1 碰撞形状只支持 rectangle / circle 及其复合');
      return { ...base, shape: 'rectangle', width: num(c.width, 'width', 4, 1400), height: num(c.height, 'height', 4, 640) };
    });
    if (!colliders.length) throw new Error('物理体至少需要一个碰撞形状');
    const sourcePartIds=b.sourcePartIds===undefined?undefined:list(b.sourcePartIds,'body.sourcePartIds',48).map(p=>ref(p,partIds,'body.sourcePartIds'));
    if(sourcePartIds){unique(sourcePartIds,'body.sourcePartIds');if(!sourcePartIds.length||!sourcePartIds.includes(String(b.partId)))throw new Error('body.sourcePartIds 必须包含主部件');}
    return { id: id(b.id, 'body.id'), entityId: id(b.entityId, 'body.entityId'), partId: b.partId === null ? null : ref(b.partId, partIds, 'body.partId'), ...(sourcePartIds?{sourcePartIds}:{}), x: num(b.x, 'body.x', 0, 1400), y: num(b.y, 'body.y', 0, 640), angle: num(b.angle, 'body.angle', -Math.PI * 2, Math.PI * 2), material: material(b.material), colliders };
  });
  if (!bodies.length || bodies.reduce((n, b) => n + b.colliders.length, 0) > 96) throw new Error('场景需要 1～48 个物理体，最多 96 个碰撞形状');
  unique(bodies.map(b => b.id), '物理体');
  const bodyIds = new Set(bodies.map(b => b.id));
  const entities = list(v.entities, 'entities', 48).map((raw): SceneEntity => {
    const e = object(raw, 'entity');
    if (e.role !== 'structure' && e.role !== 'wheel' && e.role !== 'payload') throw new Error('entity.role 无效');
    const ids = list(e.bodyIds, 'entity.bodyIds', 48).map(s => ref(s, bodyIds, 'entity.bodyIds'));
    if (!ids.length) throw new Error('实体至少需要一个物理体');
    return { id: id(e.id, 'entity.id'), name: str(e.name, 'entity.name'), role: e.role, bodyIds: ids };
  });
  unique(entities.map(e => e.id), '实体'); unique(entities.flatMap(e => e.bodyIds), '实体所属物理体');
  for (const b of bodies) if (!entities.some(e => e.id === b.entityId && e.bodyIds.includes(b.id))) throw new Error(`body.${b.id}.entityId 所属关系不一致`);
  const joints = list(v.joints, 'joints', 96).map((raw): SceneJoint => {
    const j = object(raw, 'joint');
    if (j.kind !== 'hinge' && j.kind !== 'fixed') throw new Error('joint.kind 无效');
    const a = ref(j.bodyA, bodyIds, 'joint.bodyA'), b = j.bodyB === null ? null : ref(j.bodyB, bodyIds, 'joint.bodyB');
    if (a === b) throw new Error('关节不能连接自身');
    return { id: id(j.id, 'joint.id'), kind: j.kind, bodyA: a, bodyB: b, anchor: point(j.anchor, 'joint.anchor'), stiffness: num(j.stiffness, 'joint.stiffness', .1, 1), releasable: bool(j.releasable, 'joint.releasable') };
  });
  unique(joints.map(j => j.id), '连接');
  const actuators = list(v.actuators, 'actuators', 20).map(raw => {
    const a = object(raw, 'actuator'), base = { id: id(a.id, 'actuator.id'), bodyId: ref(a.bodyId, bodyIds, 'actuator.bodyId') };
    if (a.kind === 'legacyMotor') return { ...base, kind: 'legacyMotor' as const, speed: num(a.speed, 'motor.speed', -.15, .15) };
    if (a.kind !== 'legacyEmitter') throw new Error('M1 只支持 V1 兼容驱动；状态机和新动力组件待 M2');
    return { ...base, kind: 'legacyEmitter' as const, offsetX: num(a.offsetX, 'offsetX', -300, 300), offsetY: num(a.offsetY, 'offsetY', -300, 300), speed: num(a.speed, 'emitter.speed', 3, 28), angle: num(a.angle, 'emitter.angle', -Math.PI, Math.PI), interval: num(a.interval, 'emitter.interval', .8, 8) };
  });
  unique(actuators.map(a => a.id), '驱动');
  if (actuators.filter(a => a.kind === 'legacyMotor').length > 16 || actuators.filter(a => a.kind === 'legacyEmitter').length > 4) throw new Error('驱动/发射器数量超出预算');
  const strokeIds = new Set(document.strokes.map(s => s.id));
  const visuals = list(v.visuals, 'visuals', 48).map((raw): VisualSpec => {
    const a = object(raw, 'visual');
    const tool = a.tool;
    if (tool !== 'pen' && tool !== 'wheel' && tool !== 'joint') throw new Error('visual.tool 无效');
    const color = str(a.color, 'visual.color');
    if (!/^#[\da-fA-F]{6}$/.test(color)) throw new Error('visual.color 必须是十六进制颜色');
    const points = list(a.points, 'visual.points', 1500).map(p => point(p, 'visual.point'));
    if (!points.length) throw new Error('外观路径不能为空');
    return { id: id(a.id, 'visual.id'), strokeId: ref(a.strokeId, strokeIds, 'visual.strokeId'), bodyId: a.bodyId === null ? null : ref(a.bodyId, bodyIds, 'visual.bodyId'), color, width: num(a.width, 'visual.width', 1, 20), points, tool };
  });
  unique(visuals.map(a => a.id), '外观'); unique(visuals.map(a => a.strokeId), '外观来源');
  if (visuals.length !== document.strokes.length) throw new Error('每条原始笔画都必须保留外观绑定');
  const skinStrokes=new Set<string>();
  const skins=v.skins===undefined?undefined:list(v.skins,'skins',48).map(raw=>{
    const skin=object(raw,'skin');
    if(!isSkinAssetId(skin.assetId))throw new Error('skin.assetId 不是可用的本地写实素材');
    const sourceStrokeIds=list(skin.sourceStrokeIds,'skin.sourceStrokeIds',48).map(s=>{
      const result=ref(s,strokeIds,'skin.sourceStrokeIds');
      if(skinStrokes.has(result))throw new Error('写实造型不能重复覆盖同一笔画');skinStrokes.add(result);return result;
    });
    if(!sourceStrokeIds.length)throw new Error('写实造型必须保留来源笔画');
    return {id:id(skin.id,'skin.id'),partId:ref(skin.partId,partIds,'skin.partId'),bodyId:ref(skin.bodyId,bodyIds,'skin.bodyId'),assetId:skin.assetId,sourceStrokeIds,x:num(skin.x,'skin.x'),y:num(skin.y,'skin.y'),width:num(skin.width,'skin.width',4,2000),height:num(skin.height,'skin.height',4,1000),angle:num(skin.angle,'skin.angle',-Math.PI*2,Math.PI*2)};
  });
  if(skins)unique(skins.map(s=>s.id),'写实造型');
  const w = object(v.world, 'world');
  // M1 uses the existing level viewport; reject other worlds instead of displaying them incorrectly.
  if (w.width !== 1400 || w.height !== 640 || w.ground !== 530) throw new Error('M1 场景范围为 1400 × 640，地面 530；视口扩展待后续实现');
  const p = object(v.provenance, 'provenance');
  if (p.source !== 'sketch' && p.source !== 'v1') throw new Error('provenance.source 无效');
  return { schemaVersion: 2, name: str(v.name, 'name'), description: str(v.description, 'description', 600), document, visuals, ...(skins?{skins}:{}), bodies, entities, joints, actuators, sensors: [], effects: [], programs: [], world: { width: 1400, height: 640, ground: 530 }, provenance: { source: p.source, approximations: list(p.approximations, 'approximations', 96).map(s => str(s, 'approximation', 300)) } };
}
