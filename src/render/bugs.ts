import { getSprite, getSpriteArea } from "./sprites";

/** Per-sprite rotation so the art's "forward" aligns with +x (heading 0).
 *  Tweak if a sprite points the wrong way. */
const SPRITE_FORWARD: Record<string, number> = {
  bee: (Math.PI * 3) / 4,
  hornet: (Math.PI * 3) / 4,
  beetle: (Math.PI * 3) / 4,
  spider: (Math.PI * 3) / 4,
  scorpion: (Math.PI * 3) / 4,
  ant: (Math.PI * 3) / 4, // head + antennae at the sprite's upper-left
  ladybug: (Math.PI * 3) / 4, // black head cap at the sprite's upper-left
  crab: (Math.PI * 3) / 4, // claws/eyes point up-left in the sprite
  // Ant/termite/wasp card art all faces upper-left (head + legs/antennae there).
  worker_ant: (Math.PI * 3) / 4,
  baby_ant: (Math.PI * 3) / 4,
  soldier_fire_ant: (Math.PI * 3) / 4,
  worker_fire_ant: (Math.PI * 3) / 4,
  baby_fire_ant: (Math.PI * 3) / 4,
  wasp: (Math.PI * 3) / 4,
  baby_termite: (Math.PI * 3) / 4,
  worker_termite: (Math.PI * 3) / 4,
  soldier_termite: (Math.PI * 3) / 4,
  termite_overmind: (Math.PI * 3) / 4,
  // cactus & sandstorm are rotationally symmetric — no forward needed.
};
/** Sprite drawn diameter as a multiple of the mob's collision radius (fallback
 *  used only until a sprite's content area is measured). */
const SPRITE_SCALE = 2.5;
/**
 * Size normalization: every sprite is drawn so its opaque content spans
 * `r * CONTENT_SPAN` (measured as sqrt of opaque-pixel area). This makes all
 * creatures render at a comparable size for a given radius no matter how much
 * transparent padding or how many thin legs/antennae inflate their bounding
 * box. Calibrated so a solid round mob matches the old bounding-box scale.
 */
const CONTENT_SPAN = 2.2;

/**
 * Draws a mob centered at the current origin. Bee/hornet use the user-supplied
 * webp sprites (rotated to face movement); the rest are flat-vector art in the
 * florr.io style. Sizes scale with the mob radius `r`.
 */
export function drawBug(
  ctx: CanvasRenderingContext2D,
  id: string,
  r: number,
  flash: boolean,
  heading: number,
): void {
  const sprite = getSprite(id);
  if (sprite) {
    ctx.save();
    ctx.rotate(heading + (SPRITE_FORWARD[id] ?? 0));
    // Normalize by opaque content area so thin-appendage art (ants) isn't drawn
    // tiny; fall back to bounding-box scaling until the area is measured.
    const area = getSpriteArea(id);
    const scale =
      area > 0
        ? (r * CONTENT_SPAN) / Math.sqrt(area)
        : (r * SPRITE_SCALE) / Math.max(sprite.width, sprite.height);
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (flash) flashOverlay(ctx, r);
    return;
  }

  ctx.save();
  ctx.rotate(heading);
  switch (id) {
    case "ladybug":
      ladybug(ctx, r);
      break;
    case "bee":
      bee(ctx, r, "#f5c542", "#3a3a2a");
      break;
    case "hornet":
      bee(ctx, r, "#e8932d", "#2a2a2a");
      break;
    case "ant":
      ant(ctx, r, "#5a4632");
      break;
    case "spider":
      spider(ctx, r, "#3a3a3a");
      break;
    case "beetle":
      beetle(ctx, r, "#7d3fb0");
      break;
    case "cactus":
      cactus(ctx, r);
      break;
    case "scorpion":
      scorpion(ctx, r);
      break;
    case "sandstorm":
      sandstorm(ctx, r);
      break;
    case "crab":
      crab(ctx, r);
      break;
    case "jellyfish":
      jellyfish(ctx, r);
      break;
    case "starfish":
      starfish(ctx, r);
      break;
    case "sponge":
      sponge(ctx, r);
      break;
    default:
      blob(ctx, r, "#999");
  }
  ctx.restore();
  if (flash) flashOverlay(ctx, r);
}

