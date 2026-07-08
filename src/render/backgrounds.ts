import desertUrl from "../assets/desert-bg.webp";
import gardenUrl from "../assets/garden-bg.png";
import oceanUrl from "../assets/ocean-bg.png";
import jungleUrl from "../assets/jungle-bg.png";

/** Per-biome ground background images, keyed by biome id. */
const SOURCES: Record<string, string> = {
  desert: desertUrl,
  garden: gardenUrl,
  ocean: oceanUrl,
  jungle: jungleUrl,
};

/** Loaded background images (present in the map only once decoded). */
const IMAGES: Record<string, HTMLImageElement> = {};
/** Tile textures for tiled biomes (the image itself if already seamless, or a
 *  wrap-blended seamless copy if not). Built on decode. */
const TILES: Record<string, CanvasImageSource> = {};

for (const [id, url] of Object.entries(SOURCES)) {
  const img = new Image();
  img.onload = () => {
    IMAGES[id] = img;
    TILES[id] = buildTile(img);
  };
  img.src = url;
}

/** Returns the loaded background for a biome id, or null if none / not ready. */
export function getBackground(id: string): HTMLImageElement | null {
  return IMAGES[id] ?? null;
}

/** Returns a seamless tile texture for a biome id, or null if not ready. */
export function getTileTexture(id: string): CanvasImageSource | null {
  return TILES[id] ?? null;
}

/**
 * If the image's opposite edges already match, it tiles cleanly with plain
 * `repeat` — use it as-is. Otherwise blend each edge band with its wrapped
 * opposite so the tile becomes seamless WITHOUT mirroring (preserves the
 * texture's direction, e.g. diagonal ocean waves).
 */
function buildTile(img: HTMLImageElement): CanvasImageSource {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const tmp = document.createElement("canvas");
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext("2d", { willReadFrequently: true })!;
  tctx.drawImage(img, 0, 0);
  const s = tctx.getImageData(0, 0, w, h).data;
  if (edgeMismatch(s, w, h) < 12) return img; // already seamless
  return featherSeamless(s, w, h);
}

/** Mean per-channel difference between opposite edges (0 = perfectly seamless). */
function edgeMismatch(s: Uint8ClampedArray, w: number, h: number): number {
  let sum = 0;
  let n = 0;
  for (let x = 0; x < w; x += 7) {
    const a = x * 4;
    const b = ((h - 1) * w + x) * 4;
    sum += Math.abs(s[a] - s[b]) + Math.abs(s[a + 1] - s[b + 1]) + Math.abs(s[a + 2] - s[b + 2]);
    n += 3;
  }
  for (let y = 0; y < h; y += 5) {
    const a = y * w * 4;
    const b = (y * w + w - 1) * 4;
    sum += Math.abs(s[a] - s[b]) + Math.abs(s[a + 1] - s[b + 1]) + Math.abs(s[a + 2] - s[b + 2]);
    n += 3;
  }
  return sum / n;
}

/**
 * Make a seamless tile by cross-fading each edge band toward the half-shifted
 * copy of the image: at the very edges the pixels come from the image's middle
 * (which is continuous), so opposite edges match. The interior stays original.
 */
function featherSeamless(s: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d")!;
  const img = octx.createImageData(w, h);
  const o = img.data;
  const hw = w >> 1;
  const hh = h >> 1;
  const bx = w * 0.3;
  const by = h * 0.3;
  // Blend weight: 1 at the edge, smoothly to 0 past the band.
  const wgt = (d: number, b: number): number => {
    if (d >= b) return 0;
    const t = d / b;
    return 1 - t * t * (3 - 2 * t);
  };
  for (let y = 0; y < h; y++) {
    const wy = wgt(Math.min(y, h - 1 - y), by);
    const y2 = (y + hh) % h;
    for (let x = 0; x < w; x++) {
      const wx = wgt(Math.min(x, w - 1 - x), bx);
      const x2 = (x + hw) % w;
      const iA = (y * w + x) * 4;
      const iB = (y * w + x2) * 4;
      const iC = (y2 * w + x) * 4;
      const iD = (y2 * w + x2) * 4;
      for (let c = 0; c < 4; c++) {
        const top = s[iA + c] * (1 - wx) + s[iB + c] * wx;
        const bot = s[iC + c] * (1 - wx) + s[iD + c] * wx;
        o[iA + c] = top * (1 - wy) + bot * wy;
      }
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}
