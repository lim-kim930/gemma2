import type { BodySpec, JointSpec, MachineSpec, Material } from './types';

function object(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} 必须是对象`);
  return value as Record<string, unknown>;
}
function number(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${name} 必须在 ${min}～${max} 之间`);
  return value;
}
function string(value: unknown, name: string, max = 80): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${name} 不是有效文本`);
  return value;
}
function array(value: unknown, name: string, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`${name} 最多允许 ${max} 项`);
  return value;
}

export function validateMachine(value: unknown): MachineSpec {
  const v = object(value, '机关');
  const ids = new Set<string>();
  const bodies: BodySpec[] = array(v.bodies, '物体', 48).map((raw, index): BodySpec => {
    const b = object(raw, `物体 ${index}`);
    const id = string(b.id, '物体 ID', 40);
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || ids.has(id)) throw new Error('物体 ID 无效或重复');
    ids.add(id);
    if (b.shape !== 'circle' && b.shape !== 'rectangle') throw new Error('只支持 circle / rectangle 物体');
    if (!['wood','metal','stone'].includes(String(b.material))) throw new Error('材质必须是 wood / metal / stone');
    return {
      id, shape: b.shape, x: number(b.x, 'x', 0, 740), y: number(b.y, 'y', 30, 530),
      material: b.material as Material,
      angle: b.angle === undefined ? 0 : number(b.angle, 'angle', -Math.PI*2, Math.PI*2),
      label: b.label === undefined ? id : string(b.label, '零件名称'),
      ...(b.shape === 'circle' ? { radius: number(b.radius, 'radius', 4, 120) } : {
        width: number(b.width, 'width', 4, 740), height: number(b.height, 'height', 4, 300),
      }),
    };
  });
  if (!bodies.length) throw new Error('机关至少需要一个物体');
  const bodyId = (value: unknown) => {
    const id = string(value, '关联物体');
    if (!ids.has(id)) throw new Error(`关联物体 ${id} 不存在`);
    return id;
  };
  const joints = array(v.joints ?? [], '关节', 96).map((raw):JointSpec => {
    const j = object(raw, '关节');
    const bodyA = bodyId(j.bodyA), bodyB = j.bodyB == null ? null : bodyId(j.bodyB);
    if (bodyA === bodyB) throw new Error('关节不能连接自身');
    if(j.kind!==undefined&&j.kind!=='fixed'&&j.kind!=='hinge')throw new Error('连接类型必须是 fixed / hinge');
    return { bodyA, bodyB, x: number(j.x, 'joint.x', 0, 740), y: number(j.y, 'joint.y', 0, 560), stiffness: j.stiffness === undefined ? .85 : number(j.stiffness, 'stiffness', .1, 1), ...(j.kind===undefined?{}:{kind:j.kind}) };
  });
  const motors = array(v.motors ?? [], '驱动', 16).map(raw => {
    const m = object(raw, '驱动');
    return { bodyId: bodyId(m.bodyId), speed: number(m.speed, 'speed', -.15, .15) };
  });
  const weapons = array(v.weapons ?? [], '发射器', 4).map(raw => {
    const w = object(raw, '发射器');
    return { bodyId: bodyId(w.bodyId), offsetX: number(w.offsetX, 'offsetX', -300, 300), offsetY: number(w.offsetY, 'offsetY', -300, 300), speed: number(w.speed, '弹速', 3, 28), angle: number(w.angle, '发射角', -Math.PI, Math.PI), interval: number(w.interval, '发射间隔', .8, 8) };
  });
  return { name: string(v.name, '机关名称'), description: string(v.description, '机关说明', 600), bodies, joints, motors, weapons };
}

export function parseMachineOutput(text: string, base?: MachineSpec): MachineSpec {
  // Ignore fenced prose and extract the outer object; never execute model text.
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  const start = clean.indexOf('{'), end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('模型没有返回完整机关 JSON，请重试或减少零件数量。');
  try {
    const parsed=object(JSON.parse(clean.slice(start,end+1)),'模型输出');
    if(base){
      const added=array(parsed.addJoints??[],'新增关节',32);
      return validateMachine({...base,...parsed,bodies:base.bodies,joints:[...base.joints,...added]});
    }
    return validateMachine(parsed);
  }
  catch (error) { throw new Error(`机关结构校验失败：${error instanceof Error ? error.message : String(error)}`); }
}
