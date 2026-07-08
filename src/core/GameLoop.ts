const STEP = 1000 / 60; // fixed physics step (ms)
const MAX_FRAME = 200; // clamp to avoid spiral-of-death after tab switch

/** Fixed-timestep update with a variable render, decoupled from frame rate. */
export class GameLoop {
  private acc = 0;
  private last = 0;
  private running = false;

  constructor(
    private update: (dt: number) => void,
    private render: () => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    let elapsed = now - this.last;
    this.last = now;
    if (elapsed > MAX_FRAME) elapsed = MAX_FRAME;
    this.acc += elapsed;

    while (this.acc >= STEP) {
      this.update(STEP / 1000);
      this.acc -= STEP;
    }
    this.render();
    requestAnimationFrame(this.frame);
  };
}
