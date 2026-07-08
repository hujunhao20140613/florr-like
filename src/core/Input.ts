import { AttackMode, type Intent } from "./types";
import type { Camera } from "./Camera";

/**
 * Translates raw mouse/keyboard into an Intent identical in shape to what the
 * AI produces, so the movement pipeline treats player and bot uniformly.
 *
 * Movement: WASD if any key is held, otherwise move toward the mouse (florr
 * style). Left mouse = attack, right mouse = defend.
 */
export class Input {
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private leftDown = false;
  private rightDown = false;

  private viewW = 0;
  private viewH = 0;

  attach(canvas: HTMLCanvasElement): void {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
    });
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) this.leftDown = true;
      if (e.button === 2) this.rightDown = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.leftDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  setViewport(w: number, h: number): void {
    this.viewW = w;
    this.viewH = h;
  }

  isKey(k: string): boolean {
    return this.keys.has(k);
  }

  consumePressed(k: string): boolean {
    if (this.keys.has(k)) {
      this.keys.delete(k);
      return true;
    }
    return false;
  }

  /** Build the player's Intent for this frame, given the flower's world pos.
   *  When `keyboardMove` is false the WASD/arrow keys are ignored and movement
   *  is mouse-only (the 使用键盘移动 setting). */
  intent(flowerX: number, flowerY: number, camera: Camera, keyboardMove = true): Intent {
    let dx = 0;
    let dy = 0;
    if (keyboardMove) {
      if (this.keys.has("w") || this.keys.has("arrowup")) dy -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) dy += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) dx -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) dx += 1;
    }

    if (dx === 0 && dy === 0) {
      const w = this.camWorld(camera);
      const mdx = w.x - flowerX;
      const mdy = w.y - flowerY;
      const d = Math.hypot(mdx, mdy);
      if (d > 24) {
        dx = mdx;
        dy = mdy;
      }
    }

    let mode = AttackMode.Normal;
    if (this.leftDown) mode = AttackMode.Attack;
    else if (this.rightDown) mode = AttackMode.Defend;

    return { moveDir: { x: dx, y: dy }, mode };
  }

  private camWorld(camera: Camera) {
    return camera.screenToWorld(this.mouseX, this.mouseY, this.viewW, this.viewH);
  }
}
