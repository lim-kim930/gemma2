import { expect, test } from '@playwright/test';

test('Game 1 Craft & Spire UI: element selection, card synthesis and roguelike battle', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  // Switch to Game 1: 万物合成与尖塔
  await page.getByRole('tab', { name: /万物合成与尖塔/ }).click();
  await expect(page.getByRole('heading', { name: /万物锻造熔炉/ })).toBeVisible();

  // Click on "铁剑 + 画的饼" preset or select chips
  await page.getByRole('button', { name: '铁剑 + 画的饼' }).click();

  // Forge button
  const forgeBtn = page.getByRole('button', { name: /炼成神卡|锻造神卡/ });
  await expect(forgeBtn).toBeEnabled();
  await forgeBtn.click();

  // Verify synthesized card appears
  await expect(page.locator('.forged-result-card')).toBeVisible();
  await expect(page.locator('.forged-result-card h4')).toContainText('永远差0.01%的烈焰斩');
  await page.screenshot({ path: 'test-results/craft-forge.png', fullPage: true });

  // Add card to deck
  await page.getByRole('button', { name: /收入当前卡组/ }).click();

  // Jump to Spire Battle
  await page.getByRole('button', { name: /前往尖塔对战/ }).click();
  await expect(page.locator('.boss-battle-zone')).toBeVisible();
  await expect(page.locator('.boss-nameplate')).toContainText('被裁员的赛博牛马');

  // Play a playable card
  const playableCard = page.locator('.battle-card.playable').first();
  await expect(playableCard).toBeVisible();
  await playableCard.click();

  // End turn
  await page.getByRole('button', { name: /结束回合/ }).click();
  await expect(page.locator('.combat-log-stream')).toContainText('轮到敌方行动');

  await page.screenshot({ path: 'test-results/craft-spire.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('Game 2 Cyber Pawn UI: inspection, defect confrontation and bargain transaction', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  // Switch to Game 2: 赛博当铺砍价
  await page.getByRole('tab', { name: /赛博当铺砍价/ }).click();
  await expect(page.getByRole('heading', { name: /赛博当铺/ })).toBeVisible();
  await expect(page.locator('.customer-zone')).toContainText('赵大忽悠');
  await expect(page.locator('.item-counter-zone')).toContainText('秦始皇御用保温杯');

  // Inspect flaw hotspot on the thermos
  const flawBtn = page.locator('.flaw-hotspot').first();
  await flawBtn.click();

  // Confront defect button
  const confrontBtn = page.getByRole('button', { name: /当面质问此破绽/ }).first();
  await expect(confrontBtn).toBeVisible();
  await confrontBtn.click();

  // Verify panic response in dialogue
  await expect(page.locator('.dialogue-zone')).toContainText('质问瑕疵');
  await expect(page.locator('.emotion-indicator-badge')).toContainText('冷汗直流');

  // Quick 1-cut offer
  await page.getByRole('button', { name: /1 折/ }).click();
  await page.getByRole('button', { name: /正式提交报价/ }).click();

  // Verify deal status
  await expect(page.locator('.after-deal-bar')).toContainText('交易已达成');

  await page.screenshot({ path: 'test-results/cyber-pawn.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('Game 3 Doppelgänger Booth UI: requires local Gemma model gate or supports inspection when loaded', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  // Switch to Game 4: 伪人公寓安检
  await page.getByRole('tab', { name: /伪人公寓安检/ }).click();

  const gate = page.locator('.model-required-gate');
  if (await gate.isVisible()) {
    await expect(gate).toContainText('需要本地 Gemma 模型驱动');
    await expect(page.getByRole('button', { name: /立即加载本地 Gemma 模型|打开模型配置/ })).toBeVisible();
  } else {
    // Doppelgänger booth inspection
    await expect(page.locator('.registry-book-panel')).toContainText('陈晓明');
    await expect(page.locator('.security-glass-window')).toBeVisible();

    // Ask logic trap
    const trapBtn = page.locator('.trap-btn').first();
    await trapBtn.click();
    await expect(page.locator('.dialogue-monitor')).toContainText('保安 (你)');

    // Quarantine monster decision
    await page.getByRole('button', { name: /紧急隔离/ }).click();
    await expect(page.locator('.outcome-card')).toContainText('成功识破并捕获伪人');

    // Dismiss outcome banner by clicking next visitor
    await page.getByRole('button', { name: /接待下一位进楼人员/ }).click();
  }
  await page.screenshot({ path: 'test-results/doppelganger-booth.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('Game 4 Undercover Table UI: requires local Gemma model gate and refuses offline play', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  // Switch to Game 5: 单机谁是卧底
  await page.getByRole('tab', { name: /谁是卧底/ }).click();

  // Model-required gate should be displayed when model is not loaded
  const gate = page.locator('.model-required-gate');
  await expect(gate).toBeVisible();
  await expect(gate).toContainText('需要本地 Gemma 模型驱动');
  await expect(gate).toContainText('不使用任何预设台词或离线 Mock 数据');

  const loadBtn = gate.locator('.gate-load-btn');
  await expect(loadBtn).toBeVisible();
  await expect(loadBtn).toContainText(/立即加载本地 Gemma 模型|打开模型配置/);

  await page.screenshot({ path: 'test-results/undercover-table.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('Topbar brand header dynamically reflects active game and supports menu switching', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  // Initial state: Game 1 (Siege)
  const brand = page.locator('button.brand');
  await expect(brand).toContainText('神笔机关师');
  await expect(brand).toContainText('INK / SIEGE');
  await expect(brand).toContainText('实验工坊 01');
  await expect(page).toHaveTitle(/神笔机关师/);

  // Click brand to open dropdown menu
  await brand.click();
  const dropdown = page.locator('.brand-dropdown-menu');
  await expect(dropdown).toBeVisible();
  await expect(dropdown).toContainText('01 神笔机关师');
  await expect(dropdown).toContainText('02 万物合成与尖塔');
  await expect(dropdown).toContainText('03 赛博当铺砍价');
  await expect(dropdown).toContainText('04 伪人公寓安检');
  await expect(dropdown).toContainText('05 单机谁是卧底');

  // Switch to Game 2 via dropdown item
  await dropdown.getByRole('menuitem', { name: /万物合成与尖塔/ }).click();
  await expect(dropdown).not.toBeVisible();
  await expect(brand).toContainText('万物合成与尖塔');
  await expect(brand).toContainText('CRAFT / SPIRE');
  await expect(brand).toContainText('实验工坊 02');
  await expect(page).toHaveTitle(/万物合成与尖塔/);
  await expect(page.getByRole('heading', { name: /万物锻造熔炉/ })).toBeVisible();

  // Switch to Game 3 via tab
  await page.getByRole('tab', { name: /赛博当铺砍价/ }).click();
  await expect(brand).toContainText('赛博当铺砍价');
  await expect(brand).toContainText('CYBER / PAWN');
  await expect(brand).toContainText('实验工坊 03');
  await expect(page).toHaveTitle(/赛博当铺砍价/);

  // Switch to Game 4 via tab
  await page.getByRole('tab', { name: /伪人公寓安检/ }).click();
  await expect(brand).toContainText('伪人公寓安检');
  await expect(brand).toContainText('DOPPELGÄNGER');
  await expect(brand).toContainText('实验工坊 04');
  await expect(page).toHaveTitle(/伪人公寓安检/);

  // Switch to Game 5 via tab
  await page.getByRole('tab', { name: /谁是卧底/ }).click();
  await expect(brand).toContainText('谁是卧底');
  await expect(brand).toContainText('AI UNDERCOVER');
  await expect(brand).toContainText('实验工坊 05');
  await expect(page).toHaveTitle(/谁是卧底/);

  // Check Handbook modal tabs
  await page.getByRole('button', { name: /玩法手册/ }).click();
  const helpModal = page.locator('.help-modal');
  await expect(helpModal).toBeVisible();
  await expect(helpModal).toContainText('暗中传递信号');

  // Switch tab inside help modal to Doppelganger
  await helpModal.getByRole('tab', { name: /伪人公寓安检/ }).click();
  await expect(helpModal).toContainText('识别伪人破绽');

  // Switch tab inside help modal to Siege
  await helpModal.getByRole('tab', { name: /神笔机关师/ }).click();
  await expect(helpModal).toContainText('城砖的真实位移');

  await page.screenshot({ path: 'test-results/dynamic-topbar.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('Model Inspector Drawer opens, shows empty state / telemetry details, and closes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');

  const inspectorBtn = page.locator('.inspector-pill');
  await expect(inspectorBtn).toBeVisible();
  await expect(inspectorBtn).toContainText('观测探针');

  // Open drawer
  await inspectorBtn.click();
  const drawer = page.locator('.inspector-drawer-panel');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('大模型观测探针');
  await expect(drawer).toContainText('LiteRT-LM 全局统一调用遥测');
  await expect(drawer).toContainText('暂无模型调用记录');

  await page.screenshot({ path: 'test-results/model-inspector-drawer.png', fullPage: true });

  // Close drawer via close button
  const closeBtn = drawer.locator('.drawer-close-btn');
  await closeBtn.click();
  await expect(drawer).not.toBeVisible();

  expect(errors).toEqual([]);
});