function flashOverlay(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.globalAlpha = 0.5;
  circle(ctx, 0, 0, r);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.globalAlpha = 1;
}

function ladybug(ctx: CanvasRenderingContext2D, r: number): void {
  // Body.
  circle(ctx, 0, 0, r);
  ctx.fillStyle = "#eb4034";
  ctx.fill();
  outline(ctx, r * 0.1);

  // Black head cap at the front (+x).
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, -0.6, 0.6);
  ctx.arc(r * 0.62, 0, r * 0.42, 0.9, -0.9, true);
  ctx.closePath();
  ctx.fillStyle = "#222";
  ctx.fill();
  ctx.restore();

  // Wing split line down the middle (along facing axis).
  ctx.beginPath();
  ctx.moveTo(r * 0.45, 0);
  ctx.lineTo(-r * 0.95, 0);
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = "#222";
  ctx.stroke();

  // Spots.
  ctx.fillStyle = "#222";
  for (const [sx, sy] of [
    [-0.15, 0.45],
    [-0.15, -0.45],
    [-0.55, 0.25],
    [-0.55, -0.25],
  ] as const) {
    circle(ctx, sx * r, sy * r, r * 0.16);
    ctx.fill();
  }
}

function bee(
  ctx: CanvasRenderingContext2D,
  r: number,
  body: string,
  stripe: string,
): void {
  // Wings (behind body).
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (const sy of [-1, 1]) {
    ctx.save();
    ctx.translate(-r * 0.1, sy * r * 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.5, r * 0.3, sy * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Stinger at the back (-x).
  ctx.beginPath();
  ctx.moveTo(-r * 1.35, 0);
  ctx.lineTo(-r * 0.9, r * 0.22);
  ctx.lineTo(-r * 0.9, -r * 0.22);
  ctx.closePath();
  ctx.fillStyle = "#222";
  ctx.fill();

  // Oval body.
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  outline(ctx, r * 0.1);

  // Black stripes across the body.
  ctx.fillStyle = stripe;
  for (const cxn of [0.45, 0.0, -0.45]) {
    const cx = cxn * r;
    const halfH = Math.sqrt(Math.max(0, 1 - (cx / (r * 1.05)) ** 2)) * r * 0.82;
    ctx.fillRect(cx - r * 0.12, -halfH, r * 0.24, halfH * 2);
  }

  // Head at the front.
  circle(ctx, r * 0.95, 0, r * 0.34);
  ctx.fillStyle = "#222";
  ctx.fill();
}

function ant(ctx: CanvasRenderingContext2D, r: number, body: string): void {
  // Legs.
  ctx.strokeStyle = "#2e241a";
  ctx.lineWidth = r * 0.1;
  for (const sy of [-1, 1]) {
    for (const cx of [-0.2, 0.1, 0.4]) {
      ctx.beginPath();
      ctx.moveTo(cx * r, 0);
      ctx.lineTo(cx * r + r * 0.15, sy * r * 0.95);
      ctx.stroke();
    }
  }
  // Three segments: abdomen, thorax, head along +x.
  for (const [cx, rad] of [
    [-0.62, 0.6],
    [0.05, 0.5],
    [0.7, 0.42],
  ] as const) {
    circle(ctx, cx * r, 0, rad * r);
    ctx.fillStyle = body;
    ctx.fill();
    outline(ctx, r * 0.09);
  }
  // Antennae.
  ctx.strokeStyle = "#2e241a";
  ctx.lineWidth = r * 0.08;
  for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.95, sy * r * 0.15);
    ctx.lineTo(r * 1.3, sy * r * 0.5);
    ctx.stroke();
  }
}

