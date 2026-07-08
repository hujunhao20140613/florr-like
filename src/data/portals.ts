import { GARDEN, OCEAN, DESERT, JUNGLE, type BiomeDef } from "./biomes";
import { TAU } from "../core/math";

/**
 * Zone borders are impassable; portals are the only way between biomes. Each
 * pair of edge-adjacent zones gets a two-way portal pair straddling the
 * midpoint of their shared border, one portal a short inset inside each zone.
 * (Desert and Ocean touch only at a corner, so they get no portals.)
 */
export interface PortalDef {
  id: string;
  /** Zone this portal stands in. */
  biome: BiomeDef;
  x: number;
  y: number;
  /** id of the paired portal in the adjacent zone. */
  dest: string;
}

/** Swirl radius: a flower inside is dragged (carried + pulled inward). */
export const PORTAL_RADIUS = 60;
/** Charging zone: the teleport countdown only runs closer to the center than
 *  this (and resets the moment the flower drifts back out). */
export const PORTAL_CORE = PORTAL_RADIUS / 2;
/** Seconds a flower must stay inside the core before the portal fires. */
export const PORTAL_DWELL = 2;
/** Post-teleport grace: no damage taken, no mob aggro, portals locked. */
export const PORTAL_INVULN = 3;
/** Swirl angular speed: one full clockwise turn per second (canvas y points
 *  down, so a positive angle is clockwise). Spins the sprite and carries any
 *  flower standing inside. */
export const PORTAL_SPIN = TAU;
/** Inward pull on a flower inside (px/s): edge to center in 1.5s if it stays. */
export const PORTAL_PULL = PORTAL_RADIUS / 1.5;

/** Portal center's distance from the shared border (hugs the wall, with just
 *  enough room that the activation circle stays fully inside the zone). */
const INSET = 90;

/** Build the two-way pair for zones sharing a full edge (a left/above b). */
function pair(a: BiomeDef, b: BiomeDef): [PortalDef, PortalDef] {
  const idA = `${a.id}->${b.id}`;
  const idB = `${b.id}->${a.id}`;
  if (a.x1 === b.x0) {
    // Vertical border: midpoint of the shared y-range.
    const my = (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2;
    return [
      { id: idA, biome: a, x: a.x1 - INSET, y: my, dest: idB },
      { id: idB, biome: b, x: b.x0 + INSET, y: my, dest: idA },
    ];
  }
  // Horizontal border: midpoint of the shared x-range.
  const mx = (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2;
  return [
    { id: idA, biome: a, x: mx, y: a.y1 - INSET, dest: idB },
    { id: idB, biome: b, x: mx, y: b.y0 + INSET, dest: idA },
  ];
}

export const PORTALS: PortalDef[] = [
  ...pair(GARDEN, OCEAN),
  ...pair(GARDEN, DESERT),
  ...pair(OCEAN, JUNGLE),
  ...pair(DESERT, JUNGLE),
];

const BY_ID = new Map(PORTALS.map((p) => [p.id, p]));

export function portalById(id: string): PortalDef {
  return BY_ID.get(id)!;
}

/** The portal whose activation circle contains (x, y), if any. */
export function portalAt(x: number, y: number): PortalDef | null {
  for (const p of PORTALS) {
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy <= PORTAL_RADIUS * PORTAL_RADIUS) return p;
  }
  return null;
}
