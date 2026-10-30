import type { Point, Stroke } from '../types';
import type { PartAppearance } from './registry';
import { SKIN_ASSETS } from './registry';

export function simplifyPath(points:Point[],epsilon:number):Point[] {
  if(points.length<3)return points;
  const a=points[0],b=points.at(-1)!,dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
  let farthest=0,index=0;
  for(let i=1;i<points.length-1;i++){
    const t=den?Math.max(0,Math.min(1,((points[i].x-a.x)*dx+(points[i].y-a.y)*dy)/den)):0;
    const distance=Math.hypot(points[i].x-a.x-t*dx,points[i].y-a.y-t*dy);
    if(distance>farthest){farthest=distance;index=i;}
  }
  return farthest>epsilon?[...simplifyPath(points.slice(0,index+1),epsilon).slice(0,-1),...simplifyPath(points.slice(index),epsilon)]:[a,b];
}
export function polygon(stroke:Stroke):Point[]|null {
  if(stroke.tool!=='pen'||stroke.points.length<4)return null;
  const points=stroke.points,xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const size=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  if(Math.hypot(points[0].x-points.at(-1)!.x,points[0].y-points.at(-1)!.y)>Math.max(10,size*.12))return null;
  const simplified=simplifyPath([...points.slice(0,-1),points[0]],Math.max(3,size*.04));
  return simplified.slice(0,-1);
}
export function inferFacing(strokes:Stroke[]):number {
  const triangle=strokes.map(polygon).find(p=>p?.length===3);
  if(triangle){
    const others=strokes.filter(s=>polygon(s)?.length!==3).flatMap(s=>s.points);
    if(others.length){
      const center={x:others.reduce((n,p)=>n+p.x,0)/others.length,y:others.reduce((n,p)=>n+p.y,0)/others.length};
      const tip=[...triangle].sort((a,b)=>Math.hypot(b.x-center.x,b.y-center.y)-Math.hypot(a.x-center.x,a.y-center.y))[0];
      const base=triangle.filter(p=>p!==tip),mid={x:(base[0].x+base[1].x)/2,y:(base[0].y+base[1].y)/2};
      return Math.atan2(tip.y-mid.y,tip.x-mid.x);
    }
  }
  const points=strokes.flatMap(s=>s.points),mean={x:points.reduce((n,p)=>n+p.x,0)/points.length,y:points.reduce((n,p)=>n+p.y,0)/points.length};
  let xx=0,xy=0,yy=0;
  for(const p of points){xx+=(p.x-mean.x)**2;xy+=(p.x-mean.x)*(p.y-mean.y);yy+=(p.y-mean.y)**2;}
  return .5*Math.atan2(2*xy,xx-yy);
}
export function appearanceFrame(strokes:Stroke[],appearance:PartAppearance) {
  const cos=Math.cos(appearance.angle),sin=Math.sin(appearance.angle);
  const points=strokes.flatMap(s=>s.points).map(p=>({x:p.x*cos+p.y*sin,y:-p.x*sin+p.y*cos}));
  const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
  let width=Math.max(12,right-left),height=Math.max(12,bottom-top);
  if(appearance.assetId==='wheel')width=height=Math.max(width,height);
  if(appearance.assetId==='wheel')width=height=Math.min(240,width);
  else if(appearance.assetId==='missile'){
    // A square is an intent cue; complete a plausible elongated casing rather than stretching a photograph into a square.
    width=Math.max(width,height*3);height=Math.max(height,width/SKIN_ASSETS.missile.aspect);
  }
  const cx=(left+right)/2,cy=(top+bottom)/2;
  return {x:cx*cos-cy*sin,y:cx*sin+cy*cos,width,height,angle:appearance.angle};
}