function spider(ctx: CanvasRenderingContext2D, r: number, body: string): void {
  // Eight legs.
  ctx.strokeStyle = shadeHex(body, -0.1);
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = "round";
  for (const sy of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 0.5;
      const baseX = Math.cos(a) * r * 0.6;
      const baseY = sy * r * 0.3;
      const kneeX = baseX + Math.cos(a) * r * 0.7;
      const kneeY = baseY + sy * r * 0.5;
      const footX = kneeX + Math.cos(a) * r * 0.5;
      const footY = kneeY + sy * r * 0.9;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }
  ctx.lineCap = "butt";
  // Abdomen + head.
  circle(ctx, -r * 0.3, 0, r * 0.8);
  ctx.fillStyle = body;
  ctx.fill();
  outline(ctx, r * 0.09);
  circle(ctx, r * 0.55, 0, r * 0.5);
  ctx.fillStyle = shadeHex(body, 0.08);
  ctx.fill();
  outline(ctx, r * 0.09);
  // Eyes.
  ctx.fillStyle = "#d22";
  for (const sy of [-1, 1]) {
    circle(ctx, r * 0.75, sy * r * 0.18, r * 0.09);
    ctx.fill();
  }
}

// --- Desert ------------------------------------------------------------

function beetle(ctx: CanvasRenderingContext2D, r: number, body: string): void {
  // Pincers at the front (+x).
  ctx.strokeStyle = "#2a1838";
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = "round";
  for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.7, sy * r * 0.25);
    ctx.quadraticCurveTo(r * 1.25, sy * r * 0.45, r * 1.35, sy * r * 0.1);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  // Rounded carapace.
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  outline(ctx, r * 0.1);
  // Center seam.
  ctx.beginPath();
  ctx.moveTo(r * 0.7, 0);
  ctx.lineTo(-r * 0.95, 0);
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = shadeHex(body, -0.25);
  ctx.stroke();
}

function cactus(ctx: CanvasRenderingContext2D, r: number): void {
  // Spiky polygon body.
  const spikes = 10;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.78;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = "#3f9b46";
  ctx.fill();
  outline(ctx, r * 0.1);
  // Inner highlight.
  circle(ctx, 0, 0, r * 0.45);
  ctx.fillStyle = "#57b85e";
  ctx.fill();
}

function scorpion(ctx: CanvasRenderingContext2D, r: number): void {
  const body = "#c98a2b";
  // Tail curling back (-x) with a stinger.
  ctx.strokeStyle = shadeHex(body, -0.15);
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-r * 0.6, 0);
  ctx.quadraticCurveTo(-r * 1.5, -r * 0.2, -r * 1.2, -r * 0.9);
  ctx.stroke();
  ctx.lineCap = "butt";
  circle(ctx, -r * 1.2, -r * 0.95, r * 0.16);
  ctx.fillStyle = "#2a2a2a";
  ctx.fill();
  // Claws at front.
  ctx.strokeStyle = shadeHex(body, -0.15);
  ctx.lineWidth = r * 0.18;
  for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.55, sy * r * 0.3);
    ctx.lineTo(r * 1.2, sy * r * 0.55);
    ctx.stroke();
  }
  // Segmented body.
  for (const [cx, rad] of [
    [-0.35, 0.62],
    [0.35, 0.55],
  ] as const) {
    circle(ctx, cx * r, 0, rad * r);
    ctx.fillStyle = body;
    ctx.fill();
    outline(ctx, r * 0.09);
  }
}

