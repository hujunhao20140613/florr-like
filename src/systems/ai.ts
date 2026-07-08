import type { World } from "../core/World";
import type { Mob } from "../entities/Mob";
import type { Flower } from "../entities/Flower";
import { Missile } from "../entities/Missile";
import type { AIProfile, MissileDef } from "../data/mobs";
import { AttackMode } from "../core/types";
import { biomeAt } from "../data/biomes";
import { Rarity, RARITY_MULT } from "../data/rarity";
import { approach, normalize, dist2, TAU, rand } from "../core/math";

/** Margin from a wall at which a wanderer steers back inward. */
const EDGE_MARGIN = 200;

/** Walkable rectangle (a biome zone — borders are impassable walls). */
interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Inward wander angle if `(x,y)` is near a wall of `b`, else null. */
function edgeSteer(x: number, y: number, b: Bounds): number | null {
  let ix = 0;
  let iy = 0;
  if (x < b.x0 + EDGE_MARGIN) ix = 1;
  else if (x > b.x1 - EDGE_MARGIN) ix = -1;
  if (y < b.y0 + EDGE_MARGIN) iy = 1;
  else if (y > b.y1 - EDGE_MARGIN) iy = -1;
  return ix || iy ? Math.atan2(iy, ix) : null;
}

export type AIState = "wander" | "chase" | "attack" | "flee";

export interface AIController {
  state: AIState;
  wanderAngle: number;
  wanderTimer: number;
  profile: AIProfile;
  /** Scripted-walk phase (see MobDef.wanderPattern); -1 = start fresh. */
  phase: number;
  /** ladybug: this cycle turns at the end of the rest, not before moving. */
  lateTurn: boolean;
}

export function makeAI(profile: AIProfile): AIController {
  return {
    state: "wander",
    wanderAngle: rand(0, TAU),
    wanderTimer: rand(1, 3),
    profile,
    phase: -1,
    lateTurn: false,
  };
}

/**
 * Targeting ranges by profile:
 *  - passive: never targets (friendly — just wanders, runs from nothing).
 *  - neutral: only targets once provoked (hit), then pursues at PROVOKED range.
 *  - aggressive: always seeks the nearest flower.
 */
const AGGRO_RANGE: Record<AIProfile, number> = {
  passive: 0,
  neutral: 0,
  aggressive: 520,
};
/** Pursuit range a neutral mob uses while it is provoked. */
const PROVOKED_RANGE = 560;

const MOB_ACCEL = 6;

export function aiSystem(world: World, dt: number): void {
  for (const m of world.mobs) {
    if (m.dead) continue;
    updateMobAI(world, m, dt);
  }
  for (const f of world.flowers) {
    if (f.dead || !f.isAI || !f.ai) continue;
    updateFlowerAI(world, f, dt);
  }
}

// --- Mobs ---------------------------------------------------------------

const mobScratch: Flower[] = [];

