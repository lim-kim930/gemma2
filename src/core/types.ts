export type Point = { x: number; y: number };
export type Tool = 'pen' | 'wheel' | 'joint' | 'eraser' | 'select';
export type Material = 'wood' | 'metal' | 'stone';
export interface Stroke { id: string; tool: 'pen' | 'wheel' | 'joint'; points: Point[]; material: Material }
export interface BodySpec {
  id: string;
  shape: 'rectangle' | 'circle';
  x: number; y: number;
  width?: number; height?: number; radius?: number;
  angle?: number;
  material: Material;
  label?: string;
  sourceStrokeId?: string;
}
export interface JointSpec { bodyA: string; bodyB: string | null; x: number; y: number; stiffness?: number; kind?: 'fixed' | 'hinge' }
export interface MotorSpec { bodyId: string; speed: number }
export interface WeaponSpec { bodyId: string; offsetX: number; offsetY: number; speed: number; angle: number; interval: number }
export interface MachineSpec {
  name: string; description: string;
  bodies: BodySpec[];
  joints: JointSpec[];
  motors: MotorSpec[];
  weapons: WeaponSpec[];
}
export interface SketchFeature {
  id: string; material: Material; kind: 'wheel' | 'joint' | 'beam' | 'shape';
  bounds: { x: number; y: number; width: number; height: number };
  center: Point; radius?: number; angle: number; length: number; points: Point[];
}
export type ModelStatus = 'idle' | 'loading' | 'ready' | 'generating' | 'error';
export interface ModelProgress { status: ModelStatus; message: string; progress?: number; detail?: string }
export interface WorldStats { elapsed: number; damage: number; hits: number; bodies: number; settled: boolean; displacement: number }
export const WORLD = { width: 1400, height: 640, ground: 530, drawingRight: 720 };
export const MATERIAL_COLORS = { wood: '#99714e', metal: '#5b737c', stone: '#92917d' };
