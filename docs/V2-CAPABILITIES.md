# M0 本地能力与基线记录

验证日期：2026-10-29。此报告区分真实运行结果与静态接口检查。

| 项目 | 本次结果 |
| --- | --- |
| 包管理器 / SDK | 保留 pnpm 和现有锁文件；`@litert-lm/core@0.18.0`，未升级 |
| 模型 | `D:\Downloads\LiteRT\gemma-4-E4B-it-web.litertlm`，2,969,059,328 字节 |
| 后端 | `Backend.GPU_ARTISAN`，经典 Worker / 本地配套 WASM |
| 浏览器 / 设备 | Chrome 156，WebGPU 报告 `amd rdna-3` |
| 修改前文本路径 | 真实模型加载、生成、代码显示和卸载通过，整项测试约 26 秒 |
| M1 接入后文本路径 | 真实生成并编译到 V2 场景通过；加载到生成完成约 24.245 秒，其中生成 11.8 秒；含页面检查和卸载的用例 25.8 秒 |
| 图像输入 | **尚未运行图像推理验证，未启用** |
| 静态视觉接口审计 | 本地 `node_modules/@litert-lm/core/dist/engine_settings.d.ts` 的 `EngineSettings` 只有模型、后端、主执行器与 benchmark 配置，没有 `visionBackend` |
| 候选视觉 SDK / 模型 | **未升级、未下载、未验证**。不能据此宣称其他版本或 WebGPU 永远不支持视觉 |

以上时间仅为本机该次运行结果，未单独测量首 token、图像预处理或 V2 程序生成速度。

M0 的现有文本基线和当前组合能力审计已完成；候选视觉组合验证仍未完成。M1 的部件结构和手动释放无需图像输入，也不等待该验证。未来应按 [V2 设计 §7.2](V2-DESIGN.md#72-视觉能力要重新验证) 记录具体候选发布版本、WASM、模型文件、图像对照结果及性能。

## 回归方法

```powershell
pnpm test
pnpm build
# 另一终端启动 pnpm dev
pnpm test:browser
$env:RUN_MODEL_TEST='1'
pnpm test:browser --grep 'real Gemma'
```

真实模型用例保持 `trace: 'off'`，避免记录整个模型响应。Playwright 命令应逐个运行，共享 `test-results/` 目录不能并发清理。模型路径在仓库外，受限沙箱服务器可能无法读取；应区分文件访问权限与模型运行错误。

M1 增加 3 种画法的外观、复合刚体、释放及恢复真实碰撞、V1 迁移、协议拒绝、代码实际执行、浏览器圈选与草稿恢复、移动布局和 JSON 往返验证。详见 `tests/v2.test.ts` 与 `tests/browser/v2.spec.ts`。