function sandstorm(ctx: CanvasRenderingContext2D, r: number): void {
  // Swirling sand: concentric offset arcs.
  ctx.fillStyle = "#e0c178";
  for (let i = 3; i >= 1; i--) {
    const rad = (r * i) / 3;
    circle(ctx, 0, 0, rad);
    ctx.globalAlpha = 0.35 + 0.25 * (4 - i);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  outline(ctx, r * 0.08);
  // Swirl line.
  ctx.beginPath();
  ctx.strokeStyle = "rgba(120,90,30,0.5)";
  ctx.lineWidth = r * 0.12;
  for (let t = 0; t < Math.PI * 3; t += 0.3) {
    const rad = (t / (Math.PI * 3)) * r * 0.9;
    const x = Math.cos(t) * rad;
    const y = Math.sin(t) * rad;
    ctx[t === 0 ? "moveTo" : "lineTo"](x, y);
  }
  ctx.stroke();
}

// --- Ocean -------------------------------------------------------------

function crab(ctx: CanvasRenderingContext2D, r: number): void {
  const body = "#e2603a";
  // Big claws at front.
  ctx.fillStyle = body;
  for (const sy of [-1, 1]) {
    ctx.save();
    ctx.translate(r * 0.95, sy * r * 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.45, r * 0.3, sy * 0.5, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, r * 0.08);
    ctx.restore();
  }
  // Legs.
  ctx.strokeStyle = shadeHex(body, -0.2);
  ctx.lineWidth = r * 0.1;
  for (const sy of [-1, 1]) {
    for (const cx of [-0.4, 0, 0.4]) {
      ctx.beginPath();
      ctx.moveTo(cx * r, sy * r * 0.5);
      ctx.lineTo(cx * r - r * 0.1, sy * r * 1.1);
      ctx.stroke();
    }
  }
  // Wide shell.
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.1, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  outline(ctx, r * 0.1);
  // Eyes.
  ctx.fillStyle = "#2a2a2a";
  for (const sy of [-1, 1]) {
    circle(ctx, r * 0.5, sy * r * 0.25, r * 0.1);
    ctx.fill();
  }
}

function jellyfish(ctx: CanvasRenderingContext2D, r: number): void {
  // Tentacles trailing behind (-x).
  ctx.strokeStyle = "rgba(150,110,210,0.7)";
  ctx.lineWidth = r * 0.1;
  ctx.lineCap = "round";
  for (const off of [-0.5, -0.2, 0.2, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, off * r);
    ctx.quadraticCurveTo(-r * 0.9, off * r * 1.4, -r * 1.3, off * r);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  // Translucent dome.
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, Math.PI * 2);
  ctx.arc(0, 0, r, 0, Math.PI, false);
  ctx.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(192,143,240,0.85)";
  ctx.fill();
  outline(ctx, r * 0.1);
  // Inner glow.
  circle(ctx, 0, -r * 0.1, r * 0.4);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fill();
}

function starfish(ctx: CanvasRenderingContext2D, r: number): void {
  const arms = 5;
  ctx.beginPath();
  for (let i = 0; i < arms * 2; i++) {
    const a = (i / (arms * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = "#f0915a";
  ctx.fill();
  outline(ctx, r * 0.1);
  // Dots.
  ctx.fillStyle = "#c96a3a";
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 - Math.PI / 2;
    circle(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.08);
    ctx.fill();
  }
  circle(ctx, 0, 0, r * 0.12);
  ctx.fill();
}

function sponge(ctx: CanvasRenderingContext2D, r: number): void {
  // Rounded blob.
  circle(ctx, 0, 0, r);
  ctx.fillStyle = "#f3d65b";
  ctx.fill();
  outline(ctx, r * 0.1);
  // Pores.
  ctx.fillStyle = "rgba(150,120,20,0.55)";
  const pores: [number, number, number][] = [
    [-0.3, -0.3, 0.16],
    [0.35, -0.1, 0.2],
    [-0.1, 0.35, 0.18],
    [0.2, 0.4, 0.12],
    [-0.45, 0.15, 0.13],
    [0.05, -0.05, 0.14],
  ];
  for (const [px, py, pr] of pores) {
    circle(ctx, px * r, py * r, pr * r);
    ctx.fill();
  }
}

function blob(ctx: CanvasRenderingContext2D, r: number, color: string): void {
  circle(ctx, 0, 0, r);
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, r * 0.1);
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function outline(ctx: CanvasRenderingContext2D, w: number): void {
  ctx.lineWidth = w;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.stroke();
}

function shadeHex(hex: string, t: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c: number) => Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
