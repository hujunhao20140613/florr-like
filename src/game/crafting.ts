import { Rarity, nextRarity } from "../data/rarity";
import { makeItem, type PetalItem } from "./items";

export const CRAFT_COUNT = 5;
/** On a failed craft, this many inputs are returned (the rest are destroyed). */
export const CRAFT_FAIL_RETURN_MIN = 1;
export const CRAFT_FAIL_RETURN_MAX = 4;

/** Per-rarity success probability for advancing to the next tier (halves each tier). */
export const CRAFT_CHANCE: Record<Rarity, number> = {
  [Rarity.Common]: 0.64,
  [Rarity.Unusual]: 0.32,
  [Rarity.Rare]: 0.16,
  [Rarity.Epic]: 0.08,
  [Rarity.Legendary]: 0.04,
  [Rarity.Mythic]: 0.02,
  [Rarity.Ultra]: 0,
};

export interface CraftOutcome {
  success: boolean;
  /** The upgraded petal on success, else null. */
  produced: PetalItem | null;
  /** Inputs returned to the inventory after consuming CRAFT_COUNT. */
  returned: PetalItem[];
}

/**
 * Attempt to craft CRAFT_COUNT identical petals into one of the next rarity.
 * Pure: the caller removes CRAFT_COUNT items first, then applies the outcome.
 * RNG is injectable for deterministic testing.
 */
export function craft(defId: string, rarity: Rarity, rng: () => number = Math.random): CraftOutcome {
  const up = nextRarity(rarity);
  if (up === null) {
    // Max rarity: nothing to craft, give everything back.
    return { success: false, produced: null, returned: fill(defId, rarity, CRAFT_COUNT) };
  }

  const success = rng() < CRAFT_CHANCE[rarity];
  if (success) {
    return { success: true, produced: makeItem(defId, up), returned: [] };
  }
  // On failure, return a random 1..4 of the consumed petals.
  const span = CRAFT_FAIL_RETURN_MAX - CRAFT_FAIL_RETURN_MIN + 1;
  const kept = CRAFT_FAIL_RETURN_MIN + Math.floor(rng() * span);
  return { success: false, produced: null, returned: fill(defId, rarity, kept) };
}

function fill(defId: string, rarity: Rarity, n: number): PetalItem[] {
  const out: PetalItem[] = [];
  for (let i = 0; i < n; i++) out.push(makeItem(defId, rarity));
  return out;
}
