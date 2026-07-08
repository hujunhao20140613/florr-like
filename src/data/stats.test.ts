import { describe, it, expect } from "vitest";
import { petalStats, mobStats } from "./stats";
import { PETALS, type PetalDef } from "./petals";
import { MOBS } from "./mobs";
import { Rarity, RARITY_MULT, MOB_HEALTH_MULT } from "./rarity";

describe("petalStats", () => {
  it("scales damage and health by the rarity multiplier", () => {
    const def = PETALS.basic;
    const s = petalStats(def, Rarity.Rare);
    expect(s.damage).toBeCloseTo(def.baseDamage * RARITY_MULT[Rarity.Rare]);
    expect(s.health).toBeCloseTo(def.baseHealth * RARITY_MULT[Rarity.Rare]);
  });

  it("does not scale reload with rarity", () => {
    const def = PETALS.basic;
    expect(petalStats(def, Rarity.Mythic).reload).toBe(def.reload);
  });

  it("scales an ability value (e.g. heal) by rarity", () => {
    const healer: PetalDef = {
      id: "fx", name: "Fx", baseDamage: 5, baseHealth: 5, reload: 3, radius: 8,
      ability: "heal", abilityValue: 7.5, color: "#fff",
    };
    const s = petalStats(healer, Rarity.Unusual);
    expect(s.abilityValue).toBeCloseTo(7.5 * RARITY_MULT[Rarity.Unusual]);
  });

  it("grows attraction arithmetically per tier (0.6/1.0/1.4)", () => {
    const puller: PetalDef = {
      id: "fx", name: "Fx", baseDamage: 5, baseHealth: 5, reload: 2.5, radius: 8,
      attraction: 0.6, color: "#fff",
    };
    expect(petalStats(puller, Rarity.Common).attraction).toBeCloseTo(0.6);
    expect(petalStats(puller, Rarity.Unusual).attraction).toBeCloseTo(1.0);
    expect(petalStats(puller, Rarity.Rare).attraction).toBeCloseTo(1.4);
    // Petals without attraction report 0.
    expect(petalStats(PETALS.basic, Rarity.Mythic).attraction).toBe(0);
  });

  it("scales damage but keeps fixedHealth durability constant across rarity", () => {
    const glassCannon: PetalDef = {
      id: "fx", name: "Fx", baseDamage: 100, baseHealth: 1, reload: 7, radius: 6,
      fixedHealth: true, color: "#fff",
    };
    const common = petalStats(glassCannon, Rarity.Common);
    const mythic = petalStats(glassCannon, Rarity.Mythic);
    // Damage scales with rarity.
    expect(mythic.damage).toBeCloseTo(100 * RARITY_MULT[Rarity.Mythic]);
    // Durability stays fixed.
    expect(common.health).toBe(1);
    expect(mythic.health).toBe(1);
  });
});

describe("mobStats", () => {
  it("scales health on the steep MOB_HEALTH_MULT curve", () => {
    const def = MOBS.ladybug;
    expect(mobStats(def, Rarity.Rare).health).toBeCloseTo(def.baseHealth * MOB_HEALTH_MULT[Rarity.Rare]);
    expect(mobStats(def, Rarity.Mythic).health).toBeCloseTo(def.baseHealth * 3159);
  });

  it("scales body damage on the petal RARITY_MULT curve", () => {
    const def = MOBS.ladybug;
    expect(mobStats(def, Rarity.Rare).bodyDamage).toBeCloseTo(def.bodyDamage * RARITY_MULT[Rarity.Rare]);
  });
});
