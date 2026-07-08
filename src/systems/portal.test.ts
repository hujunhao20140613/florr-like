import { describe, it, expect } from "vitest";
import { World } from "../core/World";
import { Flower } from "../entities/Flower";
import { Mob } from "../entities/Mob";
import { MOBS } from "../data/mobs";
import { makeSpawner } from "./spawn";
import { makeAI } from "./ai";
import { damageFlower } from "./collision";
import { BIOMES, GARDEN, OCEAN } from "../data/biomes";
import { PORTALS, PORTAL_RADIUS, PORTAL_CORE, PORTAL_INVULN, PORTAL_PULL, portalById } from "../data/portals";
import { AttackMode } from "../core/types";

function buildWorld(): World {
  const world = new World();
  world.spawner = makeSpawner(0); // no random spawns
  const player = new Flower("You", false);
  player.rebuildPetals();
  world.add(player);
  world.player = player;
  return world;
}

const still = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };
const DT = 1 / 60;

describe("portal data", () => {
  it("has a symmetric two-way pair per shared edge (4 edges, 8 portals)", () => {
    expect(PORTALS).toHaveLength(8);
    expect(new Set(PORTALS.map((p) => p.id)).size).toBe(8);
    for (const p of PORTALS) {
      const dest = portalById(p.dest);
      expect(dest.dest).toBe(p.id);
      expect(dest.biome).not.toBe(p.biome);
    }
  });

  it("places each portal fully inside its own biome", () => {
    for (const p of PORTALS) {
      expect(p.x - PORTAL_RADIUS).toBeGreaterThanOrEqual(p.biome.x0);
      expect(p.x + PORTAL_RADIUS).toBeLessThanOrEqual(p.biome.x1);
      expect(p.y - PORTAL_RADIUS).toBeGreaterThanOrEqual(p.biome.y0);
      expect(p.y + PORTAL_RADIUS).toBeLessThanOrEqual(p.biome.y1);
    }
  });

  it("centers each pair on the midpoint of the shared border", () => {
    // Expected border midpoints of the 2×2 zone grid.
    const mids = new Set(["1500,0", "0,1500", "3000,1500", "1500,3000"]);
    const seen = new Set<string>();
    for (const p of PORTALS) {
      const d = portalById(p.dest);
      seen.add(`${(p.x + d.x) / 2},${(p.y + d.y) / 2}`);
    }
    expect(seen).toEqual(mids);
  });

  it("covers every edge-adjacent biome pair", () => {
    const linked = new Set(PORTALS.map((p) => p.biome.id));
    expect(linked.size).toBe(BIOMES.length); // all four zones reachable
  });
});

