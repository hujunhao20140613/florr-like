import "./ui/ui.css";

import { World } from "./core/World";
import { Camera } from "./core/Camera";
import { Input } from "./core/Input";
import { GameLoop } from "./core/GameLoop";
import { Renderer } from "./render/Renderer";
import { Flower } from "./entities/Flower";
import { Player } from "./game/Player";
import { GameActions } from "./game/actions";
import { UIManager } from "./ui/UIManager";
import { primaryHotbarSlots, hudState, minimapRect } from "./render/hud";
import { Screens, type GameState, type CollectedEntry } from "./ui/Screens";
import { SettingsPanel, SETTINGS_GEAR_SVG } from "./ui/settingsPanel";
import { makeSpawner } from "./systems/spawn";
import { makeAI } from "./systems/ai";
import { makeItem, itemKey, type PetalItem } from "./game/items";
import { awardTalentPoints, applyTalents } from "./game/talents";
import { PETALS } from "./data/petals";
import { Rarity } from "./data/rarity";
import { rand } from "./core/math";
import { GARDEN } from "./data/biomes";
import bagIconUrl from "./assets/toolbar-bag.png";
import craftIconUrl from "./assets/toolbar-craft.png";
import dexIconUrl from "./assets/toolbar-dex.png";
import talentIconUrl from "./assets/toolbar-talent.png";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const uiRoot = document.getElementById("ui-root")!;

function resize(): void {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);

// --- World + player ---
const world = new World();
world.spawner = makeSpawner(60);

const playerFlower = new Flower("游客", false);
// Start with 5 basic equipped, and an empty bag.
playerFlower.loadout = [
  makeItem("basic", Rarity.Common),
  makeItem("basic", Rarity.Common),
  makeItem("basic", Rarity.Common),
  makeItem("basic", Rarity.Common),
  makeItem("basic", Rarity.Common),
];
playerFlower.rebuildPetals();
// Talent points accrue on level-up (+1, +2 on ×5, +10 on ×10). Only the
// player earns them; AI flowers leave onLevelUp unset.
playerFlower.onLevelUp = (level) => awardTalentPoints(level);
applyTalents(playerFlower);
// Hidden until the player presses 开始 on the title screen.
playerFlower.hidden = true;
playerFlower.dead = true;
world.add(playerFlower);
world.player = playerFlower;

const player = new Player(playerFlower);
// Gift: an Ultra Corruption (equip it to go red and attack AI flowers).
player.addItem(makeItem("corruption", Rarity.Ultra));
// Starter gift (temporary): an Ultra Leaf for early sustain.
player.addItem(makeItem("leaf", Rarity.Ultra));

// --- AI flowers ("fake players", shown as Guest #NNNN like florr.io) ---
// Temporarily disabled per request; flip to true to bring rivals back.
const SPAWN_AI_FLOWERS = false;
const AI_LOADOUTS: [string, Rarity][][] = [
  [["basic", Rarity.Common], ["basic", Rarity.Common], ["clover", Rarity.Common]],
  [["stinger", Rarity.Common], ["basic", Rarity.Unusual], ["honey", Rarity.Common]],
  [["missile", Rarity.Common], ["basic", Rarity.Common], ["basic", Rarity.Common], ["antennae", Rarity.Common]],
  [["iris", Rarity.Common], ["web", Rarity.Unusual], ["faster", Rarity.Common]],
];

if (SPAWN_AI_FLOWERS) {
  for (let i = 0; i < 6; i++) {
    const f = new Flower(`Guest #${Math.floor(1000 + Math.random() * 8999)}`, true);
    f.ai = makeAI("aggressive");
    // Scatter rivals across the Garden so they share the player's starting zone.
    f.x = rand(GARDEN.x0 + 200, GARDEN.x1 - 200);
    f.y = rand(GARDEN.y0 + 200, GARDEN.y1 - 200);
    const lo = AI_LOADOUTS[i % AI_LOADOUTS.length];
    f.loadout = lo.map(([id, r]) => makeItem(id, r));
    while (f.loadout.length < f.slots) f.loadout.push(null);
    f.rebuildPetals();
    world.add(f);
  }
}

// --- Per-run collected petals (for the death screen panel) ---
const collected = new Map<string, CollectedEntry>();
function trackCollected(item: PetalItem): void {
  const k = itemKey(item);
  const e = collected.get(k);
  if (e) e.count++;
  else collected.set(k, { defId: item.defId, rarity: item.rarity, count: 1 });
}
function collectedEntries(): CollectedEntry[] {
  return [...collected.values()].sort((a, b) => b.rarity - a.rarity || a.defId.localeCompare(b.defId));
}

