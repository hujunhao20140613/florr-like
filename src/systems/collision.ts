import type { World } from "../core/World";
import type { Flower } from "../entities/Flower";
import type { Mob } from "../entities/Mob";
import { Petal, PetalState } from "../entities/Petal";
import { dist2, normalize } from "../core/math";
import { dropLoot, flingLootAt } from "../game/loot";
import { makeItem } from "../game/items";
import { Rarity } from "../data/rarity";
import { settings } from "../game/settings";

/** Padding for petal/mob query cells (big mobs are indexed by area). */
const MOB_QUERY_PAD = 28;
/** Padding for corruption petal vs rival-flower queries. */
const FLOWER_QUERY_PAD = 30;
/** Max knockback impulse (at a full-HP-bite hit), divided by mob mass. */
const KNOCKBACK = 70;
/** Continuous separation force while a mob overlaps a flower body. */
const BODY_PUSH = 4000;
/**
 * Combat cadence: petals and mobs exchange blows every 0.2s (5 ticks/sec),
 * tracked independently per petal and per flower. Per-tick damage equals the
 * actor's per-second value × TICK, so tuned per-second numbers are preserved.
 */
const TICK = 0.2;
/** Petals re-strike each mob almost continuously (and lose full body-damage
 *  durability per strike — see resolvePetalMob). */
const PETAL_HIT_INTERVAL = 0.01;

export function collisionSystem(world: World, dt: number): void {
  const scratch: Mob[] = [];
  // PvP only matters once someone is corrupted (cheap guard on the hot loop).
  const anyCorrupted = world.flowers.some((f) => !f.dead && f.corrupted);

  for (const f of world.flowers) {
    if (f.dead) continue;

    // --- Petal attacks (mutual exchange on each petal's own 0.2s tick) ---
    for (const p of f.petals) {
      if (p.state !== PetalState.Orbiting) continue;
      if (p.attackTimer > 0) {
        p.attackTimer -= dt;
        continue; // still on hit cooldown
      }
      // Mobs are struck on the fast 0.01s cadence; missiles/rival flowers keep
      // the slower 0.2s cadence.
      if (strikeNearestMob(world, f, p, scratch)) {
        p.attackTimer = PETAL_HIT_INTERVAL;
      } else {
        let hit = false;
        if (world.projectiles.length) hit = strikeNearestMissile(world, p);
        if (!hit && anyCorrupted) hit = strikeRivalFlower(world, f, p);
        if (hit) p.attackTimer = TICK;
      }
    }

    // --- Mob vs flower body (mutual exchange on the flower's own 0.2s tick) ---
    f.bodyTickTimer -= dt;
    const bodyReady = f.bodyTickTimer <= 0;
    let hadBodyContact = false;
    world.mobGrid.query(f.x, f.y, f.radius + MOB_QUERY_PAD, scratch);
    for (const m of scratch) {
      if (m.dead || m.def.phaseThrough) continue; // pass-through mobs have no body
      const rr = f.radius + m.radius;
      const d2 = dist2(f.x, f.y, m.x, m.y);
      if (d2 > rr * rr) continue;
      hadBodyContact = true;
      // Post-teleport grace suspends the body-damage exchange both ways (the
      // separation below still applies).
      if (bodyReady && f.invulnTimer <= 0) {
        damageFlower(world, f, m.bodyDamage * TICK, m.def.name);
        damageMob(world, f, m, f.bodyDamage * TICK);
      }
      if (m.def.immovable) {
        // Solid obstacle (Ant Hole, mounds, eggs): the flower can't pass through
        // it — resolve the overlap by sliding the flower back out. Fire Ant Hole
        // is phaseThrough (skipped above), so it stays walkable.
        pushFlowerOut(f, m, rr, d2);
      } else {
        // gentle continuous push so the mob doesn't sit inside the flower
        pushApart(m, f.x, f.y, BODY_PUSH * dt);
      }
    }
    if (bodyReady && hadBodyContact) f.bodyTickTimer = TICK;
  }

  separateMobs(world, scratch);

  // --- Player picks up loot ---
  const player = world.player;
  if (player && !player.dead) {
    for (const l of world.loot) {
      if (l.dead || l.spawnLock > 0) continue;
      const rr = player.radius + l.radius + 8;
      if (dist2(player.x, player.y, l.x, l.y) <= rr * rr) {
        l.dead = true;
        world.events.onPickup?.(l.item);
      }
    }
  }
}

