import type { World } from "../core/World";
import { WORLD_MIN_X, WORLD_MAX_X, WORLD_MIN_Y, WORLD_MAX_Y } from "../core/World";
import { biomeAt } from "../data/biomes";
import { portalAt } from "../data/portals";
import { normalize, clamp, approach } from "../core/math";

export const FLOWER_SPEED = 250;
const FLOWER_ACCEL = 12;
const LOOT_FRICTION = 6;

/** Keep entities inside the rectangular world bounds. */
function clampToWorld(e: { x: number; y: number; radius: number }): void {
  e.x = clamp(e.x, WORLD_MIN_X + e.radius, WORLD_MAX_X - e.radius);
  e.y = clamp(e.y, WORLD_MIN_Y + e.radius, WORLD_MAX_Y - e.radius);
}

export function movementSystem(world: World, dt: number): void {
  for (const f of world.flowers) {
    if (f.dead) continue;
    // Clamp against the biome the flower starts the frame in, so it can't
    // step across a border within a single frame.
    const b = biomeAt(f.x, f.y);
    let dir = normalize(f.intent.moveDir);
    // While charging a portal, only an outward push (an escape attempt)
    // drives the flower. Anything else — cursor parked inside the portal
    // would otherwise pin the flower in place — yields to the swirl, so the
    // carried orbit runs at the portal's full spin speed (see portalSystem).
    if (f.portalTimer > 0 && (dir.x !== 0 || dir.y !== 0)) {
      const p = portalAt(f.x, f.y);
      if (p) {
        const dx = f.x - p.x;
        const dy = f.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-3 && (dir.x * dx + dir.y * dy) / d < 0.2) dir = { x: 0, y: 0 };
      }
    }
    const targetVx = dir.x * FLOWER_SPEED;
    const targetVy = dir.y * FLOWER_SPEED;
    f.vx = approach(f.vx, targetVx, FLOWER_ACCEL, dt);
    f.vy = approach(f.vy, targetVy, FLOWER_ACCEL, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.x = clamp(f.x, b.x0 + f.radius, b.x1 - f.radius);
    f.y = clamp(f.y, b.y0 + f.radius, b.y1 - f.radius);
  }

  // Mob velocity is owned by the AI system; movement just integrates position.
  // Mobs are confined to their home biome by invisible zone walls.
  for (const m of world.mobs) {
    if (m.dead) continue;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const b = m.homeBiome;
    if (b) {
      m.x = clamp(m.x, b.x0 + m.radius, b.x1 - m.radius);
      m.y = clamp(m.y, b.y0 + m.radius, b.y1 - m.radius);
    } else {
      clampToWorld(m);
    }
  }

  for (const l of world.loot) {
    if (l.dead) continue;
    // Loot can't skid across a zone border (it would be invisible there);
    // like flowers, clamp against the biome it starts the frame in.
    const b = biomeAt(l.x, l.y);
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.vx = approach(l.vx, 0, LOOT_FRICTION, dt);
    l.vy = approach(l.vy, 0, LOOT_FRICTION, dt);
    l.x = clamp(l.x, b.x0 + l.radius, b.x1 - l.radius);
    l.y = clamp(l.y, b.y0 + l.radius, b.y1 - l.radius);
  }
}
