import { Team } from "../core/types";

let nextId = 1;

export type EntityKind = "flower" | "mob" | "loot" | "missile";

export abstract class Entity {
  readonly id: number = nextId++;
  abstract readonly kind: EntityKind;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  radius = 10;
  team: Team = Team.Mob;
  dead = false;
  /** Scratch field used by SpatialGrid.query to dedup multi-cell entities. */
  qstamp = 0;
}