function updateMobAI(world: World, m: Mob, dt: number): void {
  const ai = m.ai;

  // Neutral mobs only chase after being attacked; the anger fades over time.
  if (m.provokeTimer > 0) m.provokeTimer -= dt;
  let range = AGGRO_RANGE[ai.profile];
  if (ai.profile === "neutral" && m.provokeTimer > 0) range = PROVOKED_RANGE;

  let target: Flower | null = null;
  if (range > 0) {
    world.flowerGrid.query(m.x, m.y, range, mobScratch);
    let best = range * range;
    const hb = m.homeBiome;
    for (const f of mobScratch) {
      if (f.dead) continue;
      // Post-teleport grace: an invulnerable flower draws no aggro.
      if (f.invulnTimer > 0) continue;
      // Mobs only target flowers inside their home biome, so a flower that
      // crosses the (invisible) zone wall instantly drops out of aggro.
      if (hb && (f.x < hb.x0 || f.x >= hb.x1 || f.y < hb.y0 || f.y >= hb.y1)) continue;
      const dx = f.x - m.x;
      const dy = f.y - m.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) {
        best = d2;
        target = f;
      }
    }
  }

  let desiredVx = 0;
  let desiredVy = 0;

  if (target && m.def.missile) {
    // Ranged (hornet): chase until in range, then stop and fire. No retreat.
    const md = m.def.missile;
    const dx = target.x - m.x;
    const dy = target.y - m.y;
    const dist = Math.hypot(dx, dy) || 1;
    const faceTarget = Math.atan2(dy, dx);

    if (dist > md.range) {
      // Out of range: close in, head toward the target.
      ai.state = "chase";
      desiredVx = (dx / dist) * m.def.speed;
      desiredVy = (dy / dist) * m.def.speed;
      m.heading = faceTarget;
    } else {
      // In range: hold position and run the turn-fire-turn-back cycle.
      ai.state = "attack";
      m.fireTimer -= dt;
      if (m.fireFlip > 0) {
        m.fireFlip -= dt;
        m.heading = faceTarget + Math.PI; // turned 180°, tail (missile) to target
      } else {
        m.heading = faceTarget; // facing the target
      }
      if (m.fireTimer <= 0) {
        fireMissile(world, m, target, md);
        m.fireFlip = md.turnTime ?? 0.22; // stay turned, then snap back
        m.fireTimer = m.rarity >= Rarity.Legendary ? md.interval * 0.6 : md.interval;
      }
    }
  } else if (target) {
    ai.state = "chase";
    const dir = normalize({ x: target.x - m.x, y: target.y - m.y });
    desiredVx = dir.x * m.def.speed;
    desiredVy = dir.y * m.def.speed;
    m.heading = Math.atan2(dir.y, dir.x);
  } else if (m.def.wanderPattern) {
    // Scripted idle walk (ants/ladybugs/bees) — restarted when aggro drops.
    const fresh = ai.state !== "wander";
    ai.state = "wander";
    const v = patternWander(m, ai, dt, fresh);
    desiredVx = v.x;
    desiredVy = v.y;
  } else {
    ai.state = "wander";
    ai.wanderTimer -= dt;
    if (ai.wanderTimer <= 0) {
      ai.wanderAngle += rand(-1, 1);
      ai.wanderTimer = m.def.wanderInterval ?? 10; // re-aim every 10s by default
    }
    // Steer back inward if near a wall of the home zone.
    const steer = edgeSteer(m.x, m.y, mobBounds(m));
    if (steer !== null) ai.wanderAngle = steer;
    // Not attacking/chasing → amble at a tenth of full speed.
    const slow = m.def.speed * (m.def.wanderSpeedMult ?? 0.1);
    desiredVx = Math.cos(ai.wanderAngle) * slow;
    desiredVy = Math.sin(ai.wanderAngle) * slow;
    m.heading = ai.wanderAngle;
  }

  m.vx = approach(m.vx, desiredVx, MOB_ACCEL, dt);
  m.vy = approach(m.vy, desiredVy, MOB_ACCEL, dt);

  // Self-spin (e.g. starfish): spins continuously, twice as fast while chasing.
  if (m.def.spin) m.spinAngle += m.def.spin * dt * (target ? 2 : 1);
}

// --- Scripted idle walks (MobDef.wanderPattern) ---------------------------

/** The mob's walkable rectangle: its home zone, else the zone it stands in. */
function mobBounds(m: Mob): Bounds {
  return m.homeBiome ?? biomeAt(m.x, m.y);
}

/** Random burst heading, steered inward when the mob is near a wall. */
function pickBurstAngle(m: Mob): number {
  return edgeSteer(m.x, m.y, mobBounds(m)) ?? rand(0, TAU);
}

/** 15° in radians (the bee zigzag's half-swing). */
const BEE_SWING = Math.PI / 12;

/**
 * Advance the scripted walk one frame and return the desired velocity.
 * Phase meanings —
 *   ant:     0 full-speed burst (1s) → 1 rest (2s)
 *   ladybug: same as ant, but 50% of cycles turn at the end of the rest
 *            ("move first, turn last") instead of before the burst
 *   bee:     0 drift 15° right of facing (0.5s) → 1 swung 30° left (0.5s)
 *            → 2 rest (1s) facing random (25%) or the cycle's start heading
 */
function patternWander(m: Mob, ai: AIController, dt: number, fresh: boolean): { x: number; y: number } {
  // phase < 0 = never started (makeAI leaves a random amble timer behind).
  if (fresh || ai.phase < 0) {
    ai.phase = -1;
    ai.wanderTimer = 0;
    ai.lateTurn = false;
  }
  ai.wanderTimer -= dt;
  if (ai.wanderTimer <= 0) enterNextPhase(m, ai);

  const pat = m.def.wanderPattern!;
  let dir: number | null = null; // null = resting
  if (pat === "bee") {
    if (ai.phase === 0) dir = ai.wanderAngle + BEE_SWING;
    else if (ai.phase === 1) dir = ai.wanderAngle - BEE_SWING;
  } else if (ai.phase === 0) {
    dir = ai.wanderAngle;
  }
  if (dir === null) return { x: 0, y: 0 };
  m.heading = dir;
  return { x: Math.cos(dir) * m.def.speed, y: Math.sin(dir) * m.def.speed };
}

function enterNextPhase(m: Mob, ai: AIController): void {
  const pat = m.def.wanderPattern!;
  if (pat === "bee") {
    ai.phase = ai.phase >= 2 || ai.phase < 0 ? 0 : ai.phase + 1;
    if (ai.phase === 2) {
      ai.wanderTimer = 1;
      // 25%: face somewhere new; else stay on the cycle's start heading (the
      // left swing ends 15° off, so "turning back" is the +15° default).
      if (Math.random() < 0.25) ai.wanderAngle = pickBurstAngle(m);
      m.heading = ai.wanderAngle;
    } else {
      ai.wanderTimer = 0.5;
    }
    return;
  }

  // ant / ladybug: alternate burst (1s) and rest (2s).
  ai.phase = ai.phase === 0 ? 1 : 0;
  if (ai.phase !== 0) {
    ai.wanderTimer = 2;
    return;
  }
  ai.wanderTimer = 1;
  // A deferred ladybug turn lands now, at the very end of the rest.
  if (ai.lateTurn) ai.wanderAngle = pickBurstAngle(m);
  ai.lateTurn = pat === "ladybug" && Math.random() >= 0.5;
  // Ants always turn before bursting; ladybugs only on turn-first cycles.
  if (!ai.lateTurn) ai.wanderAngle = pickBurstAngle(m);
}

