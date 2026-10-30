import { expect,test } from '@playwright/test';

for(const name of ['长臂投石车','重锤攻城车','六足漫步者'])test(`${name} lands, advances, pauses and resets in the actual workshop`,async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await page.getByRole('button',{name:new RegExp(name)}).click();
  await page.getByRole('button',{name:/几何试运行/}).click();
  const travel=page.getByLabel('主体水平位移');
  const displacement=async()=>Number((await travel.innerText()).replace(/[^\d.-]/g,''));
  await expect.poll(displacement,{timeout:8000}).toBeGreaterThan(240);
  await page.getByRole('button',{name:'暂停',exact:true}).click();
  await page.waitForTimeout(250);const paused=await travel.innerText();
  await page.waitForTimeout(300);await expect(travel).toHaveText(paused);
  await page.screenshot({path:`test-results/vehicle-${name}.png`,fullPage:true});
  await page.getByRole('button',{name:'重置试验',exact:true}).click();
  await expect.poll(displacement,{timeout:1500}).toBeLessThan(100);
  await page.getByRole('button',{name:'机关代码',exact:false}).click();
  await expect(page.locator('pre code')).toContainText('colliders');
  expect(errors).toEqual([]);
});
