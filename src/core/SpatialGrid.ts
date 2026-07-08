import type { Entity } from "../entities/Entity";

/**
 * Uniform-grid broad phase. Rebuilt every frame (entity counts are small
 * enough that a full rebuild is simpler and cheaper than incremental upkeep).
 */
export class SpatialGrid<T extends Entity> {
  private cells = new Map<number, T[]>();
  private stamp = 0;
  constructor(private cellSize = 128) {}

  private key(cx: number, cy: number): number {
    // Pack two 16-bit signed cell coords into one number.
    return ((cx + 32768) << 16) | (cy + 32768);
  }

  clear(): void {
    this.cells.clear();
  }

  rebuild(entities: T[]): void {
    this.cells.clear();
    for (const e of entities) {
      if (e.dead) continue;
      // Insert into every cell the entity's bounding box overlaps, so large
      // entities (giant high-rarity mobs) are found by queries near any edge.
      const mincx = Math.floor((e.x - e.radius) / this.cellSize);
      const maxcx = Math.floor((e.x + e.radius) / this.cellSize);
      const mincy = Math.floor((e.y - e.radius) / this.cellSize);
      const maxcy = Math.floor((e.y + e.radius) / this.cellSize);
      for (let cx = mincx; cx <= maxcx; cx++) {
        for (let cy = mincy; cy <= maxcy; cy++) {
          const k = this.key(cx, cy);
          let bucket = this.cells.get(k);
          if (!bucket) {
            bucket = [];
            this.cells.set(k, bucket);
          }
          bucket.push(e);
        }
      }
    }
  }

  /** Collect entities in cells overlapping a circle of `radius` around (x,y).
   *  Deduped: an entity spanning several queried cells appears once. */
  query(x: number, y: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const s = ++this.stamp;
    const mincx = Math.floor((x - radius) / this.cellSize);
    const maxcx = Math.floor((x + radius) / this.cellSize);
    const mincy = Math.floor((y - radius) / this.cellSize);
    const maxcy = Math.floor((y + radius) / this.cellSize);
    for (let cx = mincx; cx <= maxcx; cx++) {
      for (let cy = mincy; cy <= maxcy; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (bucket) {
          for (const e of bucket) {
            if (e.qstamp === s) continue;
            e.qstamp = s;
            out.push(e);
          }
        }
      }
    }
    return out;
  }
}
