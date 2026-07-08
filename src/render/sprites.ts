import beeUrl from "../assets/bee.webp";
import hornetUrl from "../assets/hornet.webp";
import beetleUrl from "../assets/beetle.webp";
import spiderUrl from "../assets/spider.webp";
import scorpionUrl from "../assets/scorpion.webp";
import antUrl from "../assets/ant.webp";
import sandstormUrl from "../assets/sandstorm.webp";
import cactusMobUrl from "../assets/cactus-mob.webp";
import hornetMissileUrl from "../assets/hornet-missile.webp";
import ladybugUrl from "../assets/Ladybug.webp";
import flowerUrl from "../assets/flower.webp";
import crabUrl from "../assets/crab.webp";
import jellyfishUrl from "../assets/jellyfish.webp";
import spongeUrl from "../assets/sponge.webp";
import starfishUrl from "../assets/starfish.webp";
import shellUrl from "../assets/shell.webp";
import leechUrl from "../assets/leech.webp";
import soldierFireAntUrl from "../assets/soldier-fire-ant.webp";
import workerFireAntUrl from "../assets/worker-fire-ant.webp";
import babyFireAntUrl from "../assets/baby-fire-ant.webp";
import fireAntHoleUrl from "../assets/fire-ant-hole.webp";
import antHoleUrl from "../assets/ant-hole.webp";
import babyAntUrl from "../assets/baby-ant.webp";
import workerAntUrl from "../assets/worker-ant.webp";
import shinyLadybugUrl from "../assets/shiny-ladybug.webp";
import diverUrl from "../assets/diver.webp";
import waspUrl from "../assets/wasp.webp";
import babyTermiteUrl from "../assets/baby-termite.webp";
import workerTermiteUrl from "../assets/worker-termite.webp";
import soldierTermiteUrl from "../assets/soldier-termite.webp";
import termiteEggUrl from "../assets/termite-egg.webp";
import termiteOvermindUrl from "../assets/termite-overmind.webp";
import termiteMoundUrl from "../assets/termite-mound.webp";

/** User-supplied sprites with plain white backgrounds (flood-filled out).
 *  The flower keeps its own uncropped framing (it's the size reference). */
const WHITE_SOURCES: Record<string, string> = {
  flower: flowerUrl,
};

/** White-background sprites that ALSO get cropped to content, so their drawn
 *  size is comparable to the (already-cropped) card sprites. */
const WHITE_CROP_SOURCES: Record<string, string> = {
  bee: beeUrl,
  hornet: hornetUrl,
};

/** florr.io gallery "card" art: a colored frame + inner panel around a centered
 *  creature. Extracted by keying out the sampled background colors. */
const CARD_SOURCES: Record<string, string> = {
  beetle: beetleUrl,
  spider: spiderUrl,
  scorpion: scorpionUrl,
  ant: antUrl,
  sandstorm: sandstormUrl,
  cactus: cactusMobUrl,
  ladybug: ladybugUrl,
  "hornet-missile": hornetMissileUrl,
  // Ocean mobs (replace the flat-vector art with the real sprites).
  crab: crabUrl,
  jellyfish: jellyfishUrl,
  sponge: spongeUrl,
  starfish: starfishUrl,
  shell: shellUrl,
  leech: leechUrl,
  // New desert mobs.
  soldier_fire_ant: soldierFireAntUrl,
  worker_fire_ant: workerFireAntUrl,
  baby_fire_ant: babyFireAntUrl,
  fire_ant_hole: fireAntHoleUrl,
  shiny_ladybug: shinyLadybugUrl,
  // New garden mobs.
  ant_hole: antHoleUrl,
  baby_ant: babyAntUrl,
  worker_ant: workerAntUrl,
  // Jungle mobs.
  wasp: waspUrl,
  baby_termite: babyTermiteUrl,
  worker_termite: workerTermiteUrl,
  soldier_termite: soldierTermiteUrl,
  termite_egg: termiteEggUrl,
  termite_overmind: termiteOvermindUrl,
  termite_mound: termiteMoundUrl,
};

/**
 * Sources whose creature shares the card's gray palette (the diver: its body is
 * the same grays as the frame/panel), so color-keying would erase the body.
 * Instead we only peel the outer frame; the inner panel protects the body.
 */
const FRAME_SOURCES: Record<string, string> = {
  diver: diverUrl,
};

/** Processed sprite canvases, keyed by mob id. */
const SPRITES: Record<string, HTMLCanvasElement> = {};
/** Opaque-pixel count of each processed sprite (used to normalize drawn size so
 *  all creatures render at a comparable "amount of ink" regardless of how much
 *  transparent padding or how many thin appendages their art has). */
const SPRITE_AREA: Record<string, number> = {};

for (const [id, url] of Object.entries(WHITE_SOURCES)) {
  loadInto(id, url, makeTransparent);
}
for (const [id, url] of Object.entries(WHITE_CROP_SOURCES)) {
  loadInto(id, url, makeTransparentCropped);
}
for (const [id, url] of Object.entries(CARD_SOURCES)) {
  loadInto(id, url, extractCard);
}
for (const [id, url] of Object.entries(FRAME_SOURCES)) {
  loadInto(id, url, trimFrame);
}

function loadInto(
  id: string,
  url: string,
  process: (img: HTMLImageElement) => HTMLCanvasElement,
): void {
  const img = new Image();
  img.onload = () => {
    const cv = process(img);
    SPRITES[id] = cv;
    SPRITE_AREA[id] = opaqueArea(cv);
  };
  img.src = url;
}

