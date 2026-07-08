import { Entity } from "./Entity";
import { Team } from "../core/types";
import type { MobDef } from "../data/mobs";
import type { BiomeDef } from "../data/biomes";
import { mobStats } from "../data/stats";
import { MOB_SIZE_MULT, type Rarity } from "../data/rarity";
import type { AIController } from "../systems/ai";

export class Mob extends Entity {
  readonly kind = "mob" as const;
  override team = Team.Mob;

  def: MobDef;
  rarity: Rarity;
  health: number;
  maxHealth: number;
  bodyDamage: number;
  ai: AIController;

  /** Active poison: damage/sec and remaining seconds. */
  poisonDps = 0;
  poisonTimer = 0;

  hurtFlash = 0;
  /** Damage accumulated since the last floating-number was emitted, and the
   *  cooldown before the next one (see the 显示伤害数值 setting). */
  pendingDmg = 0;
  floaterCd = 0;
  /** Seconds of remaining "anger" after being attacked (neutral mobs retaliate
   *  while this is > 0). */
  provokeTimer = 0;
  /** Wander heading, used by AI. */
  heading = 0;
  /** Accumulated self-rotation angle (for mobs with def.spin). */
  spinAngle = 0;
  /** Biome this mob spawned in; it's confined here by invisible zone walls. */
  homeBiome: BiomeDef | null = null;
  /** Countdown to the next missile shot (ranged mobs only). */
  fireTimer = 0;
  /** While >0, the mob is turned 180° (tail to target) just after firing. */
  fireFlip = 0;

  constructor(def: MobDef, rarity: Rarity, ai: AIController) {
    super();
    this.def = def;
    this.rarity = rarity;
    this.radius = def.radius * MOB_SIZE_MULT[rarity];
    const s = mobStats(def, rarity);
    this.health = s.health;
    this.maxHealth = s.health;
    this.bodyDamage = s.bodyDamage;
    this.ai = ai;
  }
}
