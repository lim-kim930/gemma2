import type { SketchDocument, PartSpec } from '../document/parts';
import { groupStrokes, resolveParts } from '../document/parts';
import { SKIN_ASSETS, isSkinAssetId } from './registry';
import type { SkinAssetId } from './registry';
import { inferFacing,polygon } from './geometry';

export interface AppearanceItem { name:string; strokeIds:string[]; assetId:SkinAssetId }
export interface AppearancePlan { items:AppearanceItem[] }
export interface AppearanceProposal extends AppearanceItem { angle:number; reason:string }

export function validateAppearancePlan(value:unknown,document:SketchDocument):AppearancePlan {
  if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items)||!value.items.length||value.items.length>12)throw new Error('造型方案需要 1～12 个部件');
  const available=new Set(document.strokes.filter(s=>s.tool!=='joint').map(s=>s.id)),used=new Set<string>();
  const items=value.items.map(raw=>{
    if(!raw||typeof raw!=='object'||!isSkinAssetId(raw.assetId)||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>60||!Array.isArray(raw.strokeIds)||!raw.strokeIds.length||raw.strokeIds.length>48)throw new Error('造型部件格式或素材无效');
    const strokeIds=raw.strokeIds.map((id:unknown)=>{
      if(typeof id!=='string'||!available.has(id)||used.has(id))throw new Error(`造型引用无效或重复：${String(id)}`);
      used.add(id);return id;
    });
    return {name:raw.name,assetId:raw.assetId,strokeIds};
  });
  return {items};
}
export function parseAppearanceOutput(text:string,document:SketchDocument):AppearancePlan {
  const clean=text.replace(/<think>[\s\S]*?<\/think>/g,''),start=clean.indexOf('{'),end=clean.lastIndexOf('}');
  if(start<0||end<=start)throw new Error('模型没有返回完整造型方案');
  return validateAppearancePlan(JSON.parse(clean.slice(start,end+1)),document);
}
export function proposalsFromPlan(plan:AppearancePlan,document:SketchDocument,reason='Gemma 根据草图坐标与造型描述提出的组合'):AppearanceProposal[] {
  return validateAppearancePlan(plan,document).items.map(item=>({...item,angle:item.assetId==='wheel'?0:inferFacing(document.strokes.filter(s=>item.strokeIds.includes(s.id))),reason}));
}

/** Deterministic candidate preview. Never described as model inference. */
export function suggestAppearance(document:SketchDocument,selection:string[],hint:string):AppearanceProposal[] {
  const strokes=document.strokes.filter(s=>s.tool!=='joint'&&(!selection.length||selection.includes(s.id)));
  const items:AppearanceItem[]=[],used=new Set<string>();
  const add=(assetId:SkinAssetId,ids:string[],name=SKIN_ASSETS[assetId].name)=>{items.push({assetId,strokeIds:ids,name});ids.forEach(id=>used.add(id));};
  const polygons=strokes.map(s=>({s,p:polygon(s)}));
  const rectangles=polygons.filter(({p})=>p?.length===4),triangles=polygons.filter(({p})=>p?.length===3);
  for(const rect of rectangles){
    const points=rect.s.points,center={x:points.reduce((n,p)=>n+p.x,0)/points.length,y:points.reduce((n,p)=>n+p.y,0)/points.length};
    const size=Math.max(...points.map(p=>Math.hypot(p.x-center.x,p.y-center.y)));
    const triangle=triangles.filter(t=>!used.has(t.s.id)).find(t=>t.p!.some(a=>rect.p!.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<Math.max(18,size*.5))));
    if(triangle){add('missile',[rect.s.id,triangle.s.id]);}
  }
  const explicit=/导弹|火箭|弹体|missile|rocket/i.test(hint)?'missile':/轮胎|轮子|wheel/i.test(hint)?'wheel':/车身|底盘|车壳|chassis/i.test(hint)?'chassis':null;
  if(!items.length&&explicit&&strokes.length&& (selection.length||strokes.length<=4))add(explicit,strokes.map(s=>s.id));
  for(const stroke of strokes)if(stroke.tool==='wheel'&&!used.has(stroke.id))add('wheel',[stroke.id]);
  if(strokes.some(s=>s.tool==='wheel'))for(const rect of rectangles)if(!used.has(rect.s.id))add('chassis',[rect.s.id]);
  if(!items.length){
    const parts=resolveParts(document).filter(p=>p.role==='structure'&&p.strokeIds.some(id=>strokes.some(s=>s.id===id)));
    if(parts.length)add('chassis',parts[0].strokeIds.filter(id=>strokes.some(s=>s.id===id)));
  }
  if(!items.length)throw new Error('请圈选想重塑的笔画，并描述它是弹体、车身还是轮胎。');
  return proposalsFromPlan({items},document,'几何候选：请在预览中确认含义，可更换造型');
}
export function applyAppearance(document:SketchDocument,proposals:AppearanceProposal[]):SketchDocument {
  validateAppearancePlan({items:proposals},document);
  let next=document;
  for(const [i,p] of proposals.entries()){
    const current=resolveParts(next).find(part=>part.strokeIds.length===p.strokeIds.length&&part.strokeIds.every(id=>p.strokeIds.includes(id)));
    const role=SKIN_ASSETS[p.assetId].role;
    const part:Omit<PartSpec,'strokeIds'>={...current,id:current?.id??`look_${document.revision}_${i}_${p.strokeIds[0]}`,name:p.name,role,appearance:{assetId:p.assetId,angle:p.angle}};
    if(role!=='structure'){delete part.hinge;delete part.driveSpeed;}
    if(role==='wheel')delete part.attachTo;
    next=groupStrokes(next,p.strokeIds,part);
  }
  return next;
}
