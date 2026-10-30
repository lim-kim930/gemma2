import type { Point, Stroke } from '../types';
import { analyzeSketch } from '../sketch';
import type { PartAppearance } from '../appearance/registry';

export type PartRole = 'structure' | 'wheel' | 'payload' | 'decoration';
export interface PartSpec {
  id: string;
  name: string;
  role: PartRole;
  strokeIds: string[];
  attachTo?: string;
  hinge?: { partId: string; anchor: Point };
  driveSpeed?: number;
  appearance?: PartAppearance;
}
export interface SketchDocument { revision: number; strokes: Stroke[]; parts: PartSpec[] }
export const ROLE_NAMES: Record<PartRole, string> = { structure: '结构', wheel: '轮子', payload: '可分离载荷', decoration: '装饰' };

/** Explicit groups win; ungrouped paths retain stable, separate identities. */
export function resolveParts(document: SketchDocument): PartSpec[] {
  const used = new Set(document.parts.flatMap(part => part.strokeIds));
  const wheels = new Set(analyzeSketch(document.strokes).filter(f=>f.kind==='wheel').map(f=>f.id));
  return [...document.parts, ...document.strokes.filter(s => s.tool !== 'joint' && !used.has(s.id)).map(s => ({
    id: `part_${s.id}`, name: wheels.has(s.id) ? '轮子' : '手绘部件',
    role: wheels.has(s.id) ? 'wheel' as const : 'structure' as const, strokeIds: [s.id],
  }))];
}

export function pruneParts(parts: PartSpec[], strokes: Stroke[]): PartSpec[] {
  const ids = new Set(strokes.map(s => s.id));
  const next = parts.map(p => ({ ...p, strokeIds: p.strokeIds.filter(id => ids.has(id)) })).filter(p => p.strokeIds.length);
  const available = new Set([...next.map(p => p.id), ...strokes.map(s => `part_${s.id}`)]);
  return next.map(p => ({...p,...(p.attachTo&&!available.has(p.attachTo)?{attachTo:undefined}:{}),...(p.hinge&&!available.has(p.hinge.partId)?{hinge:undefined,driveSpeed:undefined}:{})}));
}

export function groupStrokes(document: SketchDocument, strokeIds: string[], part: Omit<PartSpec, 'strokeIds'>): SketchDocument {
  const selected = new Set(strokeIds);
  if (!selected.size || strokeIds.some(id => !document.strokes.some(s => s.id === id && s.tool !== 'joint'))) throw new Error('请选择有效的外观笔画');
  const parts = document.parts.filter(p => p.id !== part.id).map(p => ({ ...p, strokeIds: p.strokeIds.filter(id => !selected.has(id)) })).filter(p => p.strokeIds.length);
  return { ...document, revision: document.revision + 1, parts: pruneParts([...parts, { ...part, strokeIds: [...selected] }], document.strokes) };
}
