import { useEffect, useState } from 'react';
import type { SceneSpec, SkinSpec } from '../core/scene/types';
import type { LoadedSkin } from '../render/skinAssets';
import { loadSkin } from '../render/skinAssets';
import { SKIN_ASSETS } from '../core/appearance/registry';
import { StrokeArt } from './Drawing';

function SkinImage({skin,scene}:{skin:SkinSpec;scene:SceneSpec}){
  const [loaded,setLoaded]=useState<LoadedSkin>(),[failed,setFailed]=useState(false);
  useEffect(()=>{let active=true;loadSkin(skin.assetId).then(asset=>{if(active)setLoaded(asset);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[skin.assetId]);
  const body=scene.bodies.find(b=>b.id===skin.bodyId)!;
  return <g transform={`translate(${body.x} ${body.y}) rotate(${body.angle*180/Math.PI}) translate(${skin.x} ${skin.y}) rotate(${skin.angle*180/Math.PI})`}>
    {loaded?<svg x={-skin.width/2} y={-skin.height/2} width={skin.width} height={skin.height} viewBox={`${loaded.x} ${loaded.y} ${loaded.width} ${loaded.height}`} preserveAspectRatio="none"><image href={SKIN_ASSETS[skin.assetId].src} width={loaded.image.naturalWidth} height={loaded.image.naturalHeight}/></svg>:<text textAnchor="middle" fontSize="13" fill="#9b7052">{failed?'素材加载失败':'加载写实素材…'}</text>}
  </g>;
}
export function StyledArt({scene,showOriginal=false}:{scene:SceneSpec;showOriginal?:boolean}){
  const covered=new Set(showOriginal?[]:scene.skins?.flatMap(s=>s.sourceStrokeIds));
  return <svg className="styled-surface" viewBox="0 0 1400 640" preserveAspectRatio="none" aria-label={showOriginal?'原始草图预览':'写实造型预览'} role="img">
    <StrokeArt strokes={scene.document.strokes.filter(s=>!covered.has(s.id))}/>
    {!showOriginal&&scene.skins?.map(s=><SkinImage key={s.id} skin={s} scene={scene}/>)}
  </svg>;
}
