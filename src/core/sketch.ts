import type { MachineSpec, Material, Point, SketchFeature, Stroke } from './types';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function analyzeSketch(strokes: Stroke[]): SketchFeature[] {
  return strokes.filter(s => s.points.length > 0).map(stroke => {
    const xs = stroke.points.map(p => p.x), ys = stroke.points.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    const width = Math.max(...xs) - x, height = Math.max(...ys) - y;
    const center = { x: x + width / 2, y: y + height / 2 };
    const first = stroke.points[0], last = stroke.points.at(-1)!;
    const length = stroke.points.slice(1).reduce((sum, p, i) => sum + distance(stroke.points[i], p), 0);
    const radius = (width + height) / 4;
    const closed = distance(first, last) < Math.max(18, radius * .65);
    const wheel = stroke.tool === 'wheel' || (stroke.tool !== 'joint' && closed && width > 20 && height > 20 && width / height > .65 && width / height < 1.45 && length > radius * 4.5);
    // Extreme points provide the beam's orientation even for a closed skinny outline.
    let farthest = last;
    for (const p of stroke.points) if (distance(first, p) > distance(first, farthest)) farthest = p;
    const step = Math.max(1, Math.floor(stroke.points.length / 14));
    return {
      id: stroke.id, material: stroke.material,
      kind: stroke.tool === 'joint' ? 'joint' : wheel ? 'wheel' : Math.min(width, height) < 30 || Math.max(width, height) / Math.max(1, Math.min(width, height)) > 3 ? 'beam' : 'shape',
      bounds: { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) },
      center: { x: Math.round(center.x), y: Math.round(center.y) },
      radius: wheel ? Math.round(radius) : undefined,
      angle: Math.atan2(farthest.y - first.y, farthest.x - first.x),
      length: Math.round(length),
      points: stroke.points.filter((_, i) => i % step === 0).slice(0, 15).map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })),
    };
  });
}

export function buildGeometry(strokes: Stroke[]): MachineSpec {
  const features = analyzeSketch(strokes);
  const solids: (SketchFeature & { sourceStrokeId: string })[] = [];
  const simplify = (points: Point[], epsilon: number): Point[] => {
    if(points.length<3)return points;
    const first=points[0],last=points.at(-1)!;
    const dx=last.x-first.x,dy=last.y-first.y,denom=dx*dx+dy*dy;
    let max=0,index=0;
    for(let i=1;i<points.length-1;i++){
      const p=points[i];const t=denom?Math.max(0,Math.min(1,((p.x-first.x)*dx+(p.y-first.y)*dy)/denom)):0;
      const d=Math.hypot(p.x-first.x-t*dx,p.y-first.y-t*dy);
      if(d>max){max=d;index=i;}
    }
    return max>epsilon?[...simplify(points.slice(0,index+1),epsilon).slice(0,-1),...simplify(points.slice(index),epsilon)]:[first,last];
  };
  for(const source of features.filter(f=>f.kind!=='joint')){
    const feature = { ...source, sourceStrokeId: source.id };
    if(feature.kind==='wheel'){solids.push(feature);continue;}
    const stroke=strokes.find(s=>s.id===feature.id)!;
    const points=simplify(stroke.points,8);
    if(distance(points[0],points.at(-1)!)<18 && feature.bounds.width>30 && feature.bounds.height>30){solids.push(feature);continue;}
    if(points.length===1){solids.push(feature);continue;}
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];if(distance(a,b)<6)continue;
      solids.push({...feature,id:points.length===2?feature.id:`${feature.id}_${i}`,kind:'beam',points:[a,b],center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},angle:Math.atan2(b.y-a.y,b.x-a.x),length:distance(a,b),bounds:{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y)}});
    }
  }
  if (!solids.length) throw new Error('先画几笔木梁或轮子，再让机关动起来。');
  if (solids.length > 48) throw new Error('机关最多支持 48 个零件，请减少笔画。');
  const bodies = solids.map(f => ({
    id: f.id, sourceStrokeId: f.sourceStrokeId, shape: f.kind === 'wheel' ? 'circle' as const : 'rectangle' as const,
    x: f.center.x, y: f.center.y, material: f.material,
    ...(f.kind === 'wheel' ? { radius: Math.max(6, f.radius!) } : f.kind === 'beam' ? {
      width: Math.max(12, f.length), height: 12, angle: f.angle,
    } : { width: Math.max(12, f.bounds.width), height: Math.max(12, f.bounds.height) }),
    label: f.kind === 'wheel' ? '轮子' : '手绘零件',
  }));
  const joints: MachineSpec['joints'] = [];
  const pairs = new Set<string>();
  const project = (p:Point,a:Point,b:Point):Point=>{
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    return {x:a.x+dx*t,y:a.y+dy*t};
  };
  const nearBeam = (p:Point,f:SketchFeature)=>f.kind==='beam'?project(p,f.points[0],f.points.at(-1)!):f.center;
  const contact = (f:SketchFeature,g:SketchFeature):Point|null=>{
    if(f.kind==='beam'&&g.kind==='beam'){
      const a=f.points[0],b=f.points.at(-1)!,c=g.points[0],d=g.points.at(-1)!;
      const den=(b.x-a.x)*(d.y-c.y)-(b.y-a.y)*(d.x-c.x);
      if(Math.abs(den)>.0001){
        const t=((c.x-a.x)*(d.y-c.y)-(c.y-a.y)*(d.x-c.x))/den;
        const u=((c.x-a.x)*(b.y-a.y)-(c.y-a.y)*(b.x-a.x))/den;
        if(t>=0&&t<=1&&u>=0&&u<=1)return {x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)};
      }
    }
    for(const p of f.points){const q=nearBeam(p,g);if(distance(p,q)<20)return {x:(p.x+q.x)/2,y:(p.y+q.y)/2};}
    for(const p of g.points){const q=nearBeam(p,f);if(distance(p,q)<20)return {x:(p.x+q.x)/2,y:(p.y+q.y)/2};}
    return null;
  };
  const attach = (a: string, b: string, point: Point, kind: 'fixed' | 'hinge' = 'fixed') => {
    const key = [a, b].sort().join(':');
    if (pairs.has(key)) return;
    pairs.add(key); joints.push({ bodyA: a, bodyB: b, x: point.x, y: point.y, stiffness: .85, kind });
  };
  for (const marker of features.filter(f => f.kind === 'joint')) {
    const nearest = [...solids].sort((a,b) => distance(nearBeam(marker.center,a), marker.center) - distance(nearBeam(marker.center,b), marker.center));
    if (nearest.length >= 2) attach(nearest[0].id, nearest[1].id, marker.center, 'hinge');
  }
  // Connect touching beams; wheels use a single axle so they remain free to rotate.
  for (const f of solids) {
    const candidates = solids.filter(other => other.id !== f.id && other.kind !== 'wheel');
    if (f.kind === 'wheel') {
      const nearest = candidates.sort((a,b) => distance(nearBeam(f.center,a),f.center)-distance(nearBeam(f.center,b),f.center))[0];
      if (nearest) attach(f.id, nearest.id, f.center, 'hinge');
    } else {
      for (const g of candidates) {
        if (g.id <= f.id) continue;
        const near = contact(f,g);
        if (near) attach(f.id, g.id, near);
      }
    }
  }
  return {
    name: '手绘原型', description: '按笔画几何构建物理机关。相接骨架固定装配；轮子保留独立转轴与驱动，关节标记保留活动连接。',
    bodies, joints, motors: solids.filter(f => f.kind === 'wheel').map(f => ({ bodyId: f.id, speed: .065 })), weapons: [],
  };
}