// --- Pickup wiring ---
world.events.onPickup = (item) => {
  player.addItem(item);
  trackCollected(item);
};

// --- State machine: title → playing → dead ---
let state: GameState = "title";

const screens = new Screens(uiRoot, {
  onStart: () => enterPlaying(),
  onContinue: () => enterTitle(),
  onClose: () => enterTitle(),
});

function enterPlaying(): void {
  state = "playing";
  collected.clear();
  playerFlower.hidden = false;
  playerFlower.dead = false;
  playerFlower.lastAttackerName = "";
  playerFlower.health = playerFlower.maxHealth;
  playerFlower.x = 0;
  playerFlower.y = 0;
  playerFlower.vx = 0;
  playerFlower.vy = 0;
  playerFlower.portalTimer = 0;
  // Spawn grace: 3s invulnerable (shown only as a yellow HP bar).
  playerFlower.invulnTimer = 3;
  camera.x = 0;
  camera.y = 0;
  toolbar.style.display = "flex";
  toolbarTop.style.display = "flex";
  cornerGame.style.display = "flex";
  screens.hide();
}

function enterTitle(): void {
  state = "title";
  playerFlower.hidden = true;
  playerFlower.dead = true;
  playerFlower.x = 0;
  playerFlower.y = 0;
  if (ui.isOpen()) ui.close();
  gameSettings.close();
  toolbar.style.display = "none";
  toolbarTop.style.display = "none";
  cornerGame.style.display = "none";
  screens.showTitle();
}

// --- Corruption auto-unequip + death screen on player death ---
world.events.onPlayerDeath = () => {
  for (let i = 0; i < playerFlower.loadout.length; i++) {
    const item = playerFlower.loadout[i];
    if (item && PETALS[item.defId].corrupt) {
      playerFlower.loadout[i] = null;
      player.addItem(item);
    }
  }
  playerFlower.rebuildPetals();

  state = "dead";
  // Keep the dead flower visible in the world (florr.io shows it with an XX
  // face); only the title screen hides it. Panels stay usable while dead so the
  // player can re-equip / craft / spend talents before continuing.
  screens.showDeath({
    killer: playerFlower.lastAttackerName || "Unknown",
    collected: collectedEntries(),
  });
};

// --- UI ---
const actions = new GameActions(player);
const ui = new UIManager(player, actions, uiRoot, world);

// On-screen toolbars (florr.io-style squares): 背包 / 合成 bottom-left,
// 图鉴 top-left.
const toolbar = document.createElement("div");
toolbar.id = "toolbar";
toolbar.style.display = "none";
toolbar.innerHTML = `
  <button class="tool-btn" id="tool-bag" title="背包 [Z]"><img class="tool-ico" src="${bagIconUrl}" alt=""><span class="tool-lbl">背包</span></button>
  <button class="tool-btn" id="tool-talent" title="天赋 [X]"><img class="tool-ico" src="${talentIconUrl}" alt=""><span class="tool-lbl">天赋</span></button>
  <button class="tool-btn" id="tool-craft" title="合成 [C]"><img class="tool-ico" src="${craftIconUrl}" alt=""><span class="tool-lbl">合成</span></button>`;
uiRoot.appendChild(toolbar);
toolbar.querySelector<HTMLButtonElement>("#tool-bag")!.onclick = () => ui.toggleBag();
toolbar.querySelector<HTMLButtonElement>("#tool-talent")!.onclick = () => ui.toggleTalents();
toolbar.querySelector<HTMLButtonElement>("#tool-craft")!.onclick = () => ui.toggleCraft();

const toolbarTop = document.createElement("div");
toolbarTop.id = "toolbar-top";
toolbarTop.style.display = "none";
toolbarTop.innerHTML = `
  <button class="tool-btn" id="tool-dex" title="图鉴"><img class="tool-ico" src="${dexIconUrl}" alt=""><span class="tool-lbl">图鉴</span></button>`;
uiRoot.appendChild(toolbarTop);
toolbarTop.querySelector<HTMLButtonElement>("#tool-dex")!.onclick = () => ui.toggleBestiary();

