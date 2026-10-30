import { useEffect, useState } from 'react';
import type { PartSpec, PartRole, SketchDocument } from '../core/document/parts';
import { resolveParts, ROLE_NAMES } from '../core/document/parts';

export function PartsPanel({document,selection,onGroup,onSelect,onRemove,disabled}:{
  document:SketchDocument;selection:string[];onGroup:(part:Omit<PartSpec,'strokeIds'>)=>void;
  onSelect:(ids:string[])=>void;onRemove:(id:string)=>void;disabled:boolean;
}) {
  const [name,setName]=useState('新部件'),[role,setRole]=useState<PartRole>('structure'),[attachTo,setAttachTo]=useState('');
  const parts=resolveParts(document), current=parts.find(p=>p.strokeIds.length===selection.length&&p.strokeIds.every(id=>selection.includes(id)));
  const selectionKey=selection.join('|');
  useEffect(()=>{setName(current?.name??'新部件');setRole(current?.role??'structure');setAttachTo(current?.attachTo??'');},[selectionKey,document.revision]);
  return <section className="parts-panel" aria-label="手绘部件">
    <div className="parts-heading"><b>部件</b><span>{parts.length} 个 · 已选 {selection.length} 笔</span></div>
    <p>用圈选工具框住笔画，或点击部件名称。分组后的笔画共同运动。</p>
    <div className="part-list">{parts.map(p=><div key={p.id} className={p.strokeIds.some(id=>selection.includes(id))?'active':''}>
      <button disabled={disabled} onClick={()=>{onSelect(p.strokeIds);setName(p.name);setRole(p.role);setAttachTo(p.attachTo??'');}} aria-label={`选择部件 ${p.name}`}><span>{p.name}</span><small>{ROLE_NAMES[p.role]} · {p.strokeIds.length} 笔</small></button>
      {document.parts.some(explicit=>explicit.id===p.id)&&<button disabled={disabled} aria-label={`取消分组 ${p.name}`} onClick={()=>onRemove(p.id)}>拆组</button>}
    </div>)}</div>
    {!!selection.length&&<div className="part-editor">
      <label>名称<input aria-label="部件名称" maxLength={60} value={name} disabled={disabled} onChange={e=>setName(e.target.value)}/></label>
      <label>用途<select aria-label="部件用途" value={role} disabled={disabled} onChange={e=>setRole(e.target.value as PartRole)}>{Object.entries(ROLE_NAMES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      {(role==='decoration'||role==='payload')&&<label>绑定到<select aria-label="部件绑定" value={attachTo} disabled={disabled} onChange={e=>setAttachTo(e.target.value)}><option value="">自动选择最近结构</option>{parts.filter(p=>p.role!=='decoration'&&p.id!==current?.id&&!p.strokeIds.some(id=>selection.includes(id))).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}
      <button className="group-button" disabled={disabled||!name.trim()} onClick={()=>onGroup({id:current?.id??`group_${crypto.randomUUID()}`,name:name.trim(),role,...(attachTo&&(role==='decoration'||role==='payload')?{attachTo}:{}),...(current?.hinge&&role==='structure'?{hinge:current.hinge,driveSpeed:current.driveSpeed}:{}),...(current?.appearance&&role!=='decoration'?{appearance:current.appearance}:{})})}>保存部件分组</button>
    </div>}
  </section>;
}
