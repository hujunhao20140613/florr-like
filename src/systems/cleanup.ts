import type { World } from "../core/World";

/** Age out loot and remove dead/expired entities. */
export function cleanupSystem(world: World, dt: number): void {
  for (const l of world.loot) {
    if (l.spawnLock > 0) l.spawnLock -= dt;
    l.ttl -= dt;
    if (l.ttl <= 0) l.dead = true;
  }

  world.flowers = world.flowers.filter((f) => !f.dead || f === world.player);
  world.mobs = world.mobs.filter((m) => !m.dead);
  world.loot = world.loot.filter((l) => !l.dead);
}
