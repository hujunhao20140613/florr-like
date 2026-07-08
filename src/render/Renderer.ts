import { FLOATER_TTL, type World } from "../core/World";
import { biomeAt, type BiomeDef } from "../data/biomes";
import { getBackground, getTileTexture } from "./backgrounds";
import { getSprite } from "./sprites";
import type { Camera } from "../core/Camera";
import type { Flower } from "../entities/Flower";
import type { Mob } from "../entities/Mob";
import type { Loot } from "../entities/Loot";
import type { Missile } from "../entities/Missile";
import type { Player } from "../game/Player";
import { PetalState } from "../entities/Petal";
import { RARITY_COLOR, RARITY_NAME } from "../data/rarity";
import { PORTALS, PORTAL_RADIUS, PORTAL_SPIN, type PortalDef } from "../data/portals";
import portalUrl from "../assets/portal.png";
import { drawHud } from "./hud";
import { drawBug } from "./bugs";

/** Color shown beyond the outermost biome (the void outside the world). */
const VOID = "#13241f";

export class Renderer {
  constructor(
    private ctx: CanvasRenderingContext2D,
    private canvas: HTMLCanvasElement,
  ) {}

  /** `active` is false on the title screen: draw only the ground background —
   *  no mobs, flowers, loot, petals, or HUD. */
  render(world: World, camera: Camera, player: Player, active = true): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    camera.applyTransform(ctx, w, h);

    // Only the player's current biome is rendered — its ground, portals, and
    // entities. Everything in the other zones stays hidden.
    const biome = biomeAt(player.flower.x, player.flower.y);
    // florr.io hides the ground grid on the title screen.
    drawGround(ctx, camera, biome, w, h, active);
    if (active) {
      drawPortals(ctx, world, biome);
      for (const l of world.loot) {
        if (biomeAt(l.x, l.y) !== biome) continue;
        drawLoot(ctx, l);
      }
      for (const m of world.mobs) {
        if (biomeAt(m.x, m.y) !== biome) continue;
        drawMob(ctx, m);
      }
      for (const mi of world.projectiles) {
        if (biomeAt(mi.x, mi.y) !== biome) continue;
        drawMissile(ctx, mi);
      }
      for (const f of world.flowers) {
        if (f.hidden || biomeAt(f.x, f.y) !== biome) continue;
        // Invulnerability has no in-world tell; the yellow HP bar is the only cue.
        drawFlower(ctx, f);
      }
      if (world.floaters.length) drawFloaters(ctx, world);
    }

    ctx.restore();

    if (active) drawHud(ctx, world, player, w, h);
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  biome: BiomeDef,
  viewW: number,
  viewH: number,
  withGrid = true,
): void {
  const zoneW = biome.x1 - biome.x0;
  const zoneH = biome.y1 - biome.y0;

  // Only the player's current biome is drawn — the others are cut away and
  // left as void, so each zone reads as its own separate map. A biome with a
  // background image draws it stretched to fill the zone (flat color is the
  // fallback shown while the image is still loading).
  ctx.fillStyle = biome.ground;
  ctx.fillRect(biome.x0, biome.y0, zoneW, zoneH);
  if (biome.bgTile) {
    // Seamless mirror-tile texture, anchored in world space so it doesn't swim
    // as the camera moves (rather than stretching one copy).
    const tile = getTileTexture(biome.id);
    if (tile) {
      const pat = ctx.createPattern(tile, "repeat");
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(biome.x0, biome.y0, zoneW, zoneH);
      }
    }
  } else {
    const bg = getBackground(biome.id);
    if (bg) ctx.drawImage(bg, biome.x0, biome.y0, zoneW, zoneH);
  }

  // Subtle grid, florr/diep style — clipped to this biome's rectangle.
  if (withGrid) {
    const grid = 64;
    const left = camera.x - viewW / 2 / camera.zoom;
    const right = camera.x + viewW / 2 / camera.zoom;
    const top = camera.y - viewH / 2 / camera.zoom;
    const bottom = camera.y + viewH / 2 / camera.zoom;

    ctx.save();
    ctx.beginPath();
    ctx.rect(biome.x0, biome.y0, zoneW, zoneH);
    ctx.clip();
    ctx.lineWidth = 1;
    ctx.strokeStyle = biome.grid;
    ctx.beginPath();
    for (let x = Math.floor(left / grid) * grid; x < right; x += grid) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let y = Math.floor(top / grid) * grid; y < bottom; y += grid) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Border around this biome only.
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.strokeRect(biome.x0, biome.y0, zoneW, zoneH);
}

