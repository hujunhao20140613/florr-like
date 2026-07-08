import { describe, it, expect } from "vitest";
import {
  craft,
  CRAFT_COUNT,
  CRAFT_FAIL_RETURN_MIN,
  CRAFT_FAIL_RETURN_MAX,
  CRAFT_CHANCE,
} from "./crafting";
import { Rarity } from "../data/rarity";

/** Build an rng that yields the given values in order, then repeats the last. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe("craft", () => {
  it("succeeds when rng rolls under the rarity's chance", () => {
    const out = craft("basic", Rarity.Common, () => CRAFT_CHANCE[Rarity.Common] - 0.01);
    expect(out.success).toBe(true);
    expect(out.produced).toEqual({ defId: "basic", rarity: Rarity.Unusual });
    expect(out.returned).toHaveLength(0);
  });

  it("fails when rng rolls at/above the chance and returns a random 1..4 inputs", () => {
    // First roll fails the success check; second roll (0.5) picks the return count.
    const out = craft("basic", Rarity.Common, seq(CRAFT_CHANCE[Rarity.Common] + 0.01, 0.5));
    expect(out.success).toBe(false);
    expect(out.produced).toBeNull();
    expect(out.returned.length).toBeGreaterThanOrEqual(CRAFT_FAIL_RETURN_MIN);
    expect(out.returned.length).toBeLessThanOrEqual(CRAFT_FAIL_RETURN_MAX);
    for (const it of out.returned) {
      expect(it).toEqual({ defId: "basic", rarity: Rarity.Common });
    }
  });

  it("returns the full 1..4 range across the rng spectrum", () => {
    const fail = CRAFT_CHANCE[Rarity.Common] + 0.01;
    const lengths = [0, 0.25, 0.5, 0.99].map(
      (r) => craft("basic", Rarity.Common, seq(fail, r)).returned.length,
    );
    expect(Math.min(...lengths)).toBe(CRAFT_FAIL_RETURN_MIN);
    expect(Math.max(...lengths)).toBe(CRAFT_FAIL_RETURN_MAX);
  });

  it("cannot craft past the max rarity (Ultra) and returns everything", () => {
    const out = craft("basic", Rarity.Ultra, () => 0);
    expect(out.success).toBe(false);
    expect(out.produced).toBeNull();
    expect(out.returned).toHaveLength(CRAFT_COUNT);
  });

  it("advances exactly one rarity tier on success", () => {
    const out = craft("basic", Rarity.Rare, () => 0);
    expect(out.produced?.rarity).toBe(Rarity.Epic);
  });
});