export const EXAMPLES = [
  { id: 'catapult', name: '长臂投石车', subtitle: '轮子 × 杠杆 × 一点想象力', prompt: '让这辆投石车的两个轮子向右行驶，长臂周期性地向城堡抛出石弹。保留手绘结构。' },
  { id: 'spider', name: '六足漫步者', subtitle: '两组轮转足，踩着重力前进', prompt: '保留两组三足转子的转轴和驱动，让六足机关向右前进。不要把腿连接成自由摆动的链条。' },
  { id: 'ram', name: '重锤攻城车', subtitle: '简单的结构，直接的力量', prompt: '让攻城车的大轮子向右滚动，把车头的金属撞锤牢固连接到车架，用撞击推倒城墙。' },
] as const;

export function exampleSketch(id: string): Stroke[] {
  let seq = 0;
  const beam = (points: number[][], material: Material = 'wood'): Stroke => ({ id: `p${++seq}`, tool: 'pen', material, points: points.map(([x,y]) => ({ x,y })) });
  const circle = (x: number, y: number, r: number): Stroke => ({ id: `p${++seq}`, tool: 'wheel', material: 'wood', points: Array.from({ length: 49 }, (_, i) => ({ x: x + Math.cos(i / 48 * Math.PI * 2) * r, y: y + Math.sin(i / 48 * Math.PI * 2) * r })) });
  if (id === 'spider') return [
    beam([[220,350],[420,350],[420,380],[220,380],[220,350]]),
    ...[250,390].flatMap(x=>[0,1,2].map(i=>{
      const angle=Math.PI/2+i*Math.PI*2/3;
      return beam([[x,395],[x+Math.cos(angle)*55,395+Math.sin(angle)*55],[x+Math.cos(angle+.18)*98,395+Math.sin(angle+.18)*98]]);
    })),
    circle(250,395,12),circle(390,395,12),
  ];
  if (id === 'ram') return [
    beam([[190,420],[430,420]]), beam([[225,416],[250,340],[375,340],[400,416]]),
    beam([[260,355],[490,355]], 'metal'), beam([[490,330],[490,385]], 'metal'),
    circle(235,470,49), circle(390,470,49), beam([[225,340],[405,340]]),
  ];
  return [
    beam([[205,432],[427,432]]), beam([[249,428],[306,329],[369,428]]),
    beam([[219,405],[442,275]]), beam([[413,280],[457,280],[457,263]], 'metal'),
    circle(248,479,40), circle(387,479,40),
    beam([[232,441],[401,441]]),
  ];
}
