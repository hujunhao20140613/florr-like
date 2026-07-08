import type { Vec2 } from "./math";

/** Petal attack/defend mode — drives orbit radius. */
export enum AttackMode {
  Normal = "normal",
  Attack = "attack",
  Defend = "defend",
}

/**
 * Player input and AI both produce an Intent. The movement + orbit pipeline
 * consumes it without caring whether a human or a bot generated it.
 */
export interface Intent {
  /** Desired move direction (not necessarily normalized; zero = stand still). */
  moveDir: Vec2;
  mode: AttackMode;
}

export const NO_INTENT: Intent = { moveDir: { x: 0, y: 0 }, mode: AttackMode.Normal };

/** Team alignment for combat filtering. */
export enum Team {
  Flower = "flower",
  Mob = "mob",
}
