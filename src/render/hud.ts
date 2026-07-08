import type { World } from "../core/World";
import { biomeAt } from "../data/biomes";
import { PORTALS } from "../data/portals";
import { biomeCn } from "../data/locale";
import type { Player } from "../game/Player";
import { xpToNext } from "../entities/Flower";
import { drawRarityCard, drawPetalIcon, roundRect } from "./Renderer";

/** Minimap expand state: pinned by the M key, or transient while hovered. When
 *  either is set the minimap doubles in diameter (top-right corner fixed). */
export const hudState = { minimapPinned: false, minimapHover: false };
const MINIMAP_BASE = 150;
const MINIMAP_PAD = 16;

function minimapExpanded(): boolean {
  return hudState.minimapPinned || hudState.minimapHover;
}

/** Screen-space rect of the minimap box (top-right anchored, grows down-left). */
export function minimapRect(viewW: number): { bx: number; by: number; box: number } {
  const box = minimapExpanded() ? MINIMAP_BASE * 2 : MINIMAP_BASE;
  return { bx: viewW - box - MINIMAP_PAD, by: MINIMAP_PAD, box };
}

/** Screen-space HUD: hotbar (2 rows), bars, minimap, biome banner. */
export function drawHud(
  ctx: CanvasRenderingContext2D,
  world: World,
  player: Player,
  viewW: number,
  viewH: number,
): void {
  const p = world.player;
  if (!p) return;

  drawHotbar(ctx, p, player, viewW, viewH);
  // The dead flower has no center HP/XP bar (florr.io hides it on death).
  if (!p.dead) drawBars(ctx, p, viewW, viewH);
  drawMinimap(ctx, world, viewW);
  drawBiomeBanner(ctx, p, viewW);
}

function drawHotbar(
  ctx: CanvasRenderingContext2D,
  flower: World["player"],
  player: Player,
  viewW: number,
  viewH: number,
): void {
  const slots = flower.loadout.length;
  const rects = primaryHotbarSlots(slots, viewW, viewH);
  const card = rects.length ? rects[0].half * 2 : 0;

  // Primary row: equipped petals.
  for (let i = 0; i < slots; i++) {
    const { cx, cy, half } = rects[i];
    const item = flower.loadout[i];
    if (!item) {
      emptyCard(ctx, cx, cy, half * 2);
      continue;
    }
    drawRarityCard(ctx, cx, cy, half, item.rarity);
    drawPetalIcon(ctx, cx, cy, half * 0.6, item.defId);
  }
  const primaryY = viewH - 132;

  // Secondary row: storage (top inventory stacks).
  const stacks = player.stacks().sort((a, b) => b.rarity - a.rarity);
  const sCard = card * 0.72;
  const sGap = sCard * 0.18;
  const sCount = Math.min(slots, stacks.length);
  if (sCount === 0) return;
  const sTotal = sCount * sCard + (sCount - 1) * sGap;
  const secondaryY = primaryY + card / 2 + sCard / 2 + 8;
  let sx = (viewW - sTotal) / 2 + sCard / 2;
  for (let i = 0; i < sCount; i++, sx += sCard + sGap) {
    const s = stacks[i];
    const half = sCard / 2;
    drawRarityCard(ctx, sx, secondaryY, half, s.rarity);
    drawPetalIcon(ctx, sx, secondaryY, half * 0.6, s.defId);
    if (s.count > 1) {
      outlinedText(ctx, `${s.count}`, sx + half - 2, secondaryY + half - 2, "bold 11px Ubuntu, sans-serif", "right");
    }
  }
}

export interface SlotRect {
  cx: number;
  cy: number;
  half: number;
}

/** Screen-space centers/sizes of the primary (equipped) hotbar cards. Shared by
 *  the renderer and by click hit-testing (unequip from the bottom bar). */
export function primaryHotbarSlots(slots: number, viewW: number, viewH: number): SlotRect[] {
  const card = Math.min(52, (viewW - 40) / slots - 8);
  const gap = card * 0.16;
  const totalW = slots * card + (slots - 1) * gap;
  const primaryY = viewH - 132;
  const half = card / 2;
  const out: SlotRect[] = [];
  let x = (viewW - totalW) / 2 + card / 2;
  for (let i = 0; i < slots; i++, x += card + gap) {
    out.push({ cx: x, cy: primaryY, half });
  }
  return out;
}

