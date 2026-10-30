import type { SketchDocument } from '../document/parts';
import { SKIN_ASSETS } from './registry';
import { simplifyPath } from './geometry';

export const APPEARANCE_SYSTEM_PROMPT=`Interpret a rough 2D sketch into semantic groups for a physics crafting game. Input is stroke coordinates and user intent, not an image. Return ONLY JSON {"items":[{"name":"short Chinese name","strokeIds":["existing_id"],"assetId":"missile"}]}.
Available finished photorealistic local assets: missile (a fictional pointed metal game payload), chassis (a low metal vehicle body WITHOUT wheels), wheel (one circular rubber tire). These are appearance assets, not executable behaviors. You do not generate images.
Group a rectangle/casing and an adjacent triangle/nose into ONE missile when that matches the user's intent. Wheels remain separate from the chassis. Combine multiple frame strokes into one chassis when suitable. Preserve the sketch layout and direction. Only reference provided non-joint stroke IDs. Each stroke can belong to at most one item. Never include unrelated strokes just to fill a group. Maximum 12 items. No coordinates, scripts, markdown, explanations, motors or weapons in your output.`;
export function makeAppearancePrompt(document:SketchDocument,selection:string[],hint:string):string {
  const strokes=document.strokes.filter(s=>s.tool!=='joint'&&(!selection.length||selection.includes(s.id))).map(s=>({id:s.id,tool:s.tool,points:simplifyPath(s.points,5).slice(0,48).map(p=>({x:Math.round(p.x),y:Math.round(p.y)}))}));
  return `Intent: ${hint.slice(0,600)}\nAvailable assets: ${JSON.stringify(Object.entries(SKIN_ASSETS).map(([id,a])=>({id,name:a.name})))}\nStrokes: ${JSON.stringify(strokes)}\nReturn the semantic appearance grouping as JSON.`;
}
