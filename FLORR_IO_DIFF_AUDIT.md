# florr.io 对照差异清单

生成时间：2026-07-05  
目标：把当前 `game` 项目和真实 `florr.io` 不一致的地方集中列出来，供确认哪些要改。

## 证据范围

- 已实测真实站点：用 Chrome 打开 `https://florr.io/`，游客模式连接成功，观察了首页、教程、一次训练场入场和 HUD。
- 已审计本地代码：`src/main.ts`、`src/data/*`、`src/systems/*`、`src/render/hud.ts`、`src/ui/*`。
- 已验证本地项目：`npm test` 通过 8 个测试文件、50 个测试；`npm run build` 成功。
- 未完成：当前沙盒无法启动 Vite dev server，`npm run dev -- --host 127.0.0.1` 报 `listen EPERM`，所以没有用本地浏览器实玩项目。
- 外部资料限制：命令行抓取 fandom/wiki 返回空；以下差异主要基于真实站点实测和本地代码，不把未核验网页资料当作确定事实。

## P0：核心玩法/数据明显不一致

- [ ] 掉落系统几乎不可用。
  - 真实 florr：教程明确要求攻击怪物、收集掉落；真实训练场能看到可拾取花瓣/物品和怪物。
  - 本地：`src/data/mobs.ts` 所有 `lootTable` 都是空数组，并且注释写着掉落表临时清空；击杀怪物不会按真实 florr 产出花瓣。
  - 证据：`src/data/mobs.ts:85-346`；`src/game/loot.ts` 只有掉落算法，没有实际表数据。
  - 建议：优先补各 mob 的真实掉落表，否则背包、合成和成长循环都不完整。

- [ ] 很多花瓣只是占位数值，不是 florr 真实属性。
  - 本地：只有 `basic`、`iris`、`corruption`、`leaf` 看起来有独立调参；`glass` 到 `starfish` 23 个花瓣共用 `PLACEHOLDER = { damage: 10, health: 10, reload: 2.5, radius: 8 }`。
  - 证据：`src/data/petals.ts:28-99`。
  - 建议：先按常见初期花瓣补齐真实数值和特殊能力，再扩展稀有花瓣。

- [ ] 起始资源不一致。
  - 真实 florr：游客训练场入场观察到 5 个 Basic，并有教程/训练场流程；没有看到开局赠送 Ultra 级 Corruption/Leaf。
  - 本地：开局装备 5 个 Common Basic，同时背包直接赠送 Ultra Corruption 和 Ultra Leaf。
  - 证据：`src/main.ts:40-60`。
  - 建议：如果目标是仿真，应移除调试赠品，改成真实新手流程；如保留调试入口，做成 debug flag。

- [ ] 稀有度上限和真实 florr 可能不完整。
  - 本地：只定义 `Common -> Ultra`，`MAX_RARITY = Ultra`，合成到 Ultra 停止。
  - 证据：`src/data/rarity.ts:1-21`、`src/game/crafting.ts:10-18`。
  - 建议：二次核对当前 florr 全部稀有度后再决定是否加入更高阶稀有度。

- [ ] 出怪稀有度逻辑与本地注释/配置不一致，也不像真实随机分布。
  - 本地 biome 配置有 `rarityCeil` 和 `rarityChance`，但 `rollMobRarity()` 直接返回 `rarityFloor`，所以同一 biome 的怪永远是最低稀有度。
  - 证据：`src/data/biomes.ts:31-36`、`src/systems/spawn.ts:39-45`。
  - 建议：如果要贴近 florr，应实现区域内按概率刷不同稀有度，而不是固定 floor。

## P1：流程/界面不一致

- [ ] 真实 florr 有登录/账号入口，本地没有真实账号系统。
  - 真实 florr 首页有“以游客身份游玩”、`Discord 登录`、`Apple 登录`，并提示登录账号会保存游戏进度；游客名在 10 级或关联账号后可修改。
  - 本地：只有本地单机标题页，玩家固定名“游客”，角落按钮只是装饰。
  - 证据：`src/ui/Screens.ts` 角落按钮注释说明 “Decorative for now”；`src/main.ts:40` 固定玩家名。
  - 建议：如果目标是单机仿制，可以不做账号；但 UI 上不要伪装成可用账号功能。

- [ ] 真实 florr 有强教程/训练场流程，本地直接进世界。
  - 真实 florr：首次游客流程显示多步教程：鼠标移动、怪物会自动追踪、不能随意攻击、按住左键扩张花瓣、点击开始进入实战。
  - 本地：标题页点开始后直接进入 Garden 世界，没有训练场阶段和教程状态机。
  - 证据：`src/main.ts:101-128` 只有 `title -> playing -> dead`；`src/ui/Screens.ts` 只有标题/死亡页。
  - 建议：新增 `tutorial/training` 状态，至少复刻首局训练场和跳过逻辑。

