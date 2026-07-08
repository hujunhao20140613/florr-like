import { Rarity } from "./rarity";

export type AIProfile = "passive" | "neutral" | "aggressive";

export interface LootEntry {
  petalId: string;
  /** Base (Common) drop chance 0..1. Actual rarity/chance scales with the
   *  mob's rarity in dropLoot — see game/loot.ts. */
  chance: number;
}

/** Ranged-attack config (hornet). Damage/health scale with rarity. */
export interface MissileDef {
  damage: number;
  health: number;
  /** Travel speed (px/s). */
  speed: number;
  /** Seconds between shots. */
  interval: number;
  /** Preferred standoff distance the mob tries to hold from its target. */
  range: number;
  /** Seconds the mob stays turned 180° (tail to target) after firing. */
  turnTime?: number;
  /** Projectile look: "bullet" (default), "triangle" (scorpion stinger),
   *  or "hornet" (the missile sprite, overlapping the tail). */
  art?: "bullet" | "triangle" | "hornet";
}

export interface MobDef {
  id: string;
  name: string;
  baseHealth: number;
  bodyDamage: number;
  speed: number;
  radius: number;
  xpReward: number;
  /** Mass affects how far it gets knocked back. Bigger = more stubborn. */
  mass: number;
  aiProfile: AIProfile;
  /** At or below this rarity the mob is friendly (passive) regardless of
   *  aiProfile — e.g. low-rarity bees/ladybugs never fight back. */
  timid?: Rarity;
  color: string;
  lootTable: LootEntry[];
  /** If present, the mob is ranged: it turns and fires missiles. */
  missile?: MissileDef;
  /** Constant self-rotation (rad/s) for the sprite; doubles while chasing a
   *  flower. Used by radial mobs (e.g. starfish) instead of facing-by-heading. */
  spin?: number;
  /** Never knocked back or pushed out of a flower (rooted obstacles). */
  immovable?: boolean;
  /** Takes no damage from any source. */
  invulnerable?: boolean;
  /** No body/petal collision at all — flowers and petals pass straight through. */
  phaseThrough?: boolean;
  /** Seconds between random wander-direction changes (default: random 1.5–4s). */
  wanderInterval?: number;
  /** Wander speed as a fraction of `speed` (default 0.4). */
  wanderSpeedMult?: number;
  /** Scripted idle walk (replaces the default slow amble while wandering):
   *  - "ant": turn to a random heading, full-speed burst 1s, rest 2s.
   *  - "ladybug": like "ant", but 50% of cycles move first and only turn at
   *    the end of the rest.
   *  - "bee": 0.5s drifting 15° right of facing, 0.5s swung 30° left, then
   *    rest 1s facing a random heading (25%) or the original one. */
  wanderPattern?: "ant" | "ladybug" | "bee";
}

/**
 * Placeholder stats for mobs that exist but aren't tuned yet. New mobs below
 * use this until real stats are designed.
 */
const PLACEHOLDER = {
  baseHealth: 50,
  bodyDamage: 20,
  speed: 200,
  radius: 20,
  xpReward: 10,
  mass: 1,
  aiProfile: "neutral" as AIProfile,
  color: "#888888",
  lootTable: [] as LootEntry[],
};

