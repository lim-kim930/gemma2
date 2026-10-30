import type { Material, Point, Stroke, WeaponSpec } from '../types';
import type { SketchDocument } from '../document/parts';
import type { SkinAssetId } from '../appearance/registry';

export type Collider = { x: number; y: number; angle: number; material?: Material } & (
  { shape: 'rectangle'; width: number; height: number } | { shape: 'circle'; radius: number }
);
export interface SceneBody {
  id: string; entityId: string; partId: string | null;
  sourcePartIds?: string[];
  x: number; y: number; angle: number; material: Material;
  colliders: Collider[];
}
export interface SceneEntity { id: string; name: string; role: 'structure' | 'wheel' | 'payload'; bodyIds: string[] }
export interface SceneJoint {
  id: string; kind: 'hinge' | 'fixed'; bodyA: string; bodyB: string | null;
  anchor: Point; stiffness: number; releasable: boolean;
}
export interface VisualSpec {
  id: string; strokeId: string; bodyId: string | null;
  points: Point[]; color: string; width: number; tool: Stroke['tool'];
}
export interface SkinSpec {
  id:string;partId:string;bodyId:string;assetId:SkinAssetId;sourceStrokeIds:string[];
  x:number;y:number;width:number;height:number;angle:number;
}
// M1 preserves V1 controls explicitly. Bounded actuators/programs replace these in M2.
export type LegacyActuator = { id: string } & (
  { kind: 'legacyMotor'; bodyId: string; speed: number } | ({ kind: 'legacyEmitter' } & WeaponSpec)
);
export interface SceneSpec {
  schemaVersion: 2;
  name: string; description: string;
  document: SketchDocument;
  visuals: VisualSpec[];
  skins?: SkinSpec[];
  entities: SceneEntity[];
  bodies: SceneBody[];
  joints: SceneJoint[];
  actuators: LegacyActuator[];
  sensors: never[]; effects: never[]; programs: never[];
  world: { width: number; height: number; ground: number };
  provenance: { source: 'sketch' | 'v1'; approximations: string[] };
}
