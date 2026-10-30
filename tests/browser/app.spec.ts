import { expect, test } from '@playwright/test';

test('drawing, undo, simulation, pause, code, level and draft restore work',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'画点离谱的。让它动起来。'})).toBeVisible();
  await expect(page.locator('.coordinate-info')).toContainText('7 笔画');
  await page.getByRole('button',{name:'自由创作',exact:true}).click();
  await expect(page.locator('.coordinate-info')).toContainText('0 笔画');
  const box=await page.getByLabel('手绘机关画布').boundingBox();
  await page.mouse.move(box!.x+box!.width*.2,box!.y+box!.height*.45);
  await page.mouse.down();await page.mouse.move(box!.x+box!.width*.35,box!.y+box!.height*.65,{steps:15});await page.mouse.up();
  await expect(page.locator('.coordinate-info')).toContainText('1 笔画');
  await page.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(page.locator('.coordinate-info')).toContainText('0 笔画');
  await page.getByRole('button',{name:'重做',exact:true}).click();
  await expect(page.locator('.coordinate-info')).toContainText('1 笔画');
  await page.getByRole('button',{name:/长臂投石车/}).click();
  await page.getByRole('button',{name:/几何试运行/}).click();
  await expect(page.getByRole('button',{name:'暂停',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'手绘原型'})).toBeVisible();
  await page.getByRole('button',{name:'暂停',exact:true}).click();
  await expect(page.getByRole('button',{name:'继续',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'机关代码',exact:false}).click();
  await expect(page.locator('pre code')).toContainText('Constraint.create');
  await page.getByRole('button',{name:'物理试验',exact:true}).click();
  await page.getByRole('button',{name:'继续修改',exact:true}).click();
  await page.getByLabel('选择试验场').selectOption('citadel');
  await expect(page.locator('.target-caption')).toContainText('王国壁垒');
  await page.getByLabel('机关行动描述').fill('我的测试机关向右走。');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ink-siege-draft')||'{}').instruction)).toBe('我的测试机关向右走。');
  await page.reload();
  await expect(page.getByLabel('机关行动描述')).toHaveValue('我的测试机关向右走。');
  expect(errors).toEqual([]);
  await page.screenshot({path:'test-results/desktop.png',fullPage:true});
});

test('model settings explain the real input mode and show local model',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:/赋予生命/}).click();
  const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/gemma-4-E4B-it-web\.litertlm|选择你的 \.litertlm 模型|未选择模型/);
  await expect(dialog).toContainText('尚未接入图片视觉编码器');
  await expect(dialog.getByRole('button',{name:'加载模型并生成机关'})).toBeVisible();
  await page.getByLabel('关闭模型设置').click();
  await page.getByRole('button',{name:/玩法手册/}).click();
  await expect(page.getByRole('dialog')).toContainText('城砖的真实位移');
});

test('phone layout fits and examples remain usable',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/');
  await expect(page.getByRole('button',{name:/赋予生命/})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button',{name:/重锤攻城车/}).click();
  await page.getByRole('button',{name:/几何试运行/}).click();
  await expect(page.getByRole('heading',{name:'手绘原型'})).toBeVisible();
  await page.screenshot({path:'test-results/phone.png',fullPage:true});
});

test('castle stays intact without an attack and physical projectiles cause real damage',async({page})=>{
  await page.goto('/');
  const base={name:'物理测试台',description:'固定测试架',bodies:[{id:'base',shape:'rectangle',x:300,y:510,width:180,height:40,material:'metal'}],joints:[{bodyA:'base',bodyB:null,x:300,y:510}],motors:[],weapons:[]};
  const upload=async(spec:unknown)=>page.locator('input[accept=".json,application/json"]').setInputFiles({name:'machine.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(spec))});
  await upload(base);
  await expect.poll(()=>page.locator('.coordinate-info').innerText()).toMatch(/[2-9]\.\d s/);
  await expect(page.locator('.damage-label b')).toHaveText('0%');
  await upload({...base,weapons:[{bodyId:'base',offsetX:0,offsetY:-40,speed:20,angle:-.35,interval:1}]});
  await expect.poll(async()=>Number((await page.locator('.damage-label b').innerText()).replace('%','')),{timeout:10000}).toBeGreaterThan(0);
  await expect(page.locator('.report-hits')).not.toContainText('0 次有效碰撞');
  await page.screenshot({path:'test-results/castle-damage.png',fullPage:true});
});
