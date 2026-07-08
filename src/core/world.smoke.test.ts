import { describe, it, expect } from "vitest";
import { World, WORLD_MIN_X, WORLD_MAX_X, WORLD_MIN_Y, WORLD_MAX_Y } from "./World";
import { Flower } from "../entities/Flower";
import { Mob } from "../entities/Mob";
import { MOBS } from "../data/mobs";
import { makeSpawner } from "../systems/spawn";
import { makeAI } from "../systems/ai";
import { makeItem } from "../game/items";
import { Rarity } from "../data/rarity";
import { AttackMode } from "./types";

function buildWorld(): World {
  const world = new World();
  world.spawner = makeSpawner(40);

  const player = new Flower("You", false);
  player.loadout = [makeItem("basic", Rarity.Common), makeItem("stinger", Rarity.Common)];
  player.rebuildPetals();
  player.intent = { moveDir: { x: 1, y: 0 }, mode: AttackMode.Attack };
  world.add(player);
  world.player = player;

  for (let i = 0; i < 4; i++) {
    const f = new Flower(`AI${i}`, true);
    f.ai = makeAI("aggressive");
    f.loadout = [makeItem("basic", Rarity.Common)];
    f.rebuildPetals();
    f.x = (i - 2) * 200;
    f.y = 100;
    world.add(f);
  }
  return world;
}

const finite = (n: number) => Number.isFinite(n);