// In-game 设置 gear, top-left corner (same spot as the title screen's gear). The
// 图鉴 button is shifted right (via #toolbar-top CSS) to make room for it.
const gameSettings = new SettingsPanel(uiRoot);
const cornerGame = document.createElement("div");
cornerGame.id = "corner-game";
cornerGame.className = "corner-btns";
cornerGame.style.display = "none";
cornerGame.innerHTML = `<button class="corner-btn" id="corner-settings-game" title="设置" style="background:#aaaaaa;border-color:#8a8a8a">${SETTINGS_GEAR_SVG}</button>`;
uiRoot.appendChild(cornerGame);
cornerGame.querySelector<HTMLButtonElement>("#corner-settings-game")!.onclick = () => gameSettings.toggle();

// --- Input / camera / render ---
const input = new Input();
input.attach(canvas);
const camera = new Camera();
camera.x = playerFlower.x;
camera.y = playerFlower.y;
const renderer = new Renderer(ctx, canvas);

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  const typing = document.activeElement instanceof HTMLInputElement;
  // Panels (背包/天赋/合成) are usable both while playing and while dead.
  const canPanel = (state === "playing" || state === "dead") && !typing;
  let handled = true;
  if (k === "z" && canPanel) {
    ui.toggleBag();
  } else if (k === "x" && canPanel) {
    ui.toggleTalents();
  } else if (k === "c" && canPanel) {
    ui.toggleCraft();
  } else if (k === "m" && state === "playing" && !typing) {
    hudState.minimapPinned = !hudState.minimapPinned;
  } else if (k === "escape" && ui.isOpen()) {
    ui.close();
  } else if (k === "r" && state === "dead") {
    enterTitle();
  } else {
    handled = false;
  }
  // Stop the shortcut character from leaking into a focused search box.
  if (handled) e.preventDefault();
});

// Click a bottom-hotbar slot (while a panel is open) to unequip that petal.
canvas.addEventListener("pointerdown", (e) => {
  if ((state !== "playing" && state !== "dead") || !ui.isOpen()) return;
  const slots = primaryHotbarSlots(playerFlower.loadout.length, canvas.width, canvas.height);
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (Math.abs(e.clientX - s.cx) <= s.half && Math.abs(e.clientY - s.cy) <= s.half) {
      if (actions.unequip(i)) ui.refresh();
      e.preventDefault();
      break;
    }
  }
});

// Hover the minimap to expand it (doubles in diameter, top-right anchored).
canvas.addEventListener("pointermove", (e) => {
  if (state !== "playing") {
    hudState.minimapHover = false;
    return;
  }
  const { bx, by, box } = minimapRect(canvas.width);
  hudState.minimapHover =
    e.clientX >= bx && e.clientX <= bx + box && e.clientY >= by && e.clientY <= by + box;
});
canvas.addEventListener("pointerleave", () => {
  hudState.minimapHover = false;
});

// AI flowers come back a few seconds after dying, fresh in the Garden.
const AI_RESPAWN_DELAY = 5;
function reviveDeadAI(dt: number): void {
  for (const f of world.flowers) {
    if (!f.isAI) continue;
    if (!f.dead) {
      f.respawnTimer = AI_RESPAWN_DELAY; // armed while alive
      continue;
    }
    f.respawnTimer -= dt;
    if (f.respawnTimer > 0) continue;
    f.dead = false;
    f.health = f.maxHealth;
    f.x = rand(GARDEN.x0 + 200, GARDEN.x1 - 200);
    f.y = rand(GARDEN.y0 + 200, GARDEN.y1 - 200);
    f.vx = 0;
    f.vy = 0;
  }
}

// Start on the title screen.
enterTitle();

// --- Loop ---
const loop = new GameLoop(
  (dt) => {
    input.setViewport(canvas.width, canvas.height);
    if (state === "playing" && !playerFlower.dead) {
      playerFlower.intent = input.intent(playerFlower.x, playerFlower.y, camera);
      // Freeze movement while the inventory panel is open (still face/aim, but
      // don't drift around behind the UI).
      if (ui.isOpen()) playerFlower.intent.moveDir = { x: 0, y: 0 };
    } else {
      playerFlower.intent = { moveDir: { x: 0, y: 0 }, mode: playerFlower.intent.mode };
    }
    world.update(dt);
    reviveDeadAI(dt);
    camera.follow(playerFlower.x, playerFlower.y, dt);
  },
  () => {
    renderer.render(world, camera, player, state !== "title");
  },
);
loop.start();