/** Returns a processed sprite for `id`, or null if none / not yet ready. */
export function getSprite(id: string): HTMLCanvasElement | null {
  return SPRITES[id] ?? null;
}

/** Opaque-pixel area of a processed sprite, or 0 if unknown / not yet ready. */
export function getSpriteArea(id: string): number {
  return SPRITE_AREA[id] ?? 0;
}

/** White background removed AND cropped to content (bee/hornet). */
function makeTransparentCropped(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = makeTransparent(img);
  const w = canvas.width;
  const h = canvas.height;
  const data = canvas.getContext("2d")!.getImageData(0, 0, w, h).data;
  return cropToContent(canvas, data, w, h);
}

/** Count of non-transparent pixels (alpha > 16) in a canvas. */
function opaqueArea(cv: HTMLCanvasElement): number {
  const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 16) n++;
  return n;
}

/**
 * Draw the image to a canvas and flood-fill the connected near-white border
 * region to transparent — strips the white background while keeping any light
 * pixels inside the sprite intact.
 */
function makeTransparent(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);

  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const THRESHOLD = 232; // r,g,b all above this counts as background white

  const isWhite = (p: number): boolean => {
    const i = p * 4;
    return data[i] >= THRESHOLD && data[i + 1] >= THRESHOLD && data[i + 2] >= THRESHOLD;
  };

  floodFromEdges(w, h, (p) => isWhite(p), (p) => (data[p * 4 + 3] = 0));

  ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Peel only the outer frame of a card (and the black rounded-corner fill),
 * stopping at the inner panel — which keeps the creature even when its body is
 * the same gray as the panel (the diver). Background = near-black corners or
 * pixels close to the sampled frame color; the lighter panel is preserved, so
 * the flood from the edges never reaches the body sitting on it.
 */
function trimFrame(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;

  // Sample the frame just inside the top edge, away from the rounded corners.
  const fi = (Math.floor(h * 0.012) * w + (w >> 1)) * 4;
  const fr = data[fi];
  const fg = data[fi + 1];
  const fb = data[fi + 2];
  const TOL = 14; // tight: matches the frame gray but not the lighter panel

  const isBg = (p: number): boolean => {
    const i = p * 4;
    if (data[i + 3] < 10) return true; // already transparent
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r < 24 && g < 24 && b < 24) return true; // black rounded-corner fill
    return Math.abs(r - fr) < TOL && Math.abs(g - fg) < TOL && Math.abs(b - fb) < TOL;
  };

  floodFromEdges(w, h, isBg, (p) => (data[p * 4 + 3] = 0));
  ctx.putImageData(image, 0, 0);
  return cropToContent(canvas, data, w, h);
}

/** Squared color tolerance for treating a pixel as card background. */
const CARD_TOL2 = 46 * 46;

/**
 * Extract the creature from a florr "card": sample the frame + inner-panel
 * colors, flood-fill every edge-connected pixel matching them to transparent,
 * then crop to the remaining content's bounding box.
 */
function extractCard(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);

  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;

  // Sample the background palette from spots that are always background: the
  // four side midpoints (the frame) and the four corner insets (the inner
  // panel). We deliberately avoid side-midpoint insets — a large centered
  // creature (e.g. a wide missile) reaches them, which would poison the palette
  // with the creature's own color and erase it.
  const samples: Array<[number, number, number]> = [];
  const sample = (x: number, y: number): void => {
    const i = (y * w + x) * 4;
    if (data[i + 3] > 10) samples.push([data[i], data[i + 1], data[i + 2]]);
  };
  const e = 3;
  const inX = Math.round(w * 0.15);
  const inY = Math.round(h * 0.15);
  for (const [x, y] of [
    [w >> 1, e], [w >> 1, h - 1 - e], [e, h >> 1], [w - 1 - e, h >> 1], // frame
    [inX, inY], [w - 1 - inX, inY], [inX, h - 1 - inY], [w - 1 - inX, h - 1 - inY], // panel
  ]) {
    sample(x, y);
  }

  const isBg = (p: number): boolean => {
    const i = p * 4;
    if (data[i + 3] === 0) return true; // already transparent (rounded corners)
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    for (const [sr, sg, sb] of samples) {
      const dr = r - sr;
      const dg = g - sg;
      const db = b - sb;
      if (dr * dr + dg * dg + db * db <= CARD_TOL2) return true;
    }
    return false;
  };

  floodFromEdges(w, h, isBg, (p) => (data[p * 4 + 3] = 0));
  ctx.putImageData(image, 0, 0);

  return cropToContent(canvas, data, w, h);
}

/**
 * Flood fill inward from every edge pixel. `removable(p)` decides whether a
 * pixel is background (and should be cleared via `clear(p)` and recursed
 * through); the fill stops at the first non-removable pixel (the creature).
 */
function floodFromEdges(
  w: number,
  h: number,
  removable: (p: number) => boolean,
  clear: (p: number) => void,
): void {
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (!visited[p]) {
      visited[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }
  while (stack.length) {
    const p = stack.pop()!;
    if (!removable(p)) continue; // boundary; the fill stops at the creature edge
    clear(p);
    const x = p % w;
    const y = (p / w) | 0;
    seed(x + 1, y);
    seed(x - 1, y);
    seed(x, y + 1);
    seed(x, y - 1);
  }
}

/** Crop a canvas to the bounding box of its non-transparent pixels (+padding). */
function cropToContent(
  src: HTMLCanvasElement,
  data: Uint8ClampedArray,
  w: number,
  h: number,
): HTMLCanvasElement {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return src; // nothing found; leave as-is

  const pad = Math.round(Math.max(w, h) * 0.02);
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;

  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d")!.drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}
