import { SKIN_ASSETS } from '../core/appearance/registry';
import type { SkinAssetId } from '../core/appearance/registry';

export interface LoadedSkin { image:HTMLImageElement; x:number;y:number;width:number;height:number }
const cache=new Map<SkinAssetId,{ready?:LoadedSkin;pending:Promise<LoadedSkin>}>();

export function loadSkin(assetId:SkinAssetId):Promise<LoadedSkin> {
  const cached=cache.get(assetId);if(cached)return cached.pending;
  const image=new Image();
  const entry:{ready?:LoadedSkin;pending:Promise<LoadedSkin>}={pending:new Promise((resolve,reject)=>{
    image.onload=()=>{
      try{
        // Trim transparent padding at render time, preserving the original alpha asset on disk.
        const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
        const ctx=canvas.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let left=canvas.width,top=canvas.height,right=0,bottom=0;
        for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>20){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
        if(left>right||top>bottom)throw new Error('写实素材没有可见像素');
        const ready={image,x:left,y:top,width:right-left+1,height:bottom-top+1};entry.ready=ready;resolve(ready);
      }catch(error){reject(error);}
    };
    image.onerror=()=>reject(new Error(`写实素材加载失败：${SKIN_ASSETS[assetId].name}`));
  })};
  cache.set(assetId,entry);image.src=SKIN_ASSETS[assetId].src;
  return entry.pending;
}
export function readySkin(assetId:SkinAssetId):LoadedSkin|undefined {
  if(!cache.has(assetId))void loadSkin(assetId).catch(()=>{});
  return cache.get(assetId)?.ready;
}