function fireMissile(world: World, m: Mob, target: Flower, md: MissileDef): void {
  // Epic+ leads the target by its velocity; lower rarities aim where it is now.
  let aimX = target.x;
  let aimY = target.y;
  if (m.rarity >= Rarity.Epic) {
    const t = Math.hypot(target.x - m.x, target.y - m.y) / md.speed;
    aimX += target.vx * t;
    aimY += target.vy * t;
  }
  const dir = normalize({ x: aimX - m.x, y: aimY - m.y });
  const damage = md.damage * RARITY_MULT[m.rarity]; // ×3 per rarity tier
  const health = md.health * Math.pow(5, m.rarity); // ×5 per rarity tier
  const radius = Math.max(8, m.radius * 0.4);
  const proj = new Missile(damage, health, radius, Math.atan2(dir.y, dir.x));
  proj.art = md.art ?? "bullet";
  proj.ownerName = m.def.name;
  proj.x = m.x + dir.x * (m.radius + radius);
  proj.y = m.y + dir.y * (m.radius + radius);
  proj.vx = dir.x * md.speed;
  proj.vy = dir.y * md.speed;
  world.add(proj);
}

// --- AI flowers ---------------------------------------------------------

const flowerScratch: Mob[] = [];
const rivalScratch: Flower[] = [];
const FLOWER_PERCEPTION = 480;
const ENGAGE_RANGE = 150;

function updateFlowerAI(world: World, f: Flower, dt: number): void {
  const ai = f.ai!;
  const lowHealth = f.health < f.maxHealth * 0.3;

  // Nearest target: mobs, plus corrupted rival flowers (hostile in PvP).
  let target: { x: number; y: number } | null = null;
  let bestD2 = FLOWER_PERCEPTION * FLOWER_PERCEPTION;

  world.mobGrid.query(f.x, f.y, FLOWER_PERCEPTION, flowerScratch);
  for (const m of flowerScratch) {
    if (m.dead) continue;
    const d2 = dist2(m.x, m.y, f.x, f.y);
    if (d2 < bestD2) {
      bestD2 = d2;
      target = m;
    }
  }

  if (f.corrupted || world.anyCorrupted()) {
    world.flowerGrid.query(f.x, f.y, FLOWER_PERCEPTION, rivalScratch);
    for (const g of rivalScratch) {
      if (g === f || g.dead) continue;
      if (g.invulnTimer > 0) continue; // no aggro during post-teleport grace
      if (!f.corrupted && !g.corrupted) continue; // only fight corrupted ones
      const d2 = dist2(g.x, g.y, f.x, f.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        target = g;
      }
    }
  }

  let moveX = 0;
  let moveY = 0;
  let mode = AttackMode.Normal;

  if (target && lowHealth) {
    // Flee: turtle up and back away.
    ai.state = "flee";
    mode = AttackMode.Defend;
    const away = normalize({ x: f.x - target.x, y: f.y - target.y });
    moveX = away.x;
    moveY = away.y;
  } else if (target) {
    const dist = Math.sqrt(bestD2);
    const toMob = normalize({ x: target.x - f.x, y: target.y - f.y });
    mode = AttackMode.Attack;
    if (dist > ENGAGE_RANGE) {
      ai.state = "chase";
      moveX = toMob.x;
      moveY = toMob.y;
    } else {
      // Strafe around the target, nudging to hold ENGAGE_RANGE.
      ai.state = "attack";
      const perp = { x: -toMob.y, y: toMob.x };
      const radialBias = dist < ENGAGE_RANGE * 0.8 ? -0.6 : 0.2;
      moveX = perp.x + toMob.x * radialBias;
      moveY = perp.y + toMob.y * radialBias;
    }
  } else {
    // Wander.
    ai.state = "wander";
    ai.wanderTimer -= dt;
    if (ai.wanderTimer <= 0) {
      ai.wanderAngle += rand(-1.2, 1.2);
      ai.wanderTimer = rand(2, 5);
    }
    // Steer back inward if near a wall of the zone the flower is in.
    const steer = edgeSteer(f.x, f.y, biomeAt(f.x, f.y));
    if (steer !== null) ai.wanderAngle = steer;
    moveX = Math.cos(ai.wanderAngle) * 0.6;
    moveY = Math.sin(ai.wanderAngle) * 0.6;
  }

  f.intent = { moveDir: { x: moveX, y: moveY }, mode };
}