- [ ] 首页按钮和顶部工具栏布局不同。
  - 真实 florr 首页/训练前左上看到设置、账号、教程/更新、Discord、通知等按钮。
  - 本地标题页左上只有设置、账号、更新日志 3 个装饰按钮；游戏中工具按钮是“图鉴”顶左、“背包/合成”底左。
  - 证据：`src/ui/Screens.ts:30-55`、`src/main.ts:167-185`。
  - 建议：先明确要仿旧版还是当前线上版；按当前线上版补齐入口，或删掉不可用入口。

- [ ] 游戏内热栏结构不同。
  - 真实 florr 训练场底部显示 5 个 Basic 主槽，并额外有 Stinger/技能类槽位，能看到 `Q`、`E` 等键位提示；左侧有 `Z`、`X`、`C` 垂直按钮。
  - 本地：底部主热栏 = 装备槽，第二排 = 背包前几个堆叠；快捷键是 `Z` 背包、`C` 合成、`B` 图鉴，没有 `X` 或 `Q/E` 技能槽。
  - 证据：`src/render/hud.ts:38-80`、`src/main.ts:195-214`。
  - 建议：如果要贴近 florr，需要拆分装备槽、背包槽、技能槽/快捷槽的概念。

- [ ] 小地图语义不同。
  - 真实 florr 训练场右上小地图显示“训练场”局部地图。
  - 本地小地图只显示当前 biome，并把当前 biome 缩放填满；不显示完整世界、训练场或真实区域结构。
  - 证据：`src/render/hud.ts:148-220`，尤其 `Show only the player's current biome`。
  - 建议：按真实地图系统决定是做训练场小地图，还是做完整世界 minimap。

- [ ] 本地额外显示排行榜和生物群系标题，真实训练场首屏未看到。
  - 本地：每帧绘制 `排行榜` 和顶部 biome 名。
  - 证据：`src/render/hud.ts:23-25`、`src/render/hud.ts:222-256`。
  - 建议：确认真实主世界是否有排行榜；训练场/标题状态至少应隐藏。

## P1：世界结构/联网机制不一致

- [ ] 本地是纯单机，真实 florr 是服务器连接后进入。
  - 真实 florr：游客模式先显示“连接中”，成功后进入游戏/训练场。
  - 本地：无网络、无服务器、无同步；所有玩家和怪物本地生成。
  - 证据：`src/main.ts` 直接创建 `World`、`Player`、AI 花朵；无 websocket/network 模块。
  - 建议：如果目标只是单机复刻，此项可不改；如果目标是线上仿制，需要单独设计网络层。

- [ ] AI 花朵是假玩家，真实 florr 玩家/游客是在线实体。
  - 本地：启动时固定创建 6 个 `Guest #NNNN` AI，作为 PvP/排行榜假玩家。
  - 证据：`src/main.ts:62-81`、`src/main.ts:230-248`。
  - 建议：若保留单机，应在文档/UI 中明确是假玩家；若贴近线上，需要替换为网络玩家。

- [ ] 世界区域是 2x2 固定矩形，和真实训练场/线上世界入口不一致。
  - 本地：Garden、Ocean、Desert、Jungle 固定 2x2，每块 3000px。
  - 证据：`src/data/biomes.ts:3-13`、`src/data/biomes.ts:39-111`。
  - 建议：先实测当前线上完整地图，再决定是否保留 2x2 设计。

- [ ] 传送门/区域切换是本地自创机制，需要核对真实 florr。
  - 本地有 `portalSystem`、传送后无敌、portal minimap dot。
  - 证据：`src/core/World.ts` 系统顺序含 `portalSystem`；`src/render/hud.ts:193-204`。
  - 建议：实测当前 florr 传送/区域入口后再决定是否修改。

## P1：战斗规则不一致或未确认

- [ ] 本地 PvP 由 Corruption 花瓣开启，不是普通在线玩家互相机制。
  - 本地：只有装备 corruption 后 `anyCorrupted()` 才允许花朵互伤。
  - 证据：`src/core/World.ts:anyCorrupted()`、`src/systems/collision.ts` 的 rival flower 逻辑。
  - 建议：二次实测真实 florr PvP 规则；当前机制更像自创玩法。

- [ ] Corruption 在本地是非环绕 modifier，不进入花瓣环。
  - 本地：`Flower.rebuildPetals()` 遇到 `def.corrupt` 直接跳过。
  - 证据：`src/entities/Flower.ts` 的 `rebuildPetals()`。
  - 建议：核对真实 Corruption 行为；如果真实是可见/可碰撞花瓣，需要改。

