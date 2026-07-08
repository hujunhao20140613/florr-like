import type { PetalDef } from "../data/petals";
import type { Rarity } from "../data/rarity";
import { petalStats, type PetalStats } from "../data/stats";

export enum PetalState {
  Orbiting = "orbiting",
  Broken = "broken",
}

/**
 * A live petal owned by a flower. Not an Entity — it has no independent
 * movement; its world position is derived each frame by the orbit system.
 */
export class Petal {
  def: PetalDef;
  rarity: Rarity;
  stats: PetalStats;

  state = PetalState.Orbiting;
  /** Remaining durability; each strike spends some, breaking at zero. */
  health: number;
  reloadTimer = 0;
  /** Counts down between strikes to pace the 0.2s hit tick (see TICK). */
  attackTimer = 0;
  /** Seconds spent orbiting since last regrow (drives the rose heal charge). */
  orbitTime = 0;

  /** World position, written by the orbit system, read by collision/render. */
  x = 0;
  y = 0;
  radius: number;

  constructor(def: PetalDef, rarity: Rarity) {
    this.def = def;
    this.rarity = rarity;
    this.stats = petalStats(def, rarity);
    this.health = this.stats.health;
    this.radius = def.radius;
  }

  break(): void {
    if (this.state === PetalState.Broken) return;
    this.state = PetalState.Broken;
    this.reloadTimer = this.stats.reload;
    this.health = 0;
    this.orbitTime = 0;
  }

  regrow(): void {
    this.state = PetalState.Orbiting;
    this.health = this.stats.health;
    this.reloadTimer = 0;
    this.attackTimer = 0;
    this.orbitTime = 0;
  }

  get active(): boolean {
    return this.state === PetalState.Orbiting;
  }
}
