import type { World } from "../core/World";
import {
  portalAt,
  portalById,
  PORTAL_CORE,
  PORTAL_DWELL,
  PORTAL_INVULN,
  PORTAL_SPIN,
  PORTAL_PULL,
} from "../data/portals";
import { approach } from "../core/math";

/**
 * Player-only portal travel: stand inside a portal for PORTAL_DWELL seconds to
 * be teleported to its paired portal in the adjacent zone, arriving with
 * PORTAL_INVULN seconds of grace (no damage, no mob aggro, portals locked so
 * the arrival portal can't immediately bounce the player back).
 *
 * While inside, the swirl drags the flower: carried clockwise around the
 * center at the portal's spin speed and gently pulled inward (edge to center
 * in 3s) — weak enough that walking out always escapes. The flower also tilts
 * so its underside faces the portal center, easing upright after leaving.
 */
export function portalSystem(world: World, dt: number): void {
  const f = world.player;
  if (!f) return;

  if (f.invulnTimer > 0) f.invulnTimer -= dt;

  const p = f.dead || f.invulnTimer > 0 ? null : portalAt(f.x, f.y);
  if (!p) {
    f.portalTimer = 0;
    // Ease back upright (along the shortest arc).
    if (f.renderAngle !== 0) {
      const a = wrapAngle(f.renderAngle);
      f.renderAngle = Math.abs(a) < 0.02 ? 0 : approach(a, 0, 10, dt);
    }
    return;
  }

  // Swirl drag: rotate the flower's offset around the center and shorten it.
  const dx = f.x - p.x;
  const dy = f.y - p.y;
  let d = Math.hypot(dx, dy);
  if (d > 1e-3) {
    const angle = Math.atan2(dy, dx) + PORTAL_SPIN * dt;
    d = Math.max(0, d - PORTAL_PULL * dt);
    f.x = p.x + Math.cos(angle) * d;
    f.y = p.y + Math.sin(angle) * d;
    // Underside toward the center: upright "down" is +PI/2, so tilt by the
    // flower's polar angle plus a quarter turn.
    f.renderAngle = angle + Math.PI / 2;
  }

  // The countdown only runs inside the core, and resets outside it.
  if (d >= PORTAL_CORE) {
    f.portalTimer = 0;
    return;
  }
  f.portalTimer += dt;
  if (f.portalTimer < PORTAL_DWELL) return;

  const dest = portalById(p.dest);
  f.x = dest.x;
  f.y = dest.y;
  f.vx = 0;
  f.vy = 0;
  f.portalTimer = 0;
  f.invulnTimer = PORTAL_INVULN;
}

/** Wrap an angle to [-PI, PI]. */
function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
