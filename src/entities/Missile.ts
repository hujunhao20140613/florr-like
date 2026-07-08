import { Entity } from "./Entity";
import { Team } from "../core/types";

/**
 * A hornet's missile: a ranged projectile with its own HP. Petals can shoot it
 * down (only the missile takes the damage); on contact with a flower it deals
 * its damage and is destroyed. Passes through walls and mobs.
 */
export class Missile extends Entity {
  readonly kind = "missile" as const;
  override team = Team.Mob;

  damage: number;
  health: number;
  maxHealth: number;
  /** Facing angle, for rendering (points along velocity). */
  angle: number;
  ttl: number;
  hurtFlash = 0;
  /** Projectile look (set from the firing mob's MissileDef.art). */
  art: "bullet" | "triangle" | "hornet" = "bullet";
  /** Chinese name of the mob that fired this, for the death screen. */
  ownerName = "";

  constructor(damage: number, health: number, radius: number, angle: number, ttl = 3) {
    super();
    this.damage = damage;
    this.health = health;
    this.maxHealth = health;
    this.radius = radius;
    this.angle = angle;
    this.ttl = ttl;
  }
}
