# 沉浸式场景素材与页面接入

两张第一人称场景图已接入现有游戏的模型入口页和已加载页面，现有游戏行为未改动。运行素材位于 [`src/assets/scenes/`](../../../src/assets/scenes/)，由 Vite 打包；当前目录保留生成原图与提示词。

生成方式：内置 `image_gen` 工具，两张图片分别生成；无参考图片。下方保留完整提示词。

## 素材与页面布置

| 游戏 | 场景素材 | 已接入的布局 |
| --- | --- | --- |
| 谁是卧底 | [雨夜桌游包间](undercover-room-v1.png) | 桌面四位 AI 在上方、玩家在下方；原有座位卡、秘密词、发言栏、投票与复盘控件叠加在场景上。窄屏改为两列座位。 |
| 伪人公寓安检员 | [老公寓警卫室](doppelganger-booth-v1.png) | 左侧半透明档案、中央透明观察窗及对讲、右侧策略与门禁按钮；窄屏顺序为观察窗/对讲、档案、控制区。 |

背景和半透明面板已经生效。进一步将秘密词做成桌面实物卡片、复盘做成笔记本、档案及红绿按钮做成图片对应位置的点击热区，仍属于后续方向。

## 当前布局边界

- 图片负责空间、材质与光照；文字、角色、身份、状态和按钮用实际 DOM 渲染，保持清晰、可操作且可访问。不要把变化中的内容烘焙进背景。
- 两图均没有人物，目前角色仍使用原有 emoji 与实际游戏状态；出局、发言和投票状态仍由游戏数据驱动。
- 桌面背景使用 `cover` 填满容器，可随视口裁切；控件独立布局，没有依赖图片坐标的点击热区。窄屏将图片保留在上部，其余操作纵向展开，重要文字不随背景缩小。
- 环境雨声、轻微灯光变化等可在后续增加，并提供声音和减少动态效果选项；本轮没有实现音效或动画。

## 验证

已逐张查看生成结果：第一人称视角成立，卧底场景有四张空椅和足够桌面空间；警卫室有空访客窗口、档案簿、对讲机及红绿按钮。没有人物、身份提示或文字界面。两张图片均为 1672 × 941 PNG。

接入后 `pnpm build` 通过、38 项现有单元测试通过。桌面和手机的两款游戏入口/已加载布局共 8 种组合均能解码图片，无横向溢出；已查看截图并验证配置弹窗、隔离/下一位、思维链开关、复盘与游戏切换。已加载布局使用仅浏览器测试会话的就绪状态，未执行真实模型推理。生产预览另已验证 Vite 哈希图片及面板样式。测试脚本和截图分别位于 `.local/` 与 `test-results/`，均由 Git 忽略。

## 完整生成提示词

### undercover-room-v1

```text
Use case: stylized-concept
Asset type: production environment concept and full-screen background for an existing Chinese social deduction browser game, 谁是卧底.
Primary request: Make the player feel physically seated at a table inside a real room, with a cinematic, convincing first-person environmental scene. Generate one single landscape image, approximately 16:9.
Scene/backdrop: A small intimate tabletop game room at night, rain on the tall window behind the table, indistinct city lights outside. An oval dark walnut table seen from the fifth player's seated eye position. Exactly four empty, believable upholstered chairs arranged across the far and side edges of the table, with space for the fifth person at the camera. A broad hanging practical lamp lights the table. Subdued lived-in interior with warm plaster, dark wood, subtle shelves, acoustic curtains.
Composition/framing: First-person seated view, realistic 35 mm perspective, camera level and centered, strong depth and convincing room proportions. Table occupies roughly the lower half of the frame. Preserve a clean readable center tabletop for live game overlays, and generous lower foreground tabletop where the player's secret-word card and speaking controls could be placed later. Four empty seating locations clearly readable. A single face-down unmarked card and drinking glass may sit off to an edge; the center stays uncluttered.
Style/medium: High-end cinematic game environment, painterly photorealism with tactile natural materials, grounded and atmospheric, sophisticated mystery rather than fantasy. Detailed room texture with a calm restrained composition.
Lighting/mood: Warm amber pool of light across the wood table, cool blue rainy window light behind, deep brown shadows with visible texture and detail, quiet social tension and inviting late-night atmosphere. Strong visual hierarchy; dark but clearly readable.
Constraints: Environment only. No people, faces, silhouettes, hands, letters, numbers, signs, interface, logos or watermark. No supernatural features. Do not draw fake user interface. Usable full-bleed game environment with space for code-rendered characters and controls. One continuous scene, no montage or split panels.
```

### doppelganger-booth-v1

```text
Use case: stylized-concept
Asset type: production environment concept and full-screen background for an existing Chinese apartment impostor inspection browser game, 伪人公寓安检员.
Primary request: Make the player feel physically seated inside the night security booth of an old residential apartment, looking out through an inspection window. Generate one single landscape image, approximately 16:9.
Scene/backdrop: A convincing old apartment entrance security booth late at night, first-person from the seated guard's side of a broad worn work counter. Straight ahead a large reinforced glass service window with subtle scratches looks into an empty dim apartment entry corridor. Corridor walls have worn pale green paint, tiled floor, cool fluorescent practical lights, deep perspective and a closed entrance door further back. The architecture is recognizable and grounded in ordinary residential life.
Composition/framing: The big central glass window occupies the middle upper half of the picture, leaving a clear empty central visitor standing location for a separately rendered visitor character. A substantial work counter stretches across the lower third. At the lower left an open cream paper resident registry binder with completely blank unmarked pages, illuminated by a warm task lamp. At the lower right a physical intercom microphone and a small heavy metal access-control box with one green button and one red button, both unlabelled. Natural arrangements supporting future interactive overlays. Clear separation of near desk, window frame and far corridor; camera at seated human eye level, believable proportions and one consistent perspective. Keep the central desk unobstructed for dialogue.
Style/medium: High-end cinematic narrative game environment, painterly photorealism, meticulous tactile materials: worn green painted metal, chipped paint, scuffed desk, brass screws, textured blank paper, slightly reflective security glass.
Lighting/mood: Restrained desaturated sage and charcoal palette, cold green fluorescent hallway contrasting with a warm amber desk lamp, tense lonely night shift, subtle atmospheric unease. Dark but readable, midtones and material details clearly visible, no crushed blacks.
Constraints: No people, faces, monsters, silhouettes, hands, gore or jump scares. No letters, numbers, labels, logos, watermark, fake UI or screen overlays. Completely blank paper. The game logic must determine who is human later; environment should reveal no identity. One continuous first-person environment, no collage or split panels.
```

