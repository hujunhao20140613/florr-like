import type { World } from "../core/World";
import { PetalState } from "../entities/Petal";

/** Tick down reload timers and regrow broken petals. */
export function petalReloadSystem(world: World, dt: number): void {
  for (const f of world.flowers) {
    if (f.dead) continue;
    for (const p of f.petals) {
      if (p.state !== PetalState.Broken) continue;
      p.reloadTimer -= dt * f.reloadSpeedMult;
      if (p.reloadTimer <= 0) p.regrow();
    }
  }
}