const flowerScratch: Flower[] = [];

/** Strike the first overlapping mob; returns true if a strike landed. */
function strikeNearestMob(world: World, f: Flower, p: Petal, scratch: Mob[]): boolean {
  world.mobGrid.query(p.x, p.y, p.radius + MOB_QUERY_PAD, scratch);
  for (const m of scratch) {
    if (m.dead || m.def.phaseThrough) continue; // petals pass through too
    const rr = p.radius + m.radius;
    if (dist2(p.x, p.y, m.x, m.y) > rr * rr) continue;
    resolvePetalMob(world, f, p, m);
    return true;
  }
  return false;
}

/** Strike the first overlapping rival flower, if PvP is allowed against it
 *  (the attacker is corrupted, or the target is). */
function strikeRivalFlower(world: World, f: Flower, p: Petal): boolean {
  world.flowerGrid.query(p.x, p.y, p.radius + FLOWER_QUERY_PAD, flowerScratch);
  for (const g of flowerScratch) {
    if (g === f || g.dead) continue;
    if (g.invulnTimer > 0) continue; // untouchable during post-teleport grace
    if (!f.corrupted && !g.corrupted) continue;
    const rr = p.radius + g.radius;
    if (dist2(p.x, p.y, g.x, g.y) > rr * rr) continue;

    const wasDead = g.dead;
    damageFlower(world, g, p.stats.damage, f.name);
    if (!wasDead && g.dead) dropCorruptionLoot(world, g);

    p.health -= g.bodyDamage * TICK;
    if (p.health <= 0) p.break();
    return true;
  }
  return false;
}

/** Petals vs missiles: only the missile takes damage (per florr). */
function strikeNearestMissile(world: World, p: Petal): boolean {
  for (const mi of world.projectiles) {
    if (mi.dead) continue;
    const rr = p.radius + mi.radius;
    if (dist2(p.x, p.y, mi.x, mi.y) > rr * rr) continue;
    mi.health -= p.stats.damage;
    mi.hurtFlash = 0.12;
    if (mi.health <= 0) mi.dead = true;
    // The missile chips the petal's durability too.
    p.health -= mi.damage * TICK;
    if (p.health <= 0) p.break();
    return true;
  }
  return false;
}

/** On a corruption kill, drop a Basic at the victim's top petal rarity. */
function dropCorruptionLoot(world: World, victim: Flower): void {
  let top = -1;
  for (const item of victim.loadout) {
    if (item && item.rarity > top) top = item.rarity;
  }
  if (top > Rarity.Common) flingLootAt(world, victim.x, victim.y, makeItem("basic", top as Rarity));
}

function resolvePetalMob(world: World, f: Flower, p: Petal, m: Mob): void {
  if (p.def.ability === "poison") {
    // abilityValue is TOTAL poison; spread it evenly over the duration.
    const dur = p.def.abilityDuration ?? 3;
    m.poisonDps = Math.max(m.poisonDps, p.stats.abilityValue / dur);
    m.poisonTimer = dur;
  }

  const dmg = p.stats.damage;
  damageMob(world, f, m, dmg);

  // Knockback scales with how big a bite of the mob's max HP this hit took.
  if (!m.def.immovable) {
    const frac = Math.min(1, dmg / m.maxHealth);
    pushApart(m, f.x, f.y, (KNOCKBACK * frac) / m.def.mass);
  }

  // The mob bites back each strike: the petal loses durability equal to the
  // mob's full body damage, so it survives ~ durability / bodyDamage strikes.
  p.health -= m.bodyDamage;
  if (p.health <= 0) p.break();
}

