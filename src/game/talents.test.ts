import { describe, it, expect, beforeEach } from "vitest";
import {
  talentState,
  awardTalentPoints,
  canUpgrade,
  upgradeTalent,
  costToLevel,
  canUpgradeTo,
  upgradeTalentTo,
  talentValue,
  talentRarity,
  applyTalents,
  TALENTS,
  UPGRADE_COST,
  type TalentId,
} from "./talents";
import { Flower, maxHealthForLevel, BASE_SLOTS } from "../entities/Flower";
import { Rarity } from "../data/rarity";

const maxLevelOf = (id: TalentId) => TALENTS.find((t) => t.id === id)!.maxLevel;

function reset(): void {
  talentState.points = 0;
  for (const t of TALENTS) talentState.levels[t.id] = 0;
}

describe("awardTalentPoints", () => {
  beforeEach(reset);

  it("grants +1 on an ordinary level", () => {
    awardTalentPoints(3);
    expect(talentState.points).toBe(1);
  });

  it("grants +2 on multiples of 5 (but not 10)", () => {
    awardTalentPoints(5);
    awardTalentPoints(75);
    expect(talentState.points).toBe(4);
  });

  it("grants +10 on multiples of 10 (10 wins over 5)", () => {
    awardTalentPoints(10);
    awardTalentPoints(150);
    expect(talentState.points).toBe(20);
  });
});

describe("upgradeTalent", () => {
  beforeEach(reset);

  it("refuses when there aren't enough points", () => {
    const f = new Flower("t", false);
    expect(canUpgrade("health")).toBe(false);
    expect(upgradeTalent("health", f)).toBe(false);
    expect(talentState.levels.health).toBe(0);
  });

  it("spends cost == target level and reaches Ultra for health", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    for (let lvl = 1; lvl <= maxLevelOf("health"); lvl++) {
      const before = talentState.points;
      expect(upgradeTalent("health", f)).toBe(true);
      expect(talentState.points).toBe(before - UPGRADE_COST[lvl]);
      expect(talentState.levels.health).toBe(lvl);
    }
    expect(talentRarity("health")).toBe(Rarity.Ultra);
    expect(canUpgrade("health")).toBe(false);
  });

  it("skip-levels by paying the whole path cost at once", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    // Jump straight to Legendary (level 5): pays UPGRADE_COST[2..5] on top of… nothing.
    // From level 0 → 5 pays cost[1]+cost[2]+cost[3]+cost[4]+cost[5] = 1+2+3+4+5 = 15.
    const expected = UPGRADE_COST.slice(1, 6).reduce((a, b) => a + b, 0);
    expect(costToLevel("health", 5)).toBe(expected);
    expect(canUpgradeTo("health", 5)).toBe(true);
    expect(upgradeTalentTo("health", 5, f)).toBe(true);
    expect(talentState.levels.health).toBe(5);
    expect(talentState.points).toBe(100 - expected);
  });

  it("refuses a skip-level jump that can't be fully afforded", () => {
    const f = new Flower("t", false);
    talentState.points = 5; // not enough for the 15 needed to reach level 5
    expect(canUpgradeTo("health", 5)).toBe(false);
    expect(upgradeTalentTo("health", 5, f)).toBe(false);
    expect(talentState.levels.health).toBe(0);
    expect(talentState.points).toBe(5);
  });

  it("costs nothing and refuses jumping to an already-owned level", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    upgradeTalentTo("health", 3, f);
    expect(costToLevel("health", 2)).toBe(0);
    expect(canUpgradeTo("health", 2)).toBe(false);
  });

  it("caps rotation and loadout at Legendary", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    for (let i = 0; i < 9; i++) {
      upgradeTalent("rotation", f);
      upgradeTalent("loadout", f);
    }
    expect(talentState.levels.rotation).toBe(5);
    expect(talentState.levels.loadout).toBe(5);
    expect(talentRarity("rotation")).toBe(Rarity.Legendary);
    expect(maxLevelOf("rotation")).toBe(5);
  });
});

describe("applyTalents effects on the player flower", () => {
  beforeEach(reset);

  it("compounds max health by ×1.15 per quality and heals by the gain", () => {
    const f = new Flower("t", false);
    const base = maxHealthForLevel(f.level);
    talentState.points = 100;
    upgradeTalent("health", f);
    upgradeTalent("health", f); // 1.15^2 = 1.3225
    expect(f.healthMult).toBeCloseTo(Math.pow(1.15, 2));
    expect(f.maxHealth).toBe(Math.floor(base * Math.pow(1.15, 2)));
    expect(talentValue("health")).toBeCloseTo(1.3225);
  });

  it("adds a flat +0.6 rad/s per rotation quality", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    upgradeTalent("rotation", f);
    expect(f.rotationBonus).toBeCloseTo(0.6);
    upgradeTalent("rotation", f);
    expect(f.rotationBonus).toBeCloseTo(1.2);
  });

  it("turns the reload reduction into a >1 speed multiplier", () => {
    const f = new Flower("t", false);
    talentState.points = 100;
    upgradeTalent("reload", f); // -10% time
    expect(f.reloadSpeedMult).toBeCloseTo(1 / (1 - 0.1));
  });

  it("adds one petal slot per loadout quality", () => {
    const f = new Flower("t", false);
    const baseSlots = BASE_SLOTS;
    talentState.points = 100;
    upgradeTalent("loadout", f);
    upgradeTalent("loadout", f);
    expect(f.bonusSlots).toBe(2);
    expect(f.loadout.length).toBe(baseSlots + 2);
  });

  it("leaves AI flowers at neutral defaults", () => {
    const ai = new Flower("guest", true);
    applyTalents(new Flower("player", false)); // only touches the passed flower
    expect(ai.healthMult).toBe(1);
    expect(ai.rotationBonus).toBe(0);
    expect(ai.reloadSpeedMult).toBe(1);
    expect(ai.bonusSlots).toBe(0);
  });
});
