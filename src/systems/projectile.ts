import type { World } from "../core/World";
import type { Flower } from "../entities/Flower";
import { biomeAt } from "../data/biomes";
import { dist2 } from "../core/math";
import { damageFlower } from "./collision";

const FLOWER_PAD = 26;

/**
 * Moves missiles, ages them out, and resolves missile→flower hits. Missiles
 * pass through walls and mobs (no arena clamp); petals shoot them down in the
 * collision system. A missile deals its damage once and is destroyed on impact.
 */
export function projectileSystem(world: World, dt: number): void {
  const scratch: Flower[] = [];

  for (const m of world.projectiles) {
    if (m.dead) continue;
    // Zone borders are impassable: a missile that crosses one fizzles there
    // (it would otherwise hit flowers invisibly from the hidden biome).
    const biome = biomeAt(m.x, m.y);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.ttl -= dt;
    if (m.hurtFlash > 0) m.hurtFlash -= dt;
    if (m.ttl <= 0 || biomeAt(m.x, m.y) !== biome) {
      m.dead = true;
      continue;
    }

    world.flowerGrid.query(m.x, m.y, m.radius + FLOWER_PAD, scratch);
    for (const f of scratch) {
      if (f.dead) continue;
      if (f.invulnTimer > 0) continue; // missiles pass through the ghost
      const rr = m.radius + f.radius;
      if (dist2(m.x, m.y, f.x, f.y) > rr * rr) continue;
      damageFlower(world, f, m.damage, m.ownerName);
      m.dead = true;
      break;
    }
  }

  if (world.projectiles.some((m) => m.dead)) {
    world.projectiles = world.projectiles.filter((m) => !m.dead);
  }
}