describe("portal travel", () => {
  const gate = PORTALS.find((p) => p.biome === GARDEN && portalById(p.dest).biome === OCEAN)!;

  it("teleports the player after 2s of dwell, with 3s of grace", () => {
    const world = buildWorld();
    const player = world.player;
    player.x = gate.x;
    player.y = gate.y;

    let steps = 0;
    while (!(player.x > GARDEN.x1) && steps < 60 * 4) {
      player.intent = still;
      world.update(DT);
      steps++;
    }

    const dest = portalById(gate.dest);
    expect(player.x).toBe(dest.x);
    expect(player.y).toBe(dest.y);
    // Fired at ~2s of dwell, not instantly.
    expect(steps).toBeGreaterThanOrEqual(2 / DT - 2);
    expect(player.invulnTimer).toBeGreaterThan(PORTAL_INVULN - 0.1);
  });

  it("grace blocks damage, aggro, and re-entering the arrival portal", () => {
    const world = buildWorld();
    const player = world.player;
    const dest = portalById(gate.dest);
    player.x = dest.x;
    player.y = dest.y;
    player.invulnTimer = PORTAL_INVULN;

    // No damage while invulnerable.
    damageFlower(world, player, 50, "test");
    expect(player.health).toBe(player.maxHealth);

    // No aggro: an aggressive mob right next to the ghost keeps wandering.
    const mob = new Mob(MOBS.crab, OCEAN.rarityFloor, makeAI("aggressive"));
    mob.x = dest.x + 200;
    mob.y = dest.y;
    mob.homeBiome = OCEAN;
    world.add(mob);

    for (let i = 0; i < 30; i++) {
      player.intent = still;
      world.update(DT);
      expect(mob.ai.state).toBe("wander");
      // Portals stay locked: standing on the arrival portal charges nothing.
      expect(player.portalTimer).toBe(0);
    }
    expect(player.invulnTimer).toBeLessThan(PORTAL_INVULN);

    // Once the grace ends, the same portal charges up again.
    player.invulnTimer = 0;
    player.intent = still;
    world.update(DT);
    expect(player.portalTimer).toBeGreaterThan(0);
  });

  it("swirl drags an idle flower clockwise and toward the center, tilting it", () => {
    const world = buildWorld();
    const player = world.player;
    // Start at the portal's right edge (polar angle 0, no atan2 wrap issues).
    const startD = PORTAL_RADIUS - 5;
    player.x = gate.x + startD;
    player.y = gate.y;

    // 1/3s: a full orbit takes 1s, so sample before atan2 wraps at PI.
    for (let i = 0; i < 20; i++) {
      player.intent = still;
      world.update(DT);
    }

    const dx = player.x - gate.x;
    const dy = player.y - gate.y;
    // Pulled inward at PORTAL_PULL px/s.
    expect(Math.hypot(dx, dy)).toBeCloseTo(startD - PORTAL_PULL / 3, 0);
    // Carried clockwise (screen y grows downward): ~TAU/3 in 1/3s.
    expect(Math.atan2(dy, dx)).toBeGreaterThan(1.8);
    // Tilted so the underside faces the center.
    expect(player.renderAngle).not.toBe(0);
  });

  it("orbits at the portal's full spin even with the cursor parked inside", () => {
    const world = buildWorld();
    const player = world.player;
    // Inside the charging core, so input suppression is active from frame 2.
    const startD = PORTAL_CORE - 5;
    player.x = gate.x + startD;
    player.y = gate.y;

    // Mouse-follow input pointed at the portal center every frame — without
    // the escape-only gate this pins the flower and freezes the orbit.
    // 0.35s ≈ 2.2 rad of orbit (sampled before atan2 wraps at PI).
    for (let i = 0; i < Math.round(0.35 / DT); i++) {
      const len = Math.hypot(gate.x - player.x, gate.y - player.y) || 1;
      player.intent = {
        moveDir: { x: (gate.x - player.x) / len, y: (gate.y - player.y) / len },
        mode: AttackMode.Normal,
      };
      world.update(DT);
    }

    const dx = player.x - gate.x;
    const dy = player.y - gate.y;
    // Carried ~2.2 rad clockwise, not pinned near 0.
    expect(Math.atan2(dy, dx)).toBeGreaterThan(1.8);
    // And not dragged to the center by the parked cursor: only the swirl's
    // own pull (plus one unsuppressed first frame) shrank the radius.
    expect(Math.hypot(dx, dy)).toBeGreaterThan(startD - PORTAL_PULL * 0.35 - 8);
    // The countdown is running (inside the core the whole time).
    expect(player.portalTimer).toBeGreaterThan(0.3);
  });

  it("the pull is escapable, and the tilt eases back upright outside", () => {
    const world = buildWorld();
    const player = world.player;
    player.x = gate.x;
    player.y = gate.y;

    for (let i = 0; i < 90; i++) {
      player.intent = { moveDir: { x: -1, y: 0 }, mode: AttackMode.Normal }; // run away
      world.update(DT);
    }

    expect(Math.hypot(player.x - gate.x, player.y - gate.y)).toBeGreaterThan(PORTAL_RADIUS);
    expect(player.portalTimer).toBe(0);
    expect(player.renderAngle).toBe(0); // eased back upright
  });

  it("zone borders are impassable walls", () => {
    const world = buildWorld();
    const player = world.player;
    player.x = GARDEN.x1 - 100; // near the Garden|Ocean border, off-portal
    player.y = -1000;

    for (let i = 0; i < 240; i++) {
      player.intent = { moveDir: { x: 1, y: 0 }, mode: AttackMode.Normal };
      world.update(DT);
    }
    expect(player.x).toBeLessThan(GARDEN.x1); // walked into the wall, not through
    expect(player.x).toBeGreaterThan(GARDEN.x1 - player.radius - 1);
  });
});
