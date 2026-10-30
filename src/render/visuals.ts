import type { Point } from '../core/types';
import type { SkinSpec, VisualSpec } from '../core/scene/types';
import { readySkin } from './skinAssets';

export function worldVisualPoints(visual: VisualSpec, pose?: {position:Point;angle:number}): Point[] {
  if (!pose) return visual.points.map(p=>({...p}));
  const cos=Math.cos(pose.angle),sin=Math.sin(pose.angle);
  return visual.points.map(p=>({x:pose.position.x+p.x*cos-p.y*sin,y:pose.position.y+p.x*sin+p.y*cos}));
}
export function drawVisuals(ctx: CanvasRenderingContext2D, visuals: VisualSpec[], bodies: Map<string, {position:Point;angle:number}>,skins:SkinSpec[]=[],showOriginal=false) {
  const loaded=showOriginal?[]:skins.map(s=>({s,asset:readySkin(s.assetId)})).filter(item=>item.asset);
  const covered=new Set(loaded.flatMap(item=>item.s.sourceStrokeIds));
  for (const visual of visuals) {
    if(covered.has(visual.strokeId))continue;
    ctx.save(); const body=visual.bodyId?bodies.get(visual.bodyId):undefined;
    if(body){ctx.translate(body.position.x,body.position.y);ctx.rotate(body.angle);}
    ctx.strokeStyle=visual.color;ctx.lineWidth=visual.width;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();visual.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    if(visual.points.length===1){const p=visual.points[0];ctx.arc(p.x,p.y,visual.tool==='joint'?7:2,0,Math.PI*2);}
    ctx.stroke();ctx.restore();
  }
  for(const {s,asset} of loaded){
    ctx.save();const body=bodies.get(s.bodyId);if(body){ctx.translate(body.position.x,body.position.y);ctx.rotate(body.angle);}
    ctx.translate(s.x,s.y);ctx.rotate(s.angle);
    ctx.drawImage(asset!.image,asset!.x,asset!.y,asset!.width,asset!.height,-s.width/2,-s.height/2,s.width,s.height);ctx.restore();
  }
}