describe("world simulation smoke test", () => {
  it("runs 1200 steps without NaN and keeps entities in-bounds", () => {
    const world = buildWorld();
    let picked = 0;
    world.events.onPickup = () => picked++;

    for (let i = 0; i < 1200; i++) {
      // Keep the player attacking and circling so combat happens.
      const a = i * 0.02;
      world.player.intent = {
        moveDir: { x: Math.cos(a), y: Math.sin(a) },
        mode: AttackMode.Attack,
      };
      world.update(1 / 60);
    }

    for (const f of world.flowers) {
      expect(finite(f.x) && finite(f.y) && finite(f.health)).toBe(true);
      expect(f.x).toBeGreaterThanOrEqual(WORLD_MIN_X - 1);
      expect(f.x).toBeLessThanOrEqual(WORLD_MAX_X + 1);
      expect(f.y).toBeGreaterThanOrEqual(WORLD_MIN_Y - 1);
      expect(f.y).toBeLessThanOrEqual(WORLD_MAX_Y + 1);
    }
    for (const m of world.mobs) {
      expect(finite(m.x) && finite(m.y) && finite(m.health)).toBe(true);
      expect(m.health).toBeGreaterThan(0);
    }

    // Spawner should have populated the arena.
    expect(world.mobs.length).toBeGreaterThan(10);
    expect(world.mobs.length).toBeLessThanOrEqual(world.spawner.maxMobs);
  });

  it("kills a mob and credits XP to the attacking flower", () => {
    // Deterministic: a single known Common mob next to a strong player, so the
    // result doesn't depend on random spawns/rarities.
    const world = new World();
    world.spawner = makeSpawner(0); // suppress random spawns

    const player = new Flower("You", false);
    player.loadout = [makeItem("basic", Rarity.Legendary), makeItem("basic", Rarity.Legendary)];
    player.rebuildPetals();
    world.add(player);
    world.player = player;

    const target = new Mob(MOBS.ladybug, Rarity.Common, makeAI("passive"));
    target.x = 110;
    target.y = 0;
    world.add(target);

    let killed = false;
    for (let i = 0; i < 1200 && !killed; i++) {
      player.x = target.x - 110;
      player.y = target.y;
      player.vx = 0;
      player.vy = 0;
      player.intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Attack };
      world.update(1 / 60);
      if (target.dead) killed = true;
    }

    expect(killed).toBe(true);
    expect(player.xp + (player.level - 1) * 1000).toBeGreaterThan(0);
  });

  it("corruption: doesn't orbit, flags the flower, and enables PvP kills", () => {
    const world = new World();
    world.spawner = makeSpawner(0);

    const player = new Flower("You", false);
    player.loadout = [
      makeItem("basic", Rarity.Legendary),
      makeItem("corruption", Rarity.Ultra),
    ];
    player.rebuildPetals();
    player.maxHealth = 1e9; // invincible, to isolate that the player kills the rival
    player.health = player.maxHealth;
    world.add(player);
    world.player = player;

    // Corruption is a non-orbiting modifier: only the heavy petal floats.
    expect(player.corrupted).toBe(true);
    expect(player.petals).toHaveLength(1);
    expect(world.anyCorrupted()).toBe(true);

    // A weak rival AI flower right next to the corrupted player.
    const rival = new Flower("Rival", true);
    rival.ai = makeAI("aggressive");
    rival.loadout = [makeItem("basic", Rarity.Rare)]; // top rarity Rare → drops a Rare basic
    rival.rebuildPetals();
    rival.x = 120;
    rival.y = 0;
    world.add(rival);

    let drops = 0;
    world.events.onPickup = () => drops++;

    let killed = false;
    for (let i = 0; i < 1500 && !killed; i++) {
      player.x = rival.x - 110;
      player.y = rival.y;
      player.vx = 0;
      player.vy = 0;
      player.intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Attack };
      world.update(1 / 60);
      if (rival.dead) killed = true;
    }

    expect(killed).toBe(true);
    // A Rare "basic" loot should have been flung out on the kill.
    expect(world.loot.some((l) => l.item.defId === "basic" && l.item.rarity === Rarity.Rare)).toBe(true);
  });

  it("neutral mobs ignore the flower until provoked, then give chase", () => {
    const world = new World();
    world.spawner = makeSpawner(0);

    const player = new Flower("You", false);
    player.loadout = []; // no petals, so the mob is never auto-struck
    player.rebuildPetals();
    player.x = 0;
    player.y = 0;
    world.add(player);
    world.player = player;

    // A neutral mob (beetle) standing well clear of the flower.
    const beetle = new Mob(MOBS.beetle, Rarity.Common, makeAI("neutral"));
    beetle.x = 420;
    beetle.y = 0;
    world.add(beetle);

    // Unprovoked: it should never enter a chase state over a short window.
    for (let i = 0; i < 60; i++) {
      player.intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };
      world.update(1 / 60);
      expect(beetle.ai.state).toBe("wander");
    }

    // Provoke it (as a flower hit would), then it should close the distance.
    const before = Math.hypot(beetle.x - player.x, beetle.y - player.y);
    beetle.provokeTimer = 10;
    let chased = false;
    for (let i = 0; i < 120; i++) {
      player.intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };
      world.update(1 / 60);
      if (beetle.ai.state === "chase") chased = true;
    }
    const after = Math.hypot(beetle.x - player.x, beetle.y - player.y);
    expect(chased).toBe(true);
    expect(after).toBeLessThan(before);
  });

  it("hornet fires missiles that fly toward and damage the player", () => {
    const world = new World();
    world.spawner = makeSpawner(0);

    const player = new Flower("You", false);
    player.loadout = []; // no petals, so nothing shoots the missiles down
    player.rebuildPetals();
    world.add(player);
    world.player = player;

    const hornet = new Mob(MOBS.hornet, Rarity.Common, makeAI("aggressive"));
    hornet.x = 360; // within the hornet's standoff range, so it fires
    hornet.y = 0;
    world.add(hornet);

    const startHp = player.health;
    let firedAtLeastOne = false;
    for (let i = 0; i < 600; i++) {
      player.intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };
      world.update(1 / 60);
      if (world.projectiles.length > 0) firedAtLeastOne = true;
    }

    expect(firedAtLeastOne).toBe(true);
    expect(player.health).toBeLessThan(startHp); // a missile connected
  });
});
