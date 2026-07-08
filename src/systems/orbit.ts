import type { World } from "../core/World";
import type { Mob } from "../entities/Mob";
import { AttackMode } from "../core/types";
import { approach, TAU } from "../core/math";

const RADIUS_NORMAL = 65;
const RADIUS_ATTACK = 120;
const RADIUS_DEFEND = 34;
export const ROT_SPEED = 2.5; // base radians/sec (talents add a flat bonus)
const RADIUS_SMOOTH = 9;

/** Baseline attraction every flower has, before lentils add more. */
const BASE_ATTRACTION = 0;
/** Detection radius around a petal's home slot, scaled by attraction. */
const HOME_DETECT_BASE = 75;
/** How fast a petal lunges toward a nearby mob vs. snaps back to its slot. */
const HOMING_PULL = 13;
const RETURN_PULL = 22;

function targetRadius(mode: AttackMode): number {
  switch (mode) {
    case AttackMode.Attack:
      return RADIUS_ATTACK;
    case AttackMode.Defend:
      return RADIUS_DEFEND;
    default:
      return RADIUS_NORMAL;
  }
}

/**
 * Position each flower's petals around a smoothly-sized ring. Active petals
 * also "home": when a mob is within attraction range of a petal's slot, the
 * petal briefly lunges toward it, then accelerates back to its slot once the
 * mob dies or leaves. Runs after the mob grid is rebuilt (see World.update).
 */
export function orbitSystem(world: World, dt: number): void {
  const scratch: Mob[] = [];

  for (const f of world.flowers) {
    if (f.dead) continue;

    f.petalRotation = (f.petalRotation + (ROT_SPEED + f.rotationBonus) * dt) % TAU;
    f.orbitRadius = approach(f.orbitRadius, targetRadius(f.intent.mode), RADIUS_SMOOTH, dt);

    const petals = f.petals;
    const n = petals.length;
    if (n === 0) continue;

    // Attraction = base + lentil contributions (apply even while broken).
    let attraction = BASE_ATTRACTION;
    for (const p of petals) {
      if (p.stats.attraction) attraction += p.stats.attraction;
    }
    const detect = HOME_DETECT_BASE * attraction;

    const step = TAU / n;
    for (let i = 0; i < n; i++) {
      const p = petals[i];
      const angle = f.petalRotation + i * step;
      const homeX = f.x + Math.cos(angle) * f.orbitRadius;
      const homeY = f.y + Math.sin(angle) * f.orbitRadius;

      if (!p.active) {
        p.x = homeX;
        p.y = homeY;
        continue;
      }

      const mob = nearestMob(world, homeX, homeY, detect, scratch);
      if (mob) {
        p.x = approach(p.x, mob.x, HOMING_PULL, dt);
        p.y = approach(p.y, mob.y, HOMING_PULL, dt);
      } else {
        p.x = approach(p.x, homeX, RETURN_PULL, dt);
        p.y = approach(p.y, homeY, RETURN_PULL, dt);
      }
    }
  }
}

function nearestMob(world: World, x: number, y: number, range: number, scratch: Mob[]): Mob | null {
  world.mobGrid.query(x, y, range, scratch);
  let best: Mob | null = null;
  let bestD2 = range * range;
  for (const m of scratch) {
    if (m.dead) continue;
    const dx = m.x - x;
    const dy = m.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = m;
    }
  }
  return best;
}
