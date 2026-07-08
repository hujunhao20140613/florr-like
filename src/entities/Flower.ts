import { Entity } from "./Entity";
import { Petal } from "./Petal";
import { Team, AttackMode, type Intent, NO_INTENT } from "../core/types";
import type { PetalItem } from "../game/items";
import { PETALS } from "../data/petals";
import type { AIController } from "../systems/ai";

/** Petal slots every flower starts with. Leveling up no longer grants slots —
 *  extra slots come only from the Loadout talent (see bonusSlots). */
export const BASE_SLOTS = 5;
/** Level-1 flower health. Each level multiplies the previous by 1.1, +10, floored. */
export const BASE_FLOWER_HEALTH = 110;

/** XP required to advance from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return Math.floor(10 * Math.pow(1.16, level - 1));
}

export function maxHealthForLevel(level: number): number {
  let hp = BASE_FLOWER_HEALTH;
  for (let l = 2; l <= level; l++) hp = Math.floor(hp * 1.1 + 10);
  return hp;
}

export class Flower extends Entity {
  readonly kind = "flower" as const;
  override team = Team.Flower;
  override radius = 25;

  name: string;
  isAI: boolean;
  ai: AIController | null = null;

  health: number;
  maxHealth: number;

  level = 1;
  xp = 0;

  /** Equipped petals, one per slot; null = empty slot. */
  loadout: (PetalItem | null)[];
  /** Live petals mirroring non-null loadout entries. Rebuilt on loadout change. */
  petals: Petal[] = [];

  /** Shared rotation angle for the whole petal ring. */
  petalRotation = 0;
  /** Smoothed orbit radius (transitions between normal/attack/defend). */
  orbitRadius = 60;

  intent: Intent = NO_INTENT;

  /** Hidden from the world render (used for the player during title/death). */
  hidden = false;
  /** Chinese display name of whatever last damaged this flower (for the death
   *  screen's "你死于 …"). */
  lastAttackerName = "";

  /** Seconds spent standing inside a portal (fires at PORTAL_DWELL). */
  portalTimer = 0;
  /** Visual tilt (radians) while caught in a portal's swirl — keeps the
   *  flower's underside facing the portal center; eases back to 0 outside. */
  renderAngle = 0;
  /** Post-teleport grace seconds: no damage, no mob aggro, portals locked. */
  invulnTimer = 0;

  /** Damage flash timer (seconds) for render feedback. */
  hurtFlash = 0;
  /** Countdown to respawn while dead (AI flowers revive; the player waits for R). */
  respawnTimer = 0;
  /** Counts down between body-contact damage ticks (see TICK). */
  bodyTickTimer = 0;

  /** Talent effects (player only; AI flowers keep the neutral defaults). */
  healthMult = 1;
  /** Flat rad/s added to the base petal rotation speed. */
  rotationBonus = 0;
  reloadSpeedMult = 1;
  bonusSlots = 0;

  /** Fired once per gained level in addXp; set on the player to award TP. */
  onLevelUp?: (level: number) => void;

  constructor(name: string, isAI: boolean) {
    super();
    this.name = name;
    this.isAI = isAI;
    this.level = 1;
    this.maxHealth = maxHealthForLevel(1);
    this.health = this.maxHealth;
    this.loadout = new Array(BASE_SLOTS).fill(null);
  }

  get slots(): number {
    return this.loadout.length;
  }

  /** Contact damage the flower body deals to mobs, per second. */
  get bodyDamage(): number {
    return 25 + (this.level - 1) * 12.5;
  }

  /** Rebuild live petals from loadout. Corruption is a non-orbiting modifier
   *  (it doesn't float), so it's excluded from the petal ring. */
  rebuildPetals(): void {
    const next: Petal[] = [];
    for (const item of this.loadout) {
      if (!item) continue;
      const def = PETALS[item.defId];
      if (def.corrupt) continue;
      next.push(new Petal(def, item.rarity));
    }
    this.petals = next;
  }

  /** True when a corruption petal is equipped: flower turns red and is a
   *  valid PvP attacker/target. */
  get corrupted(): boolean {
    return this.loadout.some((it) => it !== null && PETALS[it.defId].corrupt);
  }

  /** Grant XP, handling level-ups (more health only — slots don't scale with
   *  level; they come from BASE_SLOTS + the Loadout talent). */
  addXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      const newMax = Math.floor(maxHealthForLevel(this.level) * this.healthMult);
      this.health += newMax - this.maxHealth; // heal by the gained amount
      this.maxHealth = newMax;
      this.onLevelUp?.(this.level);
    }
  }

  isAttacking(): boolean {
    return this.intent.mode === AttackMode.Attack;
  }
  isDefending(): boolean {
    return this.intent.mode === AttackMode.Defend;
  }
}
