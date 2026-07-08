import { Flower } from "../entities/Flower";
import { Mob } from "../entities/Mob";
import { Loot } from "../entities/Loot";
import { Missile } from "../entities/Missile";
import { SpatialGrid } from "./SpatialGrid";
import type { Entity } from "../entities/Entity";

import { movementSystem } from "../systems/movement";
import { orbitSystem } from "../systems/orbit";
import { collisionSystem } from "../systems/collision";
import { petalReloadSystem } from "../systems/petalReload";
import { abilitySystem } from "../systems/combat";
import { aiSystem } from "../systems/ai";
import { spawnSystem, type Spawner } from "../systems/spawn";
import { difficultySystem } from "../systems/difficulty";
import { projectileSystem } from "../systems/projectile";
import { portalSystem } from "../systems/portal";
import { cleanupSystem } from "../systems/cleanup";

export interface WorldEvents {
  onPlayerDeath?: (player: Flower) => void;
  onPickup?: (item: import("../game/items").PetalItem) => void;
}

// The world is three adjacent rectangular biome zones laid out left→right.
export { WORLD_MIN_X, WORLD_MAX_X, WORLD_MIN_Y, WORLD_MAX_Y } from "../data/biomes";

/** Seconds a floating damage number lives. */
export const FLOATER_TTL = 0.8;

export class World {
  flowers: Flower[] = [];
  mobs: Mob[] = [];
  loot: Loot[] = [];
  projectiles: Missile[] = [];

  /** The human-controlled flower. */
  player!: Flower;

  /** Grid of combat targets (mobs) that petals and bodies test against. */
  mobGrid = new SpatialGrid<Mob>(128);
  /** Grid of flowers, queried by mobs for body contact. */
  flowerGrid = new SpatialGrid<Flower>(128);

  spawner!: Spawner;
  events: WorldEvents = {};
  time = 0;
  /** Player's defeated-mob tally for the bestiary, keyed by `${mobId}|${rarity}`. */
  kills = new Map<string, number>();
  /** Rising damage numbers (only spawned while 显示伤害数值 is on). */
  floaters: { x: number; y: number; age: number; value: number }[] = [];
  /** Countdown to the next AI-flower petal upgrade (see difficultySystem). */
  aiUpgradeTimer = 0;

  add(e: Entity): void {
    if (e instanceof Flower) this.flowers.push(e);
    else if (e instanceof Mob) this.mobs.push(e);
    else if (e instanceof Loot) this.loot.push(e);
    else if (e instanceof Missile) this.projectiles.push(e);
  }

  /** True if any living flower has corruption equipped (enables PvP). */
  anyCorrupted(): boolean {
    return this.flowers.some((f) => !f.dead && f.corrupted);
  }

  update(dt: number): void {
    this.time += dt;

    aiSystem(this, dt);
    movementSystem(this, dt);
    // Portals teleport after movement settles, so the grids below index the
    // player's post-teleport position.
    portalSystem(this, dt);

    // Rebuild grids before orbit so petal homing can query live mob positions.
    this.mobGrid.rebuild(this.mobs);
    this.flowerGrid.rebuild(this.flowers);

    orbitSystem(this, dt);
    collisionSystem(this, dt);
    projectileSystem(this, dt);
    petalReloadSystem(this, dt);
    abilitySystem(this, dt);
    spawnSystem(this, dt);
    difficultySystem(this, dt);
    cleanupSystem(this, dt);

    // Float damage numbers upward and age them out.
    if (this.floaters.length) {
      for (const f of this.floaters) {
        f.age += dt;
        f.y -= 30 * dt;
      }
      this.floaters = this.floaters.filter((f) => f.age < FLOATER_TTL);
    }
  }
}
