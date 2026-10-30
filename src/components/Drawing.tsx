import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Material, Point, Stroke, Tool } from '../core/types';
import { MATERIAL_COLORS, WORLD } from '../core/types';

export function eventPoint(event: PointerEvent<SVGSVGElement | HTMLCanvasElement>): Point {
  const rect=event.currentTarget.getBoundingClientRect();
  return { x:(event.clientX-rect.left)/rect.width*WORLD.width,y:(event.clientY-rect.top)/rect.height*WORLD.height };
}
export function StrokeArt({strokes,thin=false}:{strokes:Stroke[];thin?:boolean}) {
  return <>{strokes.map(s=>s.tool==='joint'?<g key={s.id} stroke="#ed623b" strokeWidth="3" fill="#fcf8ed"><circle cx={s.points[0].x} cy={s.points[0].y} r="7"/><path d={`M${s.points[0].x-3},${s.points[0].y}h6m-3,-3v6`}/></g>:<g key={s.id} fill="none" stroke={MATERIAL_COLORS[s.material]} strokeWidth={thin?3:5} strokeLinecap="round" strokeLinejoin="round"><path d={s.points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}/>{s.tool==='wheel'&&<><circle cx={(Math.min(...s.points.map(p=>p.x))+Math.max(...s.points.map(p=>p.x)))/2} cy={(Math.min(...s.points.map(p=>p.y))+Math.max(...s.points.map(p=>p.y)))/2} r="5" fill="#f6f4ea"/><path strokeWidth="1.5" strokeDasharray="5 7" d={s.points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}/></>}</g>)}</>;
}

export function Drawing({strokes,onChange,tool,material,disabled,selection=[],onSelect=()=>{},hideArtwork=false}:{strokes:Stroke[];onChange:(strokes:Stroke[])=>void;tool:Tool;material:Material;disabled:boolean;selection?:string[];onSelect?:(ids:string[])=>void;hideArtwork?:boolean}) {
  const draft=useRef<Stroke|null>(null);
  const base=useRef<Stroke[]>([]);
  const start=useRef<Point>({x:0,y:0});
  const [box,setBox]=useState<{a:Point;b:Point}|null>(null);
  const finish=()=>{
    if(box){
      const left=Math.min(box.a.x,box.b.x),right=Math.max(box.a.x,box.b.x),top=Math.min(box.a.y,box.b.y),bottom=Math.max(box.a.y,box.b.y);
      const click=Math.hypot(right-left,bottom-top)<8;
      onSelect(strokes.filter(s=>s.tool!=='joint'&&(click?s.points.some(p=>Math.hypot(p.x-box.a.x,p.y-box.a.y)<16):s.points.every(p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom))).map(s=>s.id));
      setBox(null);
    }
    draft.current=null;
  };
  const erase=(point:Point)=>onChange(strokes.filter(s=>!s.points.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<23)));
  return <svg className={`drawing-surface tool-${tool}`} viewBox="0 0 1400 640" preserveAspectRatio="none" aria-label="手绘机关画布" role="img"
    onPointerDown={event=>{
      if(disabled || event.button!==0)return;
      const point=eventPoint(event);
      if(point.x>WORLD.drawingRight||point.y>WORLD.ground||point.x<55||point.y<55)return;
      event.currentTarget.setPointerCapture(event.pointerId);
      if(tool==='select'){setBox({a:point,b:point});return;}
      if(tool==='eraser'){erase(point);return;}
      if(strokes.length>=48)return;
      start.current=point;base.current=strokes;
      draft.current={id:`s_${crypto.randomUUID()}`,tool,material,points:[point]};
      onChange([...strokes,draft.current]);
    }}
    onPointerMove={event=>{
      if(disabled)return;
      const point=eventPoint(event);
      if(tool==='select'){if(box)setBox({...box,b:point});return;}
      if(tool==='eraser' && event.buttons===1){erase(point);return;}
      if(!draft.current)return;
      const p={x:Math.max(55,Math.min(710,point.x)),y:Math.max(55,Math.min(525,point.y))};
      if(tool==='joint')return;
      if(tool==='wheel'){
        const r=Math.min(100,Math.hypot(p.x-start.current.x,p.y-start.current.y));
        draft.current={...draft.current,points:Array.from({length:49},(_,i)=>({x:Math.max(10,Math.min(735,start.current.x+Math.cos(i/48*Math.PI*2)*r)),y:Math.max(30,Math.min(530,start.current.y+Math.sin(i/48*Math.PI*2)*r))}))};
      }else{
        if(Math.hypot(p.x-draft.current.points.at(-1)!.x,p.y-draft.current.points.at(-1)!.y)<2)return;
        if(draft.current.points.length>=1500)return;
        draft.current={...draft.current,points:[...draft.current.points,p]};
      }
      onChange([...base.current,draft.current]);
    }}
    onPointerUp={finish} onPointerCancel={()=>{draft.current=null;setBox(null);}} onLostPointerCapture={()=>{draft.current=null;setBox(null);}}>
    {!hideArtwork&&<StrokeArt strokes={strokes}/>}
    <g pointerEvents="none" fill="none" stroke="#ed623b" strokeWidth="9" opacity=".35">{strokes.filter(s=>selection.includes(s.id)).map(s=><path key={s.id} d={s.points.map((p,i)=>`${i?'L':'M'}${p.x},${p.y}`).join(' ')}/>)}</g>
    {box&&<rect pointerEvents="none" x={Math.min(box.a.x,box.b.x)} y={Math.min(box.a.y,box.b.y)} width={Math.abs(box.a.x-box.b.x)} height={Math.abs(box.a.y-box.b.y)} fill="#ed623b15" stroke="#ed623b" strokeWidth="2" strokeDasharray="6 5"/>}
    {!strokes.length&&<g fill="#a3aa9b" textAnchor="middle" pointerEvents="none"><text x="354" y="321" fontSize="24" fontFamily="serif">从一笔天马行空开始</text><text x="354" y="355" fontSize="14">画几根木梁、两个轮子，剩下的交给物理。</text></g>}
  </svg>;
}
