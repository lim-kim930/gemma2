export const SKIN_ASSETS = {
  missile: { name:'游戏导弹', src:'/assets/realistic/missile-v1.png', aspect:3.1, role:'payload',material:'metal' },
  chassis: { name:'金属车身', src:'/assets/realistic/chassis-v2.png', aspect:2.8, role:'structure',material:'metal' },
  wheel: { name:'工业轮胎', src:'/assets/realistic/wheel-v1.png', aspect:1, role:'wheel',material:'wood' },
} as const;
export type SkinAssetId = keyof typeof SKIN_ASSETS;
export const isSkinAssetId = (value:unknown):value is SkinAssetId => typeof value==='string'&&Object.hasOwn(SKIN_ASSETS,value);
export interface PartAppearance { assetId:SkinAssetId; angle:number }