/** The florr portal sprite (white swirl + particles, background keyed out). */
const portalImg = new Image();
portalImg.src = portalUrl;
/** Sprite scale: the swirl's solid core spans ~69% of the source half-width;
 *  map it onto the activation circle so the visual matches the hitbox. */
const PORTAL_DRAW_HALF = PORTAL_RADIUS * 1.45;
/** Size pulse: 0.5s growing to 1.1×, then 0.5s shrinking back to 1×. */
function portalPulse(t: number): number {
  const phase = t % 1;
  return phase < 0.5 ? 1 + 0.2 * phase : 1.2 - 0.2 * phase;
}

/** Portals of the current biome: the ever-spinning swirl sprite. */
function drawPortals(ctx: CanvasRenderingContext2D, world: World, biome: BiomeDef): void {
  for (const p of PORTALS) {
    if (p.biome !== biome) continue;
    drawPortal(ctx, world, p);
  }
}

function drawPortal(ctx: CanvasRenderingContext2D, world: World, p: PortalDef): void {
  if (portalImg.complete && portalImg.naturalWidth > 0) {
    const half = PORTAL_DRAW_HALF * portalPulse(world.time);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(world.time * PORTAL_SPIN);
    ctx.drawImage(portalImg, -half, -half, half * 2, half * 2);
    ctx.restore();
  }
}

/** Rising damage numbers (spawned only while 显示伤害数值 is on). */
function drawFloaters(ctx: CanvasRenderingContext2D, world: World): void {
  ctx.save();
  ctx.font = "700 14px Ubuntu, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.fillStyle = "#fff";
  for (const f of world.floaters) {
    ctx.globalAlpha = 1 - f.age / FLOATER_TTL;
    ctx.strokeText(String(f.value), f.x, f.y);
    ctx.fillText(String(f.value), f.x, f.y);
  }
  ctx.restore();
}

function drawLoot(ctx: CanvasRenderingContext2D, l: Loot): void {
  const fade = l.ttl < 3 ? l.ttl / 3 : 1;
  ctx.globalAlpha = 0.45 + 0.55 * fade;
  // Rarity card with the petal icon on top (florr loot look).
  const s = l.radius + 4;
  drawRarityCard(ctx, l.x, l.y, s, l.item.rarity);
  drawPetalIcon(ctx, l.x, l.y, l.radius * 0.8, l.item.defId);
  ctx.globalAlpha = 1;
}

function drawMob(ctx: CanvasRenderingContext2D, m: Mob): void {
  ctx.save();
  ctx.translate(m.x, m.y);
  // Spinning mobs (starfish) use their accumulated spin angle; the rest face
  // their movement heading.
  drawBug(ctx, m.def.id, m.radius, m.hurtFlash > 0, m.def.spin ? m.spinAngle : m.heading);
  ctx.restore();

  // Tail-mounted projectile recharging on a ranged mob.
  if (m.def.missile) {
    const art = m.def.missile.art ?? "bullet";
    const a = m.heading + Math.PI; // tail direction
    if (art === "hornet") {
      // The hornet's missile rides its stinger: a fixed, tail-sized sprite that
      // fully overlaps the tail — no grow-in, always shown while reloading.
      const size = m.radius * 0.3;
      const off = m.radius * 0.95;
      drawProjectile(ctx, art, m.x + Math.cos(a) * off, m.y + Math.sin(a) * off, a, size, false);
    } else {
      // Other ranged mobs (scorpion): the projectile grows back as it recharges.
      const progress = Math.min(1, 1 - m.fireTimer / m.def.missile.interval);
      if (progress > 0.05) {
        const size = Math.max(8, m.radius * 0.4) * (0.5 + 0.5 * progress);
        const off = m.radius * 0.9;
        ctx.globalAlpha = 0.92;
        drawProjectile(ctx, art, m.x + Math.cos(a) * off, m.y + Math.sin(a) * off, a, size, false);
        ctx.globalAlpha = 1;
      }
    }
  }

  drawMobLabel(ctx, m);
}

/**
 * florr.io mob label stacked below the body: name (white, left-aligned to the
 * bar), the health bar (always shown), and the rarity name (right-aligned,
 * tinted by rarity). No rarity ring — rarity reads from the colored text.
 */
