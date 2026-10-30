import type { MachineSpec } from '../types';
import { WORLD } from '../types';
import { validateMachine } from '../schema';
import { collider } from '../scene/compile';
import { validateScene } from '../scene/schema';
import type { SceneSpec } from '../scene/types';

export function migrateV1(value: unknown): SceneSpec {
  const machine = validateMachine(value);
  return validateScene({ schemaVersion:2,name:machine.name,description:machine.description,
    document:{revision:0,strokes:[],parts:[]},visuals:[],
    entities:machine.bodies.map(b => ({id:`entity_${b.id}`,name:b.label??b.id,role:b.shape==='circle'?'wheel':'structure',bodyIds:[b.id]})),
    bodies:machine.bodies.map(b => ({id:b.id,entityId:`entity_${b.id}`,partId:null,x:b.x,y:b.y,angle:b.angle??0,material:b.material,colliders:[{...collider(b,b.x,b.y),angle:0}]})),
    joints:machine.joints.map((j,i) => ({id:`joint_${i}`,kind:'hinge',bodyA:j.bodyA,bodyB:j.bodyB,anchor:{x:j.x,y:j.y},stiffness:j.stiffness??.85,releasable:false})),
    actuators:[...machine.motors.map((m,i) => ({...m,id:`motor_${i}`,kind:'legacyMotor'})),...machine.weapons.map((w,i) => ({...w,id:`emitter_${i}`,kind:'legacyEmitter'}))],
    sensors:[],effects:[],programs:[],world:{width:WORLD.width,height:WORLD.height,ground:WORLD.ground},provenance:{source:'v1',approximations:['V1 文件没有原始笔画，显示原有碰撞结构；驱动和发射器使用 V1 兼容语义。']},
  });
}
export function importScene(value: unknown): SceneSpec {
  if (value && typeof value === 'object' && 'schemaVersion' in value) return validateScene(value);
  return migrateV1(value);
}
export function isScene(spec: MachineSpec | SceneSpec): spec is SceneSpec { return 'schemaVersion' in spec; }
