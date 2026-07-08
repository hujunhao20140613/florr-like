import { describe, it, expect } from "vitest";
import { rawDropChance, capDistribution, dropDistribution } from "./loot";
import { Rarity } from "../data/rarity";

const base = 0.2; // e.g. ladybug rose / light base chance

describe("rawDropChance", () => {
  it("uses the base chance for a Common mob's Common petal", () => {
    expect(rawDropChance(base, Rarity.Common, Rarity.Common)).toBeCloseTo(0.2);
  });

  it("can't drop a petal rarer than the (capped) mob", () => {
    expect(rawDropChance(base, Rarity.Common, Rarity.Unusual)).toBe(0);
  });

  it("matches the Unusual example: ×2.5 same tier, ×0.5 one tier up", () => {
    expect(rawDropChance(base, Rarity.Unusual, Rarity.Common)).toBeCloseTo(0.5);
    expect(rawDropChance(base, Rarity.Unusual, Rarity.Unusual)).toBeCloseTo(0.1);
  });

  it("is uncapped — each mob scales to its own rarity", () => {
    // Epic mob (tier 3): Common ×2.5^3, can drop up to Epic, nothing above.
    expect(rawDropChance(base, Rarity.Epic, Rarity.Common)).toBeCloseTo(0.2 * 2.5 ** 3);
    expect(rawDropChance(base, Rarity.Epic, Rarity.Epic)).toBeCloseTo(0.2 * 0.5 ** 3);
    expect(rawDropChance(base, Rarity.Epic, Rarity.Legendary)).toBe(0);
    // Mythic mob (tier 5) can drop a Mythic petal.
    expect(rawDropChance(base, Rarity.Mythic, Rarity.Mythic)).toBeCloseTo(0.2 * 0.5 ** 5);
  });

  it("does not clamp an individual weight (capping happens on the sum)", () => {
    expect(rawDropChance(0.5, Rarity.Unusual, Rarity.Common)).toBeCloseTo(1.25);
  });
});

describe("capDistribution", () => {
  it("leaves a sub-100% distribution untouched", () => {
    expect(capDistribution([0.5, 0.1])).toEqual([0.5, 0.1]);
  });

  it("trims from the lowest rarity up to total 100% (the spec example)", () => {
    // c50 un30 r20 e20 l10 = 130% → reduce Common to 20%.
    const out = capDistribution([0.5, 0.3, 0.2, 0.2, 0.1]);
    expect(out[0]).toBeCloseTo(0.2);
    expect(out.slice(1)).toEqual([0.3, 0.2, 0.2, 0.1]);
    expect(out.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it("spills into the next-lowest rarity when the lowest hits zero", () => {
    // 0.2 + 1.5 = 170% → Common→0 (−0.2), then trim 0.5 off Unusual → 1.0.
    expect(capDistribution([0.2, 1.5])).toEqual([0, 1.0]);
  });
});

describe("dropDistribution", () => {
  it("aggregates an over-100% petal into a guaranteed single drop", () => {
    // poison base 0.5 from an Unusual mob: raw [1.25, 0.25] → [0.75, 0.25].
    const d = dropDistribution(0.5, Rarity.Unusual);
    expect(d[0]).toBeCloseTo(0.75);
    expect(d[1]).toBeCloseTo(0.25);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
});