function drawMobLabel(ctx: CanvasRenderingContext2D, m: Mob): void {
  const barW = Math.max(44, m.radius * 1.8);
  const left = m.x - barW / 2;
  const right = m.x + barW / 2;
  const top = m.y + m.radius + 4;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";

  ctx.font = "700 13px Ubuntu, sans-serif";
  const nameY = top + 12;
  ctx.fillStyle = "#fff";
  ctx.strokeText(m.def.name, left, nameY);
  ctx.fillText(m.def.name, left, nameY);

  const barY = nameY + 4;
  drawHealthBar(ctx, m.x, barY, barW, m.health / m.maxHealth);

  ctx.font = "700 11px Ubuntu, sans-serif";
  ctx.textAlign = "right";
  const rarityY = barY + 6 + 11;
  ctx.fillStyle = RARITY_COLOR[m.rarity];
  ctx.strokeText(RARITY_NAME[m.rarity], right, rarityY);
  ctx.fillText(RARITY_NAME[m.rarity], right, rarityY);
}

function drawMissile(ctx: CanvasRenderingContext2D, mi: Missile): void {
  drawProjectile(ctx, mi.art, mi.x, mi.y, mi.angle, mi.radius, mi.hurtFlash > 0);
}

/** Rotation aligning the hornet-missile sprite's nose with +x (heading 0). */
const MISSILE_SPRITE_FORWARD = Math.PI / 4;

/** Draw a projectile of the given art at a world position/angle/size. */
function drawProjectile(
  ctx: CanvasRenderingContext2D,
  art: "bullet" | "triangle" | "hornet",
  x: number,
  y: number,
  angle: number,
  r: number,
  flash: boolean,
): void {
  if (art === "hornet") {
    const sp = getSprite("hornet-missile");
    if (sp) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + MISSILE_SPRITE_FORWARD);
      const d = r * 3.2;
      const scale = d / Math.max(sp.width, sp.height);
      const w = sp.width * scale;
      const h = sp.height * scale;
      ctx.drawImage(sp, -w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }
    // fall through to bullet while the sprite loads
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (art === "triangle") drawStingerTriangle(ctx, r, flash);
  else drawMissileShape(ctx, r, flash);
  ctx.restore();
}

/** Scorpion stinger: a filled black triangle, nose toward +x. */
function drawStingerTriangle(ctx: CanvasRenderingContext2D, r: number, flash: boolean): void {
  ctx.beginPath();
  ctx.moveTo(r * 1.3, 0);
  ctx.lineTo(-r * 0.7, r * 0.85);
  ctx.lineTo(-r * 0.7, -r * 0.85);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#1a1a1a";
  ctx.fill();
  ctx.lineWidth = r * 0.18;
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.stroke();
}

/** A small dark bullet shape in a local frame, nose pointing toward +x. */
function drawMissileShape(ctx: CanvasRenderingContext2D, r: number, flash: boolean): void {
  ctx.beginPath();
  ctx.moveTo(r * 1.35, 0);
  ctx.lineTo(r * 0.2, r * 0.72);
  ctx.lineTo(-r, r * 0.5);
  ctx.lineTo(-r, -r * 0.5);
  ctx.lineTo(r * 0.2, -r * 0.72);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#2b2b2b";
  ctx.fill();
  ctx.lineWidth = r * 0.18;
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.stroke();
}

