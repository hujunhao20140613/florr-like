import { Rarity } from "../data/rarity";
import { maxHealthForLevel, BASE_SLOTS, type Flower } from "../entities/Flower";
import { ROT_SPEED as BASE_ROTATION } from "../systems/orbit";

export type TalentId = "health" | "rotation" | "reload" | "loadout";

/**
 * A talent level runs 0..maxLevel: 0 = not invested (grey, no effect), 1..N map
 * to the rarities Common, Unusual, … up to `maxLevel` (some talents cap at
 * Legendary, i.e. level 5). `values[level]` is the effect at that quality;
 * index 0 is always the no-effect baseline.
 */
export interface TalentDef {
  id: TalentId;
  /** Chinese display name. */
  name: string;
  /** Short effect label (what the number describes). */
  stat: string;
  /** Highest reachable level (5 = Legendary, 7 = Ultra). */
  maxLevel: number;
  /** Effect value per invested quality; length maxLevel+1, index 0 = baseline. */
  values: number[];
  /** Render a value as a human string. */
  fmt: (v: number) => string;
}

/** TP cost to raise any talent *to* `level` (index by target level, 1..7). */
export const UPGRADE_COST = [0, 1, 2, 3, 4, 5, 6, 7];

/** Health multiplies by 1.15 per quality (compounding), shown as a percent. */
const HEALTH_VALUES = Array.from({ length: 8 }, (_, i) => Math.pow(1.15, i));
/** Petal rotation gains a flat +0.6 rad/s per quality, capped at Legendary. */
const ROTATION_VALUES = Array.from({ length: 6 }, (_, i) => +(0.6 * i).toFixed(4));
/** Reload-time reduction per quality (given explicitly). */
const RELOAD_VALUES = [0, 0.1, 0.19, 0.271, 0.3439, 0.4751, 0.5801, 0.6641];
/** Extra petal slots per quality, capped at Legendary. */
const LOADOUT_VALUES = [0, 1, 2, 3, 4, 5];

export const TALENTS: TalentDef[] = [
  {
    id: "health",
    name: "Health",
    stat: "Max Health",
    maxLevel: 7, // Ultra
    values: HEALTH_VALUES,
    fmt: (v) => `+${((v - 1) * 100).toFixed(2)}%`,
  },
  {
    id: "rotation",
    name: "Petal Rotation",
    stat: "Rotation",
    maxLevel: 5, // Legendary
    values: ROTATION_VALUES,
    fmt: (v) => `${(BASE_ROTATION + v).toFixed(1)} rad/s`,
  },
  {
    id: "reload",
    name: "Reload",
    stat: "Reload Time",
    maxLevel: 7, // Ultra
    values: RELOAD_VALUES,
    fmt: (v) => `-${(v * 100).toFixed(2)}%`,
  },
  {
    id: "loadout",
    name: "Loadout",
    stat: "Extra Slots",
    maxLevel: 5, // Legendary
    values: LOADOUT_VALUES,
    fmt: (v) => `+${v}`,
  },
];

const TALENT_BY_ID: Record<TalentId, TalentDef> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t]),
) as Record<TalentId, TalentDef>;

export interface TalentState {
  /** Unspent talent points. */
  points: number;
  /** Current invested level per talent (0..maxLevel). */
  levels: Record<TalentId, number>;
}

/** Player-only progression (there is a single local player). */
export const talentState: TalentState = {
  points: 0,
  levels: { health: 0, rotation: 0, reload: 0, loadout: 0 },
};

/**
 * TP gained on reaching `level`: +1 normally, +2 on multiples of 5, +10 on
 * multiples of 10 (10 takes precedence over 5).
 */
export function awardTalentPoints(level: number): void {
  let tp = 1;
  if (level % 10 === 0) tp = 10;
  else if (level % 5 === 0) tp = 2;
  talentState.points += tp;
}

/** The rarity a talent currently sits at, or null when not invested. */
export function talentRarity(id: TalentId): Rarity | null {
  const lvl = talentState.levels[id];
  return lvl >= 1 ? ((lvl - 1) as Rarity) : null;
}

/** Current effect value for a talent (baseline when not invested). */
export function talentValue(id: TalentId): number {
  return TALENT_BY_ID[id].values[talentState.levels[id]];
}

/** Effect value one quality higher, or null when already maxed. */
export function talentNextValue(id: TalentId): number | null {
  const def = TALENT_BY_ID[id];
  const lvl = talentState.levels[id];
  return lvl >= def.maxLevel ? null : def.values[lvl + 1];
}

export function canUpgrade(id: TalentId): boolean {
  const def = TALENT_BY_ID[id];
  const lvl = talentState.levels[id];
  return lvl < def.maxLevel && talentState.points >= UPGRADE_COST[lvl + 1];
}

/**
 * Total TP to jump a talent from its current level up to `target` (0 when the
 * target is already owned). Used for skip-level upgrades: clicking a distant
 * node pays for every quality along the path.
 */
export function costToLevel(id: TalentId, target: number): number {
  const cur = talentState.levels[id];
  let sum = 0;
  for (let l = cur + 1; l <= target; l++) sum += UPGRADE_COST[l];
  return sum;
}

export function canUpgradeTo(id: TalentId, target: number): boolean {
  const def = TALENT_BY_ID[id];
  const cur = talentState.levels[id];
  return target > cur && target <= def.maxLevel && talentState.points >= costToLevel(id, target);
}

/**
 * Recompute the four talent effects on the player flower, then adjust derived
 * max health (healing by the gain) and grow the loadout to fit any extra petal
 * slots. Safe to call any time; talents never decrease.
 */
export function applyTalents(flower: Flower): void {
  flower.healthMult = talentValue("health"); // 1.15^level (1 at level 0)
  flower.rotationBonus = talentValue("rotation"); // flat rad/s
  flower.reloadSpeedMult = 1 / (1 - talentValue("reload")); // reload runs faster
  flower.bonusSlots = talentValue("loadout");

  const newMax = Math.floor(maxHealthForLevel(flower.level) * flower.healthMult);
  const gain = newMax - flower.maxHealth;
  flower.maxHealth = newMax;
  if (gain > 0) flower.health = Math.min(newMax, flower.health + gain);

  const want = BASE_SLOTS + flower.bonusSlots;
  while (flower.loadout.length < want) flower.loadout.push(null);
}

/** Spend TP to raise a talent one quality and re-apply effects. */
export function upgradeTalent(id: TalentId, flower: Flower): boolean {
  return upgradeTalentTo(id, talentState.levels[id] + 1, flower);
}

/**
 * Spend the whole-path TP to raise a talent up to `target` (skip-level) and
 * re-apply effects. No-op unless the target is reachable and affordable.
 */
export function upgradeTalentTo(id: TalentId, target: number, flower: Flower): boolean {
  if (!canUpgradeTo(id, target)) return false;
  talentState.points -= costToLevel(id, target);
  talentState.levels[id] = target;
  applyTalents(flower);
  return true;
}
