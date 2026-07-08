import type { Vec2 } from "./math";
import { approach } from "./math";

export class Camera {
  x = 0;
  y = 0;
  /** 0.5 = doubled field of view: the visible world span is twice as wide/tall
   *  as at zoom 1. */
  zoom = 0.5;

  /** Smoothly follow a world target. */
  follow(tx: number, ty: number, dt: number): void {
    this.x = approach(this.x, tx, 6, dt);
    this.y = approach(this.y, ty, 6, dt);
  }

  /** Apply the world transform to a context; all world-space drawing follows. */
  applyTransform(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }

  screenToWorld(sx: number, sy: number, viewW: number, viewH: number): Vec2 {
    return {
      x: (sx - viewW / 2) / this.zoom + this.x,
      y: (sy - viewH / 2) / this.zoom + this.y,
    };
  }
}
