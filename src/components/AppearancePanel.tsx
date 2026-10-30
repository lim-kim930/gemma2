import { useState } from 'react';
import type { AppearanceProposal } from '../core/appearance/proposals';
import { SKIN_ASSETS } from '../core/appearance/registry';
import type { SkinAssetId } from '../core/appearance/registry';

export function AppearancePanel({disabled,preview,onPreview,onGemma,onDemo,onChange,onApply,onCancel,showOriginal,onCompare}:{
  disabled:boolean;preview:AppearanceProposal[]|null;onPreview:(hint:string)=>void;onGemma:(hint:string)=>void;onDemo:()=>void;
  onChange:(items:AppearanceProposal[])=>void;onApply:()=>void;onCancel:()=>void;showOriginal:boolean;onCompare:(value:boolean)=>void;
}){
  const [hint,setHint]=useState('方形是壳体，三角形是尖头，把它们组合成一个写实导弹。车身和轮胎也补全质感。');
  return <section className="appearance-panel" aria-label="草图造型">
    <div className="parts-heading"><b>从草图，到成品</b><span>写实外观</span></div>
    <p>让几何表达想法，补全金属外壳、尾翼和材质。</p>
    {!preview?<>
      <button className="look-demo" onClick={onDemo} disabled={disabled}>体验「方形 + 三角形」</button>
      <textarea aria-label="造型描述" maxLength={600} value={hint} onChange={e=>setHint(e.target.value)} disabled={disabled}/>
      <div className="look-actions"><button disabled={disabled} onClick={()=>onPreview(hint)}>生成写实预览</button><button disabled={disabled} onClick={()=>onGemma(hint)}>Gemma 理解造型</button></div>
      <small>几何预览无需模型；Gemma 可结合文字重新分组。首批写实素材：弹体、车身、轮胎。</small>
    </>:<>
      <p className="proposal-source">{preview[0]?.reason}</p>
      {preview.map((item,i)=><div className="look-proposal" key={item.strokeIds.join(':')}>
        <input aria-label={`造型 ${i+1} 名称`} value={item.name} maxLength={60} onChange={e=>onChange(preview.map((p,j)=>i===j?{...p,name:e.target.value}:p))}/>
        <div><select aria-label={`造型 ${i+1} 类型`} value={item.assetId} onChange={e=>onChange(preview.map((p,j)=>i===j?{...p,assetId:e.target.value as SkinAssetId}:p))}>{Object.entries(SKIN_ASSETS).map(([id,a])=><option key={id} value={id}>{a.name}</option>)}</select><button aria-label={`旋转造型 ${i+1}`} onClick={()=>onChange(preview.map((p,j)=>i===j?{...p,angle:Math.atan2(Math.sin(p.angle+Math.PI/2),Math.cos(p.angle+Math.PI/2))}:p))}>转向 ↻</button></div>
      </div>)}
      <label className="compare-art"><input type="checkbox" checked={showOriginal} onChange={e=>onCompare(e.target.checked)}/>对比原始草图</label>
      <div className="look-actions"><button disabled={disabled||preview.some(p=>!p.name.trim())} onClick={onApply}>应用造型</button><button onClick={onCancel}>放弃预览</button></div>
      <small>应用后可以撤销，物理碰撞使用独立的简化结构。</small>
    </>}
  </section>;
}
