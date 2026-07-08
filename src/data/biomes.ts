import { Rarity } from "./rarity";

/**
 * The world is a 2×2 grid of rectangular zones, with the Garden (start) at the
 * top-left around the origin:
 *
 *     Garden | Ocean
 *     Desert | Jungle
 *
 * Ocean is right of the Garden, Desert is below it, and the Jungle sits in the
 * far (bottom-right) corner. Desert and Ocean only touch at a single corner, so
 * they share no edge. Each zone spawns mobs of roughly uniform quality.
 */
export interface BiomeDef {
  id: string;
  name: string;
  /** World-space rectangle bounds of this zone. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Ground fill color. */
  ground: string;
  /** If true, the ground image is tiled (repeating texture) instead of stretched
   *  to fill the zone. Use for seamless patterns; leave off for a single scene. */
  bgTile?: boolean;
  /** Grid-line color drawn over the ground. */
  grid: string;
  /** Weighted mob spawn table (empty = nothing spawns here). */
  mobWeights: Record<string, number>;
  /** Lowest rarity a mob in this zone can roll. */
  rarityFloor: Rarity;
  /** Highest rarity a mob in this zone can roll. */
  rarityCeil: Rarity;
  /** Flat per-step chance the rarity climbs one tier above the floor. */
  rarityChance: number;
}

const ZONE = 3000;
const HALF = ZONE / 2;

export const GARDEN: BiomeDef = {
  id: "garden",
  name: "Garden",
  x0: -HALF,
  x1: HALF,
  y0: -HALF,
  y1: HALF,
  ground: "#1ea761",
  bgTile: true, // seamless triangle texture
  grid: "rgba(0,0,0,0.05)",
  mobWeights: { ladybug: 5, ant: 5, bee: 4, spider: 2, hornet: 1, baby_ant: 5, worker_ant: 4, ant_hole: 1 },
  rarityFloor: Rarity.Common,
  rarityCeil: Rarity.Rare,
  rarityChance: 0.35,
};

export const OCEAN: BiomeDef = {
  id: "ocean",
  name: "Ocean",
  x0: HALF,
  x1: HALF + ZONE,
  y0: -HALF,
  y1: HALF,
  ground: "#3b88c3",
  bgTile: true, // seamless wave texture
  grid: "rgba(0,30,60,0.10)",
  mobWeights: { crab: 5, jellyfish: 4, starfish: 3, sponge: 2, leech: 3, shell: 3, diver: 2 },
  rarityFloor: Rarity.Rare,
  rarityCeil: Rarity.Legendary,
  rarityChance: 0.35,
};

export const DESERT: BiomeDef = {
  id: "desert",
  name: "Desert",
  x0: -HALF,
  x1: HALF,
  y0: HALF,
  y1: HALF + ZONE,
  ground: "#d9bd6b",
  grid: "rgba(90,60,0,0.07)",
  mobWeights: {
    beetle: 5, cactus: 4, scorpion: 3, sandstorm: 2,
    soldier_fire_ant: 4, worker_fire_ant: 4, baby_fire_ant: 5, fire_ant_hole: 1, shiny_ladybug: 2,
  },
  rarityFloor: Rarity.Unusual,
  rarityCeil: Rarity.Epic,
  rarityChance: 0.35,
};

export const JUNGLE: BiomeDef = {
  id: "jungle",
  name: "Jungle",
  x0: HALF,
  x1: HALF + ZONE,
  y0: HALF,
  y1: HALF + ZONE,
  ground: "#0f7a3d",
  bgTile: true, // seamless speckled texture
  grid: "rgba(0,0,0,0.10)",
  mobWeights: {
    baby_termite: 5, worker_termite: 4, soldier_termite: 3,
    wasp: 3, termite_egg: 2, termite_overmind: 1,
  },
  rarityFloor: Rarity.Epic,
  rarityCeil: Rarity.Mythic,
  rarityChance: 0.35,
};

export const BIOMES: BiomeDef[] = [GARDEN, OCEAN, DESERT, JUNGLE];

/** Rectangular world bounds (the union of all zones). */
export const WORLD_MIN_X = -HALF;
export const WORLD_MAX_X = HALF + ZONE;
export const WORLD_MIN_Y = -HALF;
export const WORLD_MAX_Y = HALF + ZONE;

/** The biome at a world position, chosen by its grid quadrant. */
export function biomeAt(x: number, y: number): BiomeDef {
  for (const b of BIOMES) {
    if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) return b;
  }
  // Out of bounds: snap to the nearest zone by clamped center distance.
  let best = GARDEN;
  let bestD = Infinity;
  for (const b of BIOMES) {
    const cx = Math.max(b.x0, Math.min(x, b.x1));
    const cy = Math.max(b.y0, Math.min(y, b.y1));
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}
