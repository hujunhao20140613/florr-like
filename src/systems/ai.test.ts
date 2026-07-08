import { describe, it, expect } from "vitest";
import { World } from "../core/World";
import { Flower } from "../entities/Flower";
import { Mob } from "../entities/Mob";
import { MOBS } from "../data/mobs";
import { makeSpawner } from "./spawn";
import { makeAI } from "./ai";
import { AttackMode } from "../core/types";

const DT = 1 / 60;
const still = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };

/** A world with just a petal-less player (far away) and one idle mob. */
function buildWorld(mobId: string): { world: World; mob: Mob } {
  const world = new World();
  world.spawner = makeSpawner(0);
  const player = new Flower("You", false);
  player.rebuildPetals();
  player.x = -1400; // far from the mob: it never aggros
  player.y = -1400;
  world.add(player);
  world.player = player;

  const mob = new Mob(MOBS[mobId], MOBS[mobId].timid ?? 0, makeAI("passive"));
  mob.x = 0;
  mob.y = 0;
  world.add(mob);
  return { world, mob };
}

/** Per-frame speeds over `seconds` of idle simulation. */
function sampleSpeeds(world: World, mob: Mob, seconds: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    world.player.intent = still;
    world.update(DT);
    out.push(Math.hypot(mob.vx, mob.vy));
  }
  return out;
}

/** Longest run of consecutive samples below `threshold`. */
function longestLull(speeds: number[], threshold: number): number {
  let best = 0;
  let run = 0;
  for (const s of speeds) {
    run = s < threshold ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

describe("scripted wander patterns", () => {
  it("ant: full-speed 1s bursts separated by 2s rests", () => {
    const { world, mob } = buildWorld("baby_ant");
    const speeds = sampleSpeeds(world, mob, 6); // ≥ two full cycles
    // Burst reaches (near) full walk speed…
    expect(Math.max(...speeds)).toBeGreaterThan(mob.def.speed * 0.8);
    // …and the rest is a real stop (≥1.5s of the 2s below a crawl).
    expect(longestLull(speeds, mob.def.speed * 0.1)).toBeGreaterThan(1.5 / DT);
  });

  it("ladybug: same burst/rest cadence", () => {
    const { world, mob } = buildWorld("ladybug");
    const speeds = sampleSpeeds(world, mob, 6);
    expect(Math.max(...speeds)).toBeGreaterThan(mob.def.speed * 0.8);
    expect(longestLull(speeds, mob.def.speed * 0.1)).toBeGreaterThan(1.5 / DT);
  });

  it("bee: zigzags 15° right then 30° left of facing, then rests 1s", () => {
    const { world, mob } = buildWorld("bee");
    // One full cycle is 2s: right drift 0.5s, left swing 0.5s, rest 1s.
    const headings: number[] = [];
    const speeds: number[] = [];
    for (let i = 0; i < Math.round(2 / DT); i++) {
      world.player.intent = still;
      world.update(DT);
      headings.push(mob.heading);
      speeds.push(Math.hypot(mob.vx, mob.vy));
    }
    // Sample headings mid-phase: 0.25s (right drift) vs 0.75s (left swing).
    const at = (t: number) => headings[Math.round(t / DT) - 1];
    const swing = Math.atan2(Math.sin(at(0.75) - at(0.25)), Math.cos(at(0.75) - at(0.25)));
    expect(swing).toBeCloseTo(-Math.PI / 6, 1); // 30° to the left
    // The rest (t=1..2s) is a real stop once the velocity decay bleeds off.
    expect(longestLull(speeds, mob.def.speed * 0.1)).toBeGreaterThan(0.5 / DT);
  });
});
