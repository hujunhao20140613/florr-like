import type { World } from "../core/World";
import type { Mob } from "../entities/Mob";
import { Loot } from "../entities/Loot";
import { makeItem, type PetalItem } from "./items";
import { Rarity } from "../data/rarity";
import { rand, TAU } from "../core/math";

/** Drop rate multiplies by this for each mob rarity tier above the petal's. */
const DROP_RATE_PER_TIER = 2.5;
/** ...and halves for each tier the dropped petal is above Common. */
const HIGHER_PETAL_FACTOR = 0.5;
/** No cap: each mob drops up to its own rarity (Mythic is the ceiling). */
const MAX_DROP_TIER = Rarity.Mythic;

/**
 * Raw (uncapped) chance that a mob of rarity `mobRarity` drops a loot entry at
 * petal rarity `petalRarity`:  base × 2.5^(m−k) × 0.5^k, where m is the mob
 * rarity capped at MAX_DROP_TIER. Returns 0 if the petal rarity exceeds m.
 * These are weights — the per-petal total is capped to 1 in capDistribution.
 */
export function rawDropChance(base: number, mobRarity: Rarity, petalRarity: Rarity): number {
  const m = Math.min(mobRarity, MAX_DROP_TIER);
  if (petalRarity > m) return 0;
  return (
    base * Math.pow(DROP_RATE_PER_TIER, m - petalRarity) * Math.pow(HIGHER_PETAL_FACTOR, petalRarity)
  );
}

/**
 * If a petal's per-rarity chances sum past 1, trim from the LOWEST rarity up
 * until the total is exactly 1 — keeping the highest rarities at full chance.
 * Pure; mutates a copy. Index = rarity tier.
 */
export function capDistribution(weights: number[]): number[] {
  const w = weights.slice();
  let total = w.reduce((a, b) => a + b, 0);
  let excess = total - 1;
  for (let k = 0; k < w.length && excess > 1e-9; k++) {
    const reduce = Math.min(w[k], excess);
    w[k] -= reduce;
    excess -= reduce;
  }
  return w;
}

/** Final per-rarity drop probabilities for one loot entry on a given mob. */
export function dropDistribution(base: number, mobRarity: Rarity): number[] {
  const m = Math.min(mobRarity, MAX_DROP_TIER);
  const w: number[] = [];
  for (let k = Rarity.Common; k <= m; k++) w.push(rawDropChance(base, mobRarity, k));
  return capDistribution(w);
}

/**
 * Roll each loot entry once against its capped per-rarity distribution: a petal
 * drops at most one copy, at a single rarity (higher rarities take priority).
 */
export function dropLoot(world: World, mob: Mob): void {
  for (const entry of mob.def.lootTable) {
    const dist = dropDistribution(entry.chance, mob.rarity);
    let roll = Math.random();
    for (let k = dist.length - 1; k >= 0; k--) {
      if (roll < dist[k]) {
        flingLoot(world, mob, makeItem(entry.petalId, k as Rarity));
        break;
      }
      roll -= dist[k];
    }
  }
}

function flingLoot(world: World, mob: Mob, item: PetalItem): void {
  flingLootAt(world, mob.x, mob.y, item);
}

/** Spawn a loot pickup at a position with a random outward fling. */
export function flingLootAt(world: World, x: number, y: number, item: PetalItem): void {
  const loot = new Loot(item, x, y);
  const a = rand(0, TAU);
  const speed = rand(60, 140);
  loot.vx = Math.cos(a) * speed;
  loot.vy = Math.sin(a) * speed;
  world.add(loot);
}