export const MOBS: Record<string, MobDef> = {
  // Loot tables are temporarily cleared for all mobs while drops are redesigned.
  ladybug: {
    id: "ladybug",
    name: "Ladybug",
    baseHealth: 60,
    bodyDamage: 50,
    speed: 237.5,
    // florr proportion: ladybug ≈ 1.5× the player flower (radius 25).
    radius: 38,
    xpReward: 8,
    mass: 1,
    aiProfile: "neutral", // fights back once hit...
    timid: Rarity.Unusual, // ...but Common/Unusual ladybugs stay friendly
    color: "#eb4034",
    lootTable: [],
    wanderPattern: "ladybug",
  },
  ant: {
    id: "ant",
    name: "Soldier Ant",
    baseHealth: 100,
    bodyDamage: 50,
    speed: 237.5,
    // Soldier/Worker/Baby ants share one size, matching the player (radius 25).
    radius: 25,
    xpReward: 5,
    mass: 0.7,
    aiProfile: "aggressive",
    color: "#5a4632",
    lootTable: [],
  },
  bee: {
    id: "bee",
    name: "Bee",
    baseHealth: 35,
    bodyDamage: 250,
    speed: 237.5,
    // florr proportion: bee ≈ 1.5× the player flower (radius 25).
    radius: 38,
    xpReward: 10,
    mass: 0.8,
    aiProfile: "neutral", // fights back once hit...
    timid: Rarity.Unusual, // ...but Common/Unusual bees stay friendly
    color: "#f5c542",
    lootTable: [],
    wanderPattern: "bee",
  },
  hornet: {
    id: "hornet",
    name: "Hornet",
    baseHealth: 60,
    bodyDamage: 50,
    speed: 237.5,
    radius: 24,
    xpReward: 24,
    mass: 1.2,
    aiProfile: "aggressive",
    color: "#e8a33d",
    lootTable: [],
    // damage ×3 per rarity (RARITY_MULT), health ×5 per rarity (5^tier).
    missile: { damage: 10, health: 5, speed: 320, interval: 2, range: 380, turnTime: 0.5, art: "hornet" },
  },
  spider: {
    id: "spider",
    name: "Spider",
    baseHealth: 60,
    bodyDamage: 75,
    speed: 250,
    radius: 20,
    xpReward: 20,
    mass: 0.9,
    aiProfile: "aggressive",
    color: "#3a3a3a",
    lootTable: [],
  },

  // --- Desert -----------------------------------------------------------
  beetle: {
    id: "beetle",
    name: "Beetle",
    baseHealth: 100,
    bodyDamage: 30,
    speed: 210,
    radius: 22,
    xpReward: 14,
    mass: 1.1,
    aiProfile: "aggressive",
    color: "#7d3fb0",
    lootTable: [],
  },
  cactus: {
    id: "cactus",
    name: "Cactus",
    baseHealth: 45,
    bodyDamage: 35,
    speed: 0, // rooted
    radius: 24,
    xpReward: 11,
    mass: 6,
    aiProfile: "passive",
    color: "#3f9b46",
    lootTable: [],
  },
  scorpion: {
    id: "scorpion",
    name: "Scorpion",
    baseHealth: 75,
    bodyDamage: 65,
    speed: 250,
    radius: 20,
    xpReward: 24,
    mass: 0.9,
    aiProfile: "aggressive",
    color: "#c98a2b",
    lootTable: [],
    // Fires poison-laced stingers (the black triangle on its back).
    missile: { damage: 8, health: 4, speed: 300, interval: 2.4, range: 340, art: "triangle" },
  },
  sandstorm: {
    id: "sandstorm",
    name: "Sandstorm",
    baseHealth: 75,
    bodyDamage: 40,
    speed: 380,
    radius: 22,
    xpReward: 20,
    mass: 0.7,
    aiProfile: "passive", // friendly — never chases
    color: "#e0c178",
    lootTable: [],
    // Friendly but zips around fast in random directions (not the slow amble).
    wanderSpeedMult: 1,
    wanderInterval: 1,
  },

  // --- Ocean ------------------------------------------------------------
  crab: {
    id: "crab",
    name: "Crab",
    baseHealth: 95,
    bodyDamage: 90,
    speed: 255,
    radius: 22,
    xpReward: 18,
    mass: 1,
    aiProfile: "aggressive",
    color: "#e2603a",
    lootTable: [],
  },
  jellyfish: {
    id: "jellyfish",
    name: "Jellyfish",
    baseHealth: 70,
    bodyDamage: 85,
    speed: 150,
    radius: 22,
    xpReward: 22,
    mass: 0.6,
    aiProfile: "neutral",
    color: "#c08ff0",
    lootTable: [],
  },
  starfish: {
    id: "starfish",
    name: "Starfish",
    baseHealth: 110,
    bodyDamage: 70,
    speed: 175,
    radius: 22,
    xpReward: 18,
    mass: 1,
    aiProfile: "aggressive",
    color: "#f0915a",
    lootTable: [],
    spin: 2, // spins as it drifts; ×2 while chasing a flower
  },
  sponge: {
    id: "sponge",
    name: "Sponge",
    baseHealth: 220,
    bodyDamage: 50,
    speed: 0, // rooted
    radius: 26,
    xpReward: 15,
    mass: 8,
    aiProfile: "passive",
    color: "#f3d65b",
    lootTable: [],
  },

  // --- New mobs (placeholder stats, real sprites; sizes tuned per mob) ----
  // These now spawn in their biomes (wired in data/biomes.ts). Holes are large
  // and rooted; babies are small. Combat stats are still placeholders.

  // Garden
  worker_ant: { id: "worker_ant", name: "Worker Ant", ...PLACEHOLDER, radius: 25, wanderPattern: "ant" },
  // Friendly: never attacks (the slow amble + 10s re-aim is now global default).
  // Baby Ant art is basically the soldier's head ball alone. Sprites are drawn
  // at equal opaque area for equal radius, so to make the baby's ball match the
  // soldier's head ball (~half of the soldier's total ink) its radius drops to
  // 25 * sqrt(0.5 / 0.9) ≈ 18.
  baby_ant: { id: "baby_ant", name: "Baby Ant", ...PLACEHOLDER, radius: 18, aiProfile: "passive", wanderPattern: "ant" },
  // Rooted nest: solid, immovable, deals contact damage, has real HP.
  ant_hole: {
    id: "ant_hole", name: "Ant Hole", ...PLACEHOLDER,
    radius: 46, speed: 0, mass: 12, aiProfile: "passive",
    // bodyDamage is per-second (5 ticks); 75/s → 15 per single hit (florr value).
    baseHealth: 750, bodyDamage: 75, immovable: true,
  },

  // Desert
  soldier_fire_ant: { id: "soldier_fire_ant", name: "Soldier Fire Ant", ...PLACEHOLDER, radius: 16, aiProfile: "aggressive" },
  worker_fire_ant: { id: "worker_fire_ant", name: "Worker Fire Ant", ...PLACEHOLDER, radius: 14 },
  baby_fire_ant: { id: "baby_fire_ant", name: "Baby Fire Ant", ...PLACEHOLDER, radius: 11 },
  // Invulnerable, harmless, pass-through decoration (a hole in the ground).
  fire_ant_hole: {
    id: "fire_ant_hole", name: "Fire Ant Hole", ...PLACEHOLDER,
    radius: 46, speed: 0, mass: 12, aiProfile: "passive",
    baseHealth: 1, bodyDamage: 0, invulnerable: true, phaseThrough: true, immovable: true,
  },
  shiny_ladybug: { id: "shiny_ladybug", name: "Shiny Ladybug", ...PLACEHOLDER, radius: 38 },

  // Ocean
  leech: { id: "leech", name: "Leech", ...PLACEHOLDER, radius: 18 },
  shell: { id: "shell", name: "Shell", ...PLACEHOLDER, radius: 21 },
  diver: { id: "diver", name: "Diver", ...PLACEHOLDER, radius: 16, aiProfile: "aggressive" },

  // --- Jungle (stats from the art filenames: damage:health) -------------
  // Termites mirror the ant family's behavior: baby friendly, worker neutral,
  // soldier + overmind aggressive.
  baby_termite: {
    id: "baby_termite", name: "Baby Termite", ...PLACEHOLDER,
    baseHealth: 25, bodyDamage: 10, radius: 11, aiProfile: "passive", color: "#b8860b",
  },
  worker_termite: {
    id: "worker_termite", name: "Worker Termite", ...PLACEHOLDER,
    baseHealth: 60, bodyDamage: 10, radius: 14, aiProfile: "neutral", color: "#b8860b",
  },
  soldier_termite: {
    id: "soldier_termite", name: "Soldier Termite", ...PLACEHOLDER,
    baseHealth: 100, bodyDamage: 10, radius: 17, aiProfile: "aggressive", color: "#a07818",
  },
  termite_overmind: {
    id: "termite_overmind", name: "Termite Overmind", ...PLACEHOLDER,
    // Giant boss: at least 2× the mound's radius (mound 44 → overmind 90).
    baseHealth: 500, bodyDamage: 10, speed: 170, radius: 90, mass: 8, xpReward: 60,
    aiProfile: "aggressive", color: "#9a7b16",
  },
  // Rooted tanky obstacle (contact damage), like the ant holes.
  termite_egg: {
    id: "termite_egg", name: "Termite Egg", ...PLACEHOLDER,
    baseHealth: 150, bodyDamage: 3, speed: 0, radius: 22, mass: 12, xpReward: 14,
    aiProfile: "passive", color: "#f0e0b0", immovable: true,
  },
  // Wasp: aggressive, fires hornet-style missiles (50 body damage / 60 health).
  wasp: {
    id: "wasp", name: "Wasp", ...PLACEHOLDER,
    // bodyDamage is per-second (5 ticks); 250/s → 50 per single hit (florr value).
    baseHealth: 60, bodyDamage: 250, speed: 240, radius: 18, mass: 1.1, xpReward: 26,
    aiProfile: "aggressive", color: "#a0703a",
    missile: { damage: 10, health: 5, speed: 320, interval: 2, range: 380, turnTime: 0.5, art: "hornet" },
  },
  // Defined for its sprite; the sealed-arena mechanic is a separate feature, so
  // it isn't spawned yet (left out of every biome's weights).
  termite_mound: {
    id: "termite_mound", name: "Termite Mound", ...PLACEHOLDER,
    baseHealth: 500, bodyDamage: 10, speed: 0, radius: 44, mass: 12, xpReward: 80,
    aiProfile: "passive", color: "#9a9a4a", immovable: true,
  },
};

export const MOB_IDS = Object.keys(MOBS);

/**
 * Mobs whose size AND combat stats are calibrated against florr references.
 * Only these are spawned, and only these show numeric HP/damage in the bestiary;
 * every other mob still carries placeholder stats that must not be trusted or
 * displayed. Add an id here once its real stats are set.
 */
export const CALIBRATED_MOBS = new Set<string>([
  "ant", // Soldier Ant
  "ladybug",
  "bee",
]);
