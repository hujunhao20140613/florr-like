import { describe, it, expect } from "vitest";
import { GARDEN, OCEAN, DESERT, JUNGLE, biomeAt } from "./biomes";
import { rollMobRarity, effectiveProfile, SPAWNABLE_MOBS } from "../systems/spawn";
import { MOBS } from "./mobs";
import { Rarity } from "./rarity";

describe("biome layout", () => {
  it("is a 2×2 grid: Garden top-left, Ocean right, Desert below, Jungle corner", () => {
    // Ocean is directly right of the Garden (shares the Garden's right edge).
    expect(OCEAN.x0).toBe(GARDEN.x1);
    expect(OCEAN.y0).toBe(GARDEN.y0);
    expect(OCEAN.y1).toBe(GARDEN.y1);
    // Desert is directly below the Garden (shares the Garden's bottom edge).
    expect(DESERT.y0).toBe(GARDEN.y1);
    expect(DESERT.x0).toBe(GARDEN.x0);
    expect(DESERT.x1).toBe(GARDEN.x1);
    // Jungle sits in the far corner (right of Desert, below Ocean).
    expect(JUNGLE.x0).toBe(DESERT.x1);
    expect(JUNGLE.y0).toBe(OCEAN.y1);
  });

  it("keeps Desert and Ocean diagonal — they share no edge", () => {
    // Their x-ranges and y-ranges never overlap simultaneously: only the single
    // corner point (Garden.x1, Garden.y1) is shared.
    const xOverlap = DESERT.x0 < OCEAN.x1 && OCEAN.x0 < DESERT.x1;
    const yOverlap = DESERT.y0 < OCEAN.y1 && OCEAN.y0 < DESERT.y1;
    expect(xOverlap && yOverlap).toBe(false);
  });

  it("the Jungle spawns the termite/wasp family", () => {
    const ids = Object.keys(JUNGLE.mobWeights);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(MOBS[id], id).toBeDefined();
  });

  it("selects a biome by its grid quadrant", () => {
    expect(biomeAt(0, 0)).toBe(GARDEN);
    expect(biomeAt(GARDEN.x1 + 1, 0)).toBe(OCEAN); // right of Garden
    expect(biomeAt(0, GARDEN.y1 + 1)).toBe(DESERT); // below Garden
    expect(biomeAt(GARDEN.x1 + 1, GARDEN.y1 + 1)).toBe(JUNGLE); // bottom-right
  });
});

describe("rollMobRarity", () => {
  it("only ever rolls Common..Epic (shared distribution for all biomes)", () => {
    for (let i = 0; i < 2000; i++) {
      const r = rollMobRarity();
      expect(r).toBeGreaterThanOrEqual(Rarity.Common);
      expect(r).toBeLessThanOrEqual(Rarity.Epic);
    }
  });

  it("Common dominates and higher tiers get progressively rarer", () => {
    const counts: Record<number, number> = {
      [Rarity.Common]: 0,
      [Rarity.Unusual]: 0,
      [Rarity.Rare]: 0,
      [Rarity.Epic]: 0,
    };
    const N = 20000;
    for (let i = 0; i < N; i++) counts[rollMobRarity()]++;
    expect(counts[Rarity.Common]).toBeGreaterThan(counts[Rarity.Unusual]);
    expect(counts[Rarity.Unusual]).toBeGreaterThan(counts[Rarity.Rare]);
    expect(counts[Rarity.Rare]).toBeGreaterThan(counts[Rarity.Epic]);
    // Common ~90%: allow a generous statistical band.
    expect(counts[Rarity.Common] / N).toBeGreaterThan(0.85);
    expect(counts[Rarity.Common] / N).toBeLessThan(0.95);
  });
});

describe("SPAWNABLE_MOBS (size-calibrated whitelist)", () => {
  it("only lists mobs that actually exist", () => {
    for (const id of SPAWNABLE_MOBS) expect(MOBS[id], id).toBeDefined();
  });

  it("keeps the Garden spawnable while other biomes are paused for now", () => {
    const hasSpawnable = (b: typeof GARDEN) =>
      Object.keys(b.mobWeights).some((id) => SPAWNABLE_MOBS.has(id));
    expect(hasSpawnable(GARDEN)).toBe(true);
    expect(hasSpawnable(OCEAN)).toBe(false);
    expect(hasSpawnable(DESERT)).toBe(false);
    expect(hasSpawnable(JUNGLE)).toBe(false);
  });
});

describe("effectiveProfile (friendly-at-low-rarity)", () => {
  it("keeps Common/Unusual bees and ladybugs friendly, neutral above", () => {
    for (const id of ["bee", "ladybug"]) {
      const def = MOBS[id];
      expect(effectiveProfile(def, Rarity.Common)).toBe("passive");
      expect(effectiveProfile(def, Rarity.Unusual)).toBe("passive");
      expect(effectiveProfile(def, Rarity.Rare)).toBe("neutral");
    }
  });

  it("sandstorm is always friendly (passive)", () => {
    expect(effectiveProfile(MOBS.sandstorm, Rarity.Common)).toBe("passive");
    expect(effectiveProfile(MOBS.sandstorm, Rarity.Epic)).toBe("passive");
  });

  it("aggressive mobs ignore rarity", () => {
    expect(effectiveProfile(MOBS.hornet, Rarity.Common)).toBe("aggressive");
  });
});
