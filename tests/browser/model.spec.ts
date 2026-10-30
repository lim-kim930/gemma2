import { expect,test } from '@playwright/test';
import { mkdir,writeFile } from 'node:fs/promises';

// Trace recording would capture the multi-gigabyte model response.
test.use({trace:'off'});

test('real Gemma E4B loads and generates a runnable machine on WebGPU',async({page})=>{
  test.skip(process.env.RUN_MODEL_TEST!=='1','Opt in with RUN_MODEL_TEST=1: needs the 3 GB model and a capable GPU.');
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('Browser error:',e.message);});
  page.on('console',message=>{if(message.type()==='error')console.log('Runtime:',message.text().slice(0,600));});
  await page.goto('/');
  await page.getByRole('button',{name:/赋予生命/}).click();
  const dialog=page.getByRole('dialog');
  console.log('GPU:',await dialog.locator('.model-facts').innerText());
  const started=Date.now();
  await dialog.getByRole('button',{name:'加载模型并生成机关'}).click();
  const timer=setInterval(()=>{void page.locator('.load-progress,.generation-log,.inline-error').allTextContents().then(text=>console.log('Model progress:',text.join(' ').slice(-500))).catch(()=>{});},10000);
  try {
    await expect.poll(async()=>{
      const error=await page.locator('.inline-error').allTextContents().then(items=>items[0]);
      if(error)throw new Error(error);
      return page.locator('.machine-report h3').allTextContents().then(items=>items[0]??'');
    },{timeout:210000,intervals:[1000,3000,5000]}).not.toBe('');
    await expect(page.locator('.report-head')).toContainText('GEMMA 生成');
    console.log('Real model timing:',JSON.stringify({loadAndGenerateSeconds:(Date.now()-started)/1000,generation:await page.locator('.report-head small').innerText()}));
    await expect.poll(async()=>Number((await page.getByLabel('主体水平位移').innerText()).replace(/[^\d.-]/g,'')),{timeout:10000}).toBeGreaterThan(200);
    await page.getByRole('button',{name:'暂停',exact:true}).click();
    await page.getByRole('button',{name:'机关代码',exact:false}).click();
    const code=await page.locator('pre code').innerText();
    expect(code).toContain('Constraint.create');expect(code).toContain('legacyEmitter');expect(code).toContain('schemaVersion');
    await mkdir('.local',{recursive:true});
    await writeFile('.local/real-gemma-machine.mjs',code);
    await page.screenshot({path:'.local/gemma-generated.png',fullPage:true});
    await page.getByRole('button',{name:'物理试验',exact:true}).click();
    await page.getByRole('button',{name:'Gemma 4 E4B 模型就绪'}).click();
    await page.getByRole('button',{name:'卸载模型并释放显存'}).click();
    expect(errors).toEqual([]);
  } finally { clearInterval(timer); }
});
