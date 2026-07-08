import type { PetalDef } from "./petals";
import type { MobDef } from "./mobs";
import { RARITY_MULT, MOB_HEALTH_MULT, type Rarity } from "./rarity";

export interface PetalStats {
  damage: number;
  health: number;
  reload: number;
  /** Scaled ability magnitude (heal/sec or poison dmg/sec). */
  abilityValue: number;
  /** Attraction (homing pull) this petal grants the flower; 0 if none. */
  attraction: number;
}

/** Attraction grows arithmetically per rarity tier (lentil: 0.6 / 1.0 / 1.4 / …). */
export const ATTRACTION_PER_RARITY = 0.4;

/**
 * Single source of truth for rarity scaling. Never compute the multiplier
 * anywhere else — add a stat here and every consumer stays consistent.
 */
export function petalStats(def: PetalDef, rarity: Rarity): PetalStats {
  const m = RARITY_MULT[rarity];
  return {
    damage: def.baseDamage * m,
    health: def.fixedHealth ? def.baseHealth : def.baseHealth * m,
    reload: def.reload, // reload does not scale with rarity
    abilityValue: (def.abilityValue ?? 0) * m,
    attraction: def.attraction ? def.attraction + ATTRACTION_PER_RARITY * rarity : 0,
  };
}

export interface MobStats {
  health: number;
  bodyDamage: number;
}

export function mobStats(def: MobDef, rarity: Rarity): MobStats {
  return {
    health: def.baseHealth * MOB_HEALTH_MULT[rarity],
    bodyDamage: def.bodyDamage * RARITY_MULT[rarity],
  };
}