function emptyCard(ctx: CanvasRenderingContext2D, cx: number, cy: number, card: number): void {
  const half = card / 2;
  roundRect(ctx, cx - half, cy - half, card, card, card * 0.16);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  p: World["player"],
  viewW: number,
  viewH: number,
): void {
  const barW = 340;
  const barH = 20;
  const bx = (viewW - barW) / 2;
  const by = viewH - 52;

  roundRect(ctx, bx, by, barW, barH, barH / 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();
  roundRect(ctx, bx, by, barW * Math.max(0, p.health / p.maxHealth), barH, barH / 2);
  // Spawn/respawn grace: the bar turns yellow — the only cue for invulnerability.
  ctx.fillStyle = p.invulnTimer > 0 ? "#ffd23f" : "#7ed957";
  ctx.fill();
  outlinedText(
    ctx,
    `${Math.ceil(p.health)} / ${Math.round(p.maxHealth)}`,
    viewW / 2,
    by + barH - 5,
    "bold 12px Ubuntu, sans-serif",
    "center",
  );

  const xpY = by + barH + 5;
  const xpFrac = Math.min(1, p.xp / xpToNext(p.level));
  roundRect(ctx, bx, xpY, barW, 9, 4.5);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();
  roundRect(ctx, bx, xpY, barW * xpFrac, 9, 4.5);
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  outlinedText(ctx, `Lvl ${p.level}`, bx + 2, xpY - 4, "bold 12px Ubuntu, sans-serif", "left");
}

function drawMinimap(ctx: CanvasRenderingContext2D, world: World, viewW: number): void {
  const { bx, by, box } = minimapRect(viewW);
  const p = world.player;
  if (!p) return;

  roundRect(ctx, bx, by, box, box, 10);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.stroke();

  // Show only the player's current biome, scaled to fill the whole minimap.
  const biome = biomeAt(p.x, p.y);
  const zoneW = biome.x1 - biome.x0;
  const zoneH = biome.y1 - biome.y0;
  const scale = Math.min((box - 12) / zoneW, (box - 12) / zoneH);
  const drawW = zoneW * scale;
  const drawH = zoneH * scale;
  const ox = bx + (box - drawW) / 2;
  const oy = by + (box - drawH) / 2;
  const toMap = (wx: number, wy: number): [number, number] => [
    ox + (wx - biome.x0) * scale,
    oy + (wy - biome.y0) * scale,
  ];
  const inZone = (wx: number, wy: number): boolean =>
    wx >= biome.x0 && wx < biome.x1 && wy >= biome.y0 && wy < biome.y1;

  // Zone fill (clipped to the rounded minimap box).
  ctx.save();
  roundRect(ctx, bx, by, box, box, 10);
  ctx.clip();
  ctx.fillStyle = biome.ground;
  ctx.fillRect(ox, oy, drawW, drawH);

  // Portals of this zone as green dots.
  for (const portal of PORTALS) {
    if (portal.biome !== biome) continue;
    const [gx, gy] = toMap(portal.x, portal.y);
    ctx.beginPath();
    ctx.arc(gx, gy, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#35e75c";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.stroke();
  }
  // Flowers in this zone: player bright, AI dimmer.
  for (const f of world.flowers) {
    if (f.dead || !inZone(f.x, f.y)) continue;
    const [fx, fy] = toMap(f.x, f.y);
    ctx.beginPath();
    ctx.arc(fx, fy, f === world.player ? 4 : 3, 0, Math.PI * 2);
    ctx.fillStyle = f === world.player ? "#ffe45e" : f.corrupted ? "#e23b3b" : "#caa400";
    ctx.fill();
    if (f === world.player) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#000";
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Current biome name, centered near the top of the screen. */
function drawBiomeBanner(
  ctx: CanvasRenderingContext2D,
  p: World["player"],
  viewW: number,
): void {
  const biome = biomeAt(p.x, p.y);
  outlinedText(ctx, biomeCn(biome.id), viewW / 2, 34, "bold 22px Ubuntu, sans-serif", "center");
}

/** White text with a dark outline, the florr/diep HUD look. */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  align: CanvasTextAlign,
): void {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, x, y);
}