function drawFlower(ctx: CanvasRenderingContext2D, f: Flower): void {
  // Orbiting petals (soft circles, florr style — no rarity ring in-world).
  for (const p of f.petals) {
    if (p.state !== PetalState.Orbiting) continue;
    drawPetalIcon(ctx, p.x, p.y, p.radius, p.def.id);
  }

  // Dead flowers wear an XX face (florr.io death look), drawn in-world.
  if (f.dead) {
    drawDeadFace(ctx, f.x, f.y, f.radius);
    return;
  }

  // Portal swirl tilt: spin the body (petals above keep their world positions)
  // around its own center.
  const tilted = f.renderAngle !== 0;
  if (tilted) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.renderAngle);
    ctx.translate(-f.x, -f.y);
  }

  const r = f.radius;
  const flash = f.hurtFlash > 0;
  const corrupt = f.corrupted;

  const sprite = getSprite("flower");
  if (sprite) {
    // Sprite art (smiley flower). Corruption/flash are overlaid as tints so the
    // single yellow sprite still reads as red-when-corrupt / white-when-hit.
    const d = r * 2.2;
    const scale = d / Math.max(sprite.width, sprite.height);
    const sw = sprite.width * scale;
    const sh = sprite.height * scale;
    ctx.globalAlpha = f.isAI ? 0.85 : 1;
    ctx.drawImage(sprite, f.x - sw / 2, f.y - sh / 2, sw, sh);
    ctx.globalAlpha = 1;
    if (corrupt || flash) {
      ctx.globalAlpha = flash ? 0.5 : 0.45;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fillStyle = flash ? "#ffffff" : "#e23b3b";
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else {
    // Body.
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fillStyle = corrupt
      ? flash
        ? "#ff9d9d"
        : "#e23b3b"
      : flash
        ? "#fff3b0"
        : "#ffe45e";
    ctx.fill();
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = corrupt ? "#a82020" : "#d6bd2f";
    ctx.globalAlpha = f.isAI ? 0.85 : 1;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Face: two eyes + a small smile.
    const eyeDx = r * 0.34;
    const eyeDy = -r * 0.06;
    const eyeW = r * 0.13;
    const eyeH = r * 0.22;
    ctx.fillStyle = "#222";
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(f.x + sx * eyeDx, f.y + eyeDy, eyeW, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.strokeStyle = "#222";
    ctx.beginPath();
    ctx.arc(f.x, f.y + r * 0.22, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  if (tilted) ctx.restore();

  // Name + health for AI flowers.
  if (f.isAI) {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "600 13px Ubuntu, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.strokeText(f.name, f.x, f.y - r - 16);
    ctx.fillText(f.name, f.x, f.y - r - 16);
    if (f.health < f.maxHealth) {
      drawHealthBar(ctx, f.x, f.y - r - 10, r * 2, f.health / f.maxHealth);
    }
  }
}

/** A dead flower: yellow body with XX eyes and a frown (florr.io death face). */
function drawDeadFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe45e";
  ctx.fill();
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = "#d6bd2f";
  ctx.stroke();

  ctx.strokeStyle = "#333";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(2, r * 0.1);
  const ex = r * 0.34;
  const ey = -r * 0.05;
  const s = r * 0.16;
  for (const sx of [-1, 1]) {
    const cx = x + sx * ex;
    const cy = y + ey;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
  // Frown.
  ctx.beginPath();
  ctx.moveTo(x - r * 0.28, y + r * 0.45);
  ctx.quadraticCurveTo(x, y + r * 0.2, x + r * 0.28, y + r * 0.45);
  ctx.stroke();
  ctx.restore();
}

/** Rounded-square rarity card (used for loot and the hotbar). */
export function drawRarityCard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  half: number,
  rarity: number,
): void {
  const color = RARITY_COLOR[rarity as keyof typeof RARITY_COLOR] ?? "#999";
  roundRect(ctx, cx - half, cy - half, half * 2, half * 2, half * 0.32);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = half * 0.14;
  ctx.strokeStyle = shade(color, -0.25);
  ctx.stroke();
}

/** A simple petal icon (white circle for most; tinted by the petal color). */
export function drawPetalIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  defId: string,
): void {
  // Imported lazily to avoid a cycle; PETALS is a plain data map.
  const color = PETAL_COLORS[defId] ?? "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.strokeStyle = shade(color, -0.22);
  ctx.stroke();
}

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  frac: number,
): void {
  const w = Math.max(28, width);
  const h = 6;
  const x = cx - w / 2;
  roundRect(ctx, x, cy, w, h, h / 2);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fill();
  roundRect(ctx, x, cy, w * Math.max(0, frac), h, h / 2);
  ctx.fillStyle = "#7ed957";
  ctx.fill();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Lighten (t>0) / darken (t<0) a #rrggbb hex color. */
export function shade(hex: string, t: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const f = (c: number) => Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t);
  r = f(r);
  g = f(g);
  b = f(b);
  return `rgb(${r},${g},${b})`;
}

// Petal fill colors, mirrored from data/petals so render has no import cycle
// risk and can draw icons cheaply. Kept in sync with PETALS[*].color.
const PETAL_COLORS: Record<string, string> = {
  basic: "#ffffff",
  iris: "#a14fd6",
  corruption: "#4a0e5c",
  leaf: "#5fbf4f",
  glass: "#bfe3ec",
  clover: "#3fae5a",
  faster: "#d36cd1",
  web: "#dfe3e6",
  third_eye: "#7b5cff",
  stinger: "#2b2b2b",
  pollen: "#f4d35e",
  honey: "#e6a417",
  missile: "#5a5a5a",
  antennae: "#8a6d3b",
  orange: "#ff9f1c",
  privet: "#2f7d4f",
  beetle_egg: "#b08f5a",
  pincer: "#c0392b",
  cactus: "#4caf50",
  sand: "#e0c178",
  stick: "#8b5a2b",
  claw: "#d35400",
  sponge: "#f3d65b",
  coral: "#ff7f7f",
  jelly: "#c08ff0",
  lightning: "#ffe066",
  starfish: "#f0915a",
};
