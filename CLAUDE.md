# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概要

florr.io 的中文仿制版（项目名 `florr-like`）：2D 俯视角花朵生存游戏。玩家控制花朵，用环绕的花瓣攻击虫子怪物、拾取掉落、合成升级花瓣。纯 TypeScript + Canvas 2D，无游戏引擎、无运行时依赖（devDependencies 只有 vite/typescript/vitest）。UI 文案为中文，`src/data/locale.ts` 存中文名映射。

非 git 仓库。`素材/` 和 `1/` 是参考截图与原始素材目录，不参与构建；游戏用的图在 `src/assets/`。

## 常用命令

```bash
npm run dev        # Vite dev server → http://localhost:5173（仅 HTTP，浏览器自动跳 https 会报 SSL 错误）
npm run build      # tsc --noEmit + vite build
npm run typecheck  # 仅类型检查
npm test           # vitest run（全部测试）
npx vitest run src/game/loot.test.ts   # 跑单个测试文件
```

## 架构

每帧流程：`main.ts` 组装一切 → `GameLoop` 驱动 `World.update(dt)` → `Renderer.render()`。

- **`src/core/`** — 引擎层。`World` 持有四类实体数组（flowers / mobs / loot / projectiles）并按**固定顺序**跑 systems 管线（见 `World.update`：ai → movement → 重建 SpatialGrid → orbit → collision → projectile → petalReload → ability → spawn → difficulty → cleanup）。新增系统时插入位置很重要，例如 grid 必须在 orbit 之前重建。
- **`src/systems/`** — 无状态函数 `(world, dt) => void`，每个文件一个关注点。带配置的系统用工厂（`makeSpawner(cap)`、`makeAI(profile)`）。
- **`src/entities/`** — Flower（玩家和 AI 共用，`isAI`/`ai` 区分）、Mob、Petal、Loot、Missile。
- **`src/data/`** — 数据驱动的定义表：`petals.ts`（PetalDef，含 ability/corrupt 等标志）、`mobs.ts`（MobDef，含 AIProfile、掉落表、MissileDef 远程攻击）、`biomes.ts`（世界 = 2×2 区域格：Garden 左上 | Ocean 右上 / Desert 左下 | Jungle 右下，每区有出怪权重和稀有度范围）、`rarity.ts`（稀有度枚举 + 数值倍率）。加新花瓣/新怪基本只改 data + 渲染（`render/bugs.ts`、`render/sprites.ts`）。
- **`src/game/`** — 玩家侧逻辑：背包（`Player`）、装备/卸下（`actions.ts`）、合成（`crafting.ts`，同名同稀有度 ×N → 上一级）、掉落判定（`loot.ts`）。
- **`src/render/`** — Canvas 绘制。`Renderer` 总入口；HUD（血条、底部快捷栏）在 `hud.ts`，画布内快捷栏点击命中用 `primaryHotbarSlots()` 计算（`main.ts` 里 pointerdown 复用同一函数）。
- **`src/ui/`** — DOM 覆盖层（`#ui-root`）。`UIManager` 管背包/合成/图鉴面板（快捷键 Z/C/B），`Screens.ts` 管标题页/死亡页。

**游戏状态机**在 `main.ts`：`title → playing → dead`（R 键回标题）。玩家死亡回调里自动卸下 corruption 花瓣。世界事件通过 `world.events`（`onPlayerDeath` / `onPickup`）回传给 main。

**PvP 机制**：corruption 花瓣装备后 `flower.corrupted = true`，`world.anyCorrupted()` 开启花朵互伤；AI 花朵（Guest #NNNN）死后 5 秒在 Garden 复活，并随时间由 `difficultySystem` 升级花瓣。

## 当前状态（2026-07）

- 已完成：核心战斗/掉落/合成/图鉴、四生物群系与出怪、AI 花朵对抗、中文标题页与死亡结算页（击杀者名贯通所有伤害路径，经 `damageFlower(..., sourceName)`）。
- 已知与 florr.io 参考的差异：死亡时玩家花朵被隐藏、用 DOM 画 XX 脸；florr.io 是把死亡花朵留在世界里。
- 未做（用户明确暂缓）：成就系统。toast 规格已记录在项目记忆里，仅供以后参考。

## 测试

Vitest，测试文件与被测模块同目录（`*.test.ts`）。现有测试覆盖 loot、crafting、stats、mobs、biomes 的数据一致性，以及 `core/world.smoke.test.ts` 的世界冒烟测试。改动 data 表或掉落/合成逻辑后务必跑测试——多数测试是对定义表的一致性断言（如每个 mob 的掉落 petalId 必须存在）。
