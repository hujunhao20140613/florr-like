import type { World } from "../core/World";
import { PetalState } from "../entities/Petal";
import { damageMob } from "./collision";

/** Seconds a rose must survive orbiting before it bursts its heal and breaks. */
export const ROSE_CHARGE = 1.5;

/**
 * Per-frame ability + status resolution: rose heal charge/burst, mob poison
 * DoT, and decay of transient hurt-flash timers.
 */
export function abilitySystem(world: World, dt: number): void {
  for (const f of world.flowers) {
    if (f.dead) continue;

    // Healing petals: Leaf regens continuously (even while broken/reloading);
    // Rose charges only while orbiting and the flower is hurt, then bursts.
    for (const p of f.petals) {
      const hurt = f.health < f.maxHealth;
      if (p.def.ability === "regen") {
        if (hurt) f.health = Math.min(f.maxHealth, f.health + p.stats.abilityValue * dt);
      } else if (p.def.ability === "heal" && p.state === PetalState.Orbiting) {
        if (!hurt) {
          p.orbitTime = 0; // only counts down toward the burst while needed
        } else {
          p.orbitTime += dt;
          if (p.orbitTime >= ROSE_CHARGE) {
            f.health = Math.min(f.maxHealth, f.health + p.stats.abilityValue);
            p.break();
          }
        }
      }
    }

    if (f.hurtFlash > 0) f.hurtFlash -= dt;
  }

  for (const m of world.mobs) {
    if (m.dead) continue;
    if (m.poisonTimer > 0) {
      m.poisonTimer -= dt;
      damageMob(world, null, m, m.poisonDps * dt);
      if (m.poisonTimer <= 0) {
        m.poisonDps = 0;
      }
    }
    if (m.hurtFlash > 0) m.hurtFlash -= dt;

    // Emit a floating damage number at most ~4×/sec per mob (显示伤害数值).
    if (m.floaterCd > 0) m.floaterCd -= dt;
    if (m.pendingDmg > 0 && m.floaterCd <= 0) {
      world.floaters.push({ x: m.x, y: m.y - m.radius, age: 0, value: Math.round(m.pendingDmg) });
      m.pendingDmg = 0;
      m.floaterCd = 0.25;
    }
  }
}