/** How long a mob stays "angry" (and a neutral mob retaliates) after a hit. */
const PROVOKE_DURATION = 10;

export function damageMob(world: World, attacker: Flower | null, m: Mob, dmg: number): void {
  if (m.dead || dmg <= 0 || m.def.invulnerable) return;
  m.health -= dmg;
  m.hurtFlash = 0.12;
  if (settings.showDamageNumbers) m.pendingDmg += dmg;
  // Being struck by a flower provokes the mob (neutral mobs then fight back).
  if (attacker) m.provokeTimer = PROVOKE_DURATION;
  if (m.health <= 0) {
    m.dead = true;
    // Flush the remaining accumulated damage as the final hit number.
    if (settings.showDamageNumbers && m.pendingDmg > 0) {
      world.floaters.push({ x: m.x, y: m.y - m.radius, age: 0, value: Math.round(m.pendingDmg) });
      m.pendingDmg = 0;
    }
    dropLoot(world, m);
    if (attacker && !attacker.dead) attacker.addXp(m.def.xpReward);
    // Tally the player's kills for the bestiary (per mob type + rarity).
    if (attacker === world.player) {
      const key = `${m.def.id}|${m.rarity}`;
      world.kills.set(key, (world.kills.get(key) ?? 0) + 1);
    }
  }
}

export function damageFlower(world: World, f: Flower, dmg: number, sourceName?: string): void {
  if (f.dead || dmg <= 0) return;
  if (f.invulnTimer > 0) return; // post-teleport grace

  f.health -= dmg;
  f.hurtFlash = 0.12;
  if (sourceName) f.lastAttackerName = sourceName;
  if (f.health <= 0) {
    f.health = 0;
    f.dead = true;
    if (f === world.player) world.events.onPlayerDeath?.(f);
  }
}

/** Keep mobs from overlapping: push each movable mob out of any neighbor it
 *  overlaps (immovable mobs hold their ground; others slide off them). */
function separateMobs(world: World, scratch: Mob[]): void {
  for (const m of world.mobs) {
    if (m.dead || m.def.immovable) continue;
    world.mobGrid.query(m.x, m.y, m.radius + MOB_QUERY_PAD, scratch);
    for (const o of scratch) {
      if (o === m || o.dead) continue;
      const rr = m.radius + o.radius;
      const d2 = dist2(m.x, m.y, o.x, o.y);
      if (d2 >= rr * rr || d2 <= 1e-4) continue;
      const d = Math.sqrt(d2);
      const push = (rr - d) * 0.5;
      m.x += ((m.x - o.x) / d) * push;
      m.y += ((m.y - o.y) / d) * push;
    }
  }
}

/** Resolve a flower overlapping a solid (immovable) obstacle: shift the flower
 *  out to the contact edge and cancel the inward velocity so it can't tunnel. */
function pushFlowerOut(f: Flower, m: Mob, rr: number, d2: number): void {
  const d = Math.sqrt(Math.max(d2, 1e-6));
  const overlap = rr - d;
  if (overlap <= 0) return;
  const nx = d > 1e-4 ? (f.x - m.x) / d : 1;
  const ny = d > 1e-4 ? (f.y - m.y) / d : 0;
  f.x += nx * overlap;
  f.y += ny * overlap;
  // Remove the velocity component pointing into the obstacle.
  const into = f.vx * nx + f.vy * ny;
  if (into < 0) {
    f.vx -= into * nx;
    f.vy -= into * ny;
  }
}

/** Add a velocity impulse to mob `m` directed away from point (px,py). */
function pushApart(m: Mob, px: number, py: number, impulse: number): void {
  const dir = normalize({ x: m.x - px, y: m.y - py });
  m.vx += dir.x * impulse;
  m.vy += dir.y * impulse;
}