- [ ] 怪物特殊行为大量简化。
  - 本地：多数怪只有 `passive/neutral/aggressive`、missile、spin、immovable 等少数行为；很多新怪注释说明仍是 placeholder。
  - 证据：`src/data/mobs.ts:69-83`、`src/data/mobs.ts:273-275`。
  - 建议：按 mob 分批补真实 AI 和技能，不要只调数值。

- [ ] 伤害/碰撞节奏可能与真实不一致。
  - 本地：花瓣打怪 0.01s cadence，身体接触 0.2s tick；petal 每次被 mob full body damage 咬回。
  - 证据：`src/systems/collision.ts` 中 `TICK`、`PETAL_HIT_INTERVAL`、`resolvePetalMob()`。
  - 建议：需要用录像/实测估算真实 cadence，再调。

## P2：内容覆盖不足

- [ ] 花瓣总量不足或能力不完整。
  - 本地现有 27 个 petal id：`basic, iris, corruption, leaf, glass, clover, faster, web, third_eye, stinger, pollen, honey, missile, antennae, orange, privet, beetle_egg, pincer, cactus, sand, stick, claw, sponge, coral, jelly, lightning, starfish`。
  - 其中大多数只有颜色和占位数值，没有真实主动/被动能力。
  - 证据：`src/data/petals.ts:31-102`。
  - 建议：先确认当前线上图鉴完整列表，再逐个补。

- [ ] 怪物总量和行为覆盖不足。
  - 本地现有 31 个 mob id，但很多是 placeholder；`termite_mound` 已定义但不在任何 biome spawn 表。
  - 证据：`src/data/mobs.ts:85-348`、`src/data/biomes.ts:102-105`。
  - 建议：做一张“线上怪物 -> 本地状态”的矩阵，逐个标注未做/占位/已调参。

- [ ] 成就/任务/商店/账号进度等外围系统缺失。
  - 真实 florr 首页已有账号保存进度提示；顶部有多种服务入口。
  - 本地：无账号、无持久化、无任务/成就；AGENTS.md 也注明“成就系统用户明确暂缓”。
  - 建议：这类先作为非核心 P2/P3，除非你想先做完整产品体验。

## P2：死亡/复活流程差异

- [ ] 真实死亡页还需要完整实测。
  - 本地：死亡后显示 `Collected this run`、`You were destroyed by`、继续/关闭，并自动卸下 corruption。
  - 证据：`src/main.ts:142-160`、`src/ui/Screens.ts:136-178`。
  - 待核对：真实 florr 当前死亡页是否同样展示本局收集、击杀者、继续按钮、死亡花朵留在世界。

- [ ] AI 花朵复活机制是本地自创。
  - 本地：AI 花朵死后 5 秒在 Garden 随机复活。
  - 证据：`src/main.ts:230-248`。
  - 建议：如果不做在线玩家，可保留；若贴近真实，需要换成服务器玩家/怪物刷新。

## P2：操作差异

- [ ] 本地支持 WASD/方向键移动，真实教程强调鼠标移动。
  - 真实 florr 教程文案：鼠标移动控制花朵，会自动跟随鼠标光标；按住左键扩张花瓣。
  - 本地：WASD/方向键优先，否则才向鼠标移动。
  - 证据：`src/core/Input.ts`、`src/render/hud.ts:27-35`。
  - 建议：如果要仿当前线上，默认应鼠标移动；键盘移动可做设置项。

- [ ] 本地快捷键和真实首局 UI 不一致。
  - 真实训练场观察到 `Z/X/C` 左侧按钮，底部还显示 `Q/E`。
  - 本地：`Z/C/B/R/Escape`，没有 `X/Q/E` 对应功能。
  - 证据：`src/main.ts:195-214`、`src/render/hud.ts:27-35`。
  - 建议：按真实按钮语义补齐或改键位。

## 建议确认顺序

1. 先确认是否追求“当前线上 florr.io”还是“单机中文仿制但玩法相似”。
2. 若追求当前线上：优先做 P0 的掉落表、花瓣真实数值、开局/教程/训练场、热栏结构。
3. 若追求单机仿制：保留单机/假玩家，但移除调试赠品、补掉落、修 placeholder 数据。
4. 每改一类数据都跑 `npm test` 和 `npm run build`；改 UI/Canvas 后还需要人工或浏览器截图 smoke check。

## 本次验证命令

```bash
npm test
npm run build
npm run dev -- --host 127.0.0.1
```

结果：

- `npm test`：通过，8 个测试文件、50 个测试。
- `npm run build`：通过。
- `npm run dev -- --host 127.0.0.1`：失败，`listen EPERM: operation not permitted 127.0.0.1:5173`，这是当前运行环境限制，不代表项目代码必然有问题。
