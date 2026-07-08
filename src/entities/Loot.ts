import { Entity } from "./Entity";
import { Team } from "../core/types";
import type { PetalItem } from "../game/items";

export class Loot extends Entity {
  readonly kind = "loot" as const;
  override team = Team.Flower; // neutral; only matters that it's not a mob target
  override radius = 12;

  item: PetalItem;
  /** Seconds before it despawns. */
  ttl = 20;
  /** Brief spawn delay before it can be picked up (so it flings out first). */
  spawnLock = 0.3;

  constructor(item: PetalItem, x: number, y: number) {
    super();
    this.item = item;
    this.x = x;
    this.y = y;
  }
}
