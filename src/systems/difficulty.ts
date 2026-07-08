import type { World } from "../core/World";
import { Rarity } from "../data/rarity";

/** Seconds between AI-flower petal upgrades. */
const UPGRADE_INTERVAL = 12;
/** Target rarity gains one tier per this many seconds of play. */
const TIER_EVERY = 90;

/**
 * Slowly strengthens AI "fake players" over time: every UPGRADE_INTERVAL, each
 * AI flower bumps its lowest-rarity petal one tier toward the time-based target
 * rarity. Mob rarity scales separately in rollMobRarity.
 */
export function difficultySystem(world: World, dt: number): void {
  world.aiUpgradeTimer -= dt;
  if (world.aiUpgradeTimer > 0) return;
  world.aiUpgradeTimer = UPGRADE_INTERVAL;

  const targetTier = Math.min(Rarity.Mythic, Math.floor(world.time / TIER_EVERY));
  if (targetTier <= Rarity.Common) return;

  for (const f of world.flowers) {
    if (!f.isAI || f.dead) continue;

    let slot = -1;
    let lowest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < f.loadout.length; i++) {
      const it = f.loadout[i];
      if (it && it.rarity < targetTier && it.rarity < lowest) {
        lowest = it.rarity;
        slot = i;
      }
    }
    if (slot >= 0) {
      f.loadout[slot]!.rarity++;
      f.rebuildPetals();
    }
  }
}
