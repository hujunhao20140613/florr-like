import { describe, it, expect } from "vitest";
import { MOBS } from "./mobs";
import { PETALS } from "./petals";

describe("mob loot tables", () => {
  it("only reference petals that exist", () => {
    for (const mob of Object.values(MOBS)) {
      for (const entry of mob.lootTable) {
        expect(PETALS[entry.petalId], `${mob.id} → ${entry.petalId}`).toBeDefined();
      }
    }
  });

  it("never drop basic (it's a starter-only petal)", () => {
    for (const mob of Object.values(MOBS)) {
      for (const entry of mob.lootTable) {
        expect(entry.petalId).not.toBe("basic");
      }
    }
  });
});
