import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'./tests/browser',
  timeout:30000,
  workers:1,
  reporter:'list',
  use:{
    baseURL:process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:5173',
    browserName:'chromium',channel:'chrome',headless:true,
    viewport:{width:1440,height:1100},
    launchOptions:{args:['--enable-unsafe-webgpu','--disable-gpu-sandbox']},
    screenshot:'only-on-failure',
    trace:'retain-on-failure',
  },
});
