import type { World } from "../core/World";
import { Mob } from "../entities/Mob";
import { MOBS, CALIBRATED_MOBS, type MobDef, type AIProfile } from "../data/mobs";
import { Rarity } from "../data/rarity";
import {
  type BiomeDef,
  biomeAt,
  WORLD_MIN_X,
  WORLD_MAX_X,
  WORLD_MIN_Y,
  WORLD_MAX_Y,
} from "../data/biomes";
import { makeAI } from "./ai";
import { rand, pick, dist2, TAU } from "../core/math";

export interface Spawner {
  maxMobs: number;
  interval: number;
  timer: number;
}

export function makeSpawner(maxMobs = 60): Spawner {
  // Spawn frequency halved (was 0.6s): fewer new mobs per second.
  return { maxMobs, interval: 1.2, timer: 0 };
}

/**
 * Only calibrated mobs (verified size + stats) spawn for now; every other
 * creature is disabled until its stats are set. The whitelist lives in
 * data/mobs so the bestiary can share it.
 */
export const SPAWNABLE_MOBS = CALIBRATED_MOBS;

/** Weighted mob pick from a biome's table, restricted to spawnable mobs.
 *  Returns null when this biome currently has no spawnable creatures. */
function rollMobId(biome: BiomeDef): string | null {
  const ids = Object.keys(biome.mobWeights).filter((id) => SPAWNABLE_MOBS.has(id));
  if (ids.length === 0) return null;
  let total = 0;
  for (const id of ids) total += biome.mobWeights[id];
  let r = rand(0, total);
  for (const id of ids) {
    r -= biome.mobWeights[id];
    if (r <= 0) return id;
  }
  return pick(ids);
}

/**
 * Every biome currently shares one spawn-rarity distribution (early-game tuning):
 * Common 90% / Unusual 9% / Rare 0.9% / Epic 0.1%. Biome floor/ceil are no
 * longer used for spawning.
 */
const RARITY_WEIGHTS: [Rarity, number][] = [
  [Rarity.Common, 900],
  [Rarity.Unusual, 90],
  [Rarity.Rare, 9],
  [Rarity.Epic, 1],
];
const RARITY_WEIGHT_TOTAL = RARITY_WEIGHTS.reduce((sum, [, w]) => sum + w, 0);

export function rollMobRarity(): Rarity {
  let r = rand(0, RARITY_WEIGHT_TOTAL);
  for (const [rarity, w] of RARITY_WEIGHTS) {
    r -= w;
    if (r <= 0) return rarity;
  }
  return Rarity.Common;
}

/** Effective AI profile: timid mobs are friendly (passive) at low rarity. */
export function effectiveProfile(def: MobDef, rarity: Rarity): AIProfile {
  if (def.timid !== undefined && rarity <= def.timid) return "passive";
  return def.aiProfile;
}

export function spawnSystem(world: World, dt: number): void {
  const s = world.spawner;
  s.timer -= dt;
  if (s.timer > 0) return;
  s.timer = s.interval;

  if (world.mobs.length >= s.maxMobs) return;

  const batch = Math.min(3, s.maxMobs - world.mobs.length);
  for (let i = 0; i < batch; i++) {
    const mob = spawnOneMob(world);
    if (mob) world.add(mob);
  }
}

/** Min/max distance from the player a freshly spawned mob may appear. */
const SPAWN_MIN = 480;
const SPAWN_MAX = 1100;

function spawnOneMob(world: World): Mob | null {
  const px = world.player?.x ?? 0;
  const py = world.player?.y ?? 0;

  // Pick a point in an annulus around the player, kept inside the world bounds.
  let x = 0;
  let y = 0;
  let ok = false;
  for (let tries = 0; tries < 12; tries++) {
    const a = rand(0, TAU);
    const r = rand(SPAWN_MIN, SPAWN_MAX);
    x = px + Math.cos(a) * r;
    y = py + Math.sin(a) * r;
    if (
      x >= WORLD_MIN_X + 60 &&
      x <= WORLD_MAX_X - 60 &&
      y >= WORLD_MIN_Y + 60 &&
      y <= WORLD_MAX_Y - 60 &&
      dist2(x, y, px, py) >= SPAWN_MIN * SPAWN_MIN
    ) {
      ok = true;
      break;
    }
  }
  if (!ok) return null;

  const biome = biomeAt(x, y);
  const id = rollMobId(biome);
  if (!id) return null; // biome has no spawnable (size-calibrated) mobs right now
  const def = MOBS[id];
  const rarity = rollMobRarity();
  const mob = new Mob(def, rarity, makeAI(effectiveProfile(def, rarity)));
  mob.x = x;
  mob.y = y;
  mob.homeBiome = biome; // confined here by invisible zone walls
  return mob;
}
