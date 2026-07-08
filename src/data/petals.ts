/** heal = rose-style charge burst; regen = continuous HP/sec; poison = DoT. */
export type PetalAbility = "heal" | "poison" | "regen";

export interface PetalDef {
  id: string;
  name: string;
  /** Base stats at Common rarity; scaled by RARITY_MULT. */
  baseDamage: number;
  baseHealth: number;
  /** Seconds to re-grow after being broken. */
  reload: number;
  /** Petal collision radius. */
  radius: number;
  ability?: PetalAbility;
  /** heal: HP per burst. regen: HP/sec. poison: damage/sec applied per hit. */
  abilityValue?: number;
  /** Seconds a poison application lasts. */
  abilityDuration?: number;
  /** If true, durability stays at baseHealth regardless of rarity. */
  fixedHealth?: boolean;
  /** Extra attraction this petal grants the flower (homing pull toward mobs). */
  attraction?: number;
  /** Corruption: also attacks rival flowers; can't be unequipped while alive. */
  corrupt?: boolean;
  color: string;
}

/** Placeholder stats for the new petals that have no tuned attributes yet. */
const PLACEHOLDER = { baseDamage: 10, baseHealth: 10, reload: 2.5, radius: 8 };

export const PETALS: Record<string, PetalDef> = {
  // --- Kept, fully-tuned petals ----------------------------------------
  basic: {
    id: "basic",
    name: "Basic",
    baseDamage: 10,
    baseHealth: 10,
    reload: 2.5,
    radius: 8,
    color: "#ffffff",
  },
  iris: {
    id: "iris",
    name: "Iris",
    baseDamage: 5,
    baseHealth: 5,
    reload: 5,
    radius: 8,
    ability: "poison",
    abilityValue: 70, // TOTAL poison damage, dealt over abilityDuration
    abilityDuration: 3,
    color: "#a14fd6",
  },
  corruption: {
    id: "corruption",
    name: "Corruption",
    baseDamage: 15,
    baseHealth: 10,
    reload: 2.5,
    radius: 9,
    corrupt: true,
    color: "#4a0e5c",
  },
  leaf: {
    id: "leaf",
    name: "Leaf",
    baseDamage: 16,
    baseHealth: 12,
    reload: 1.8,
    radius: 8,
    ability: "regen",
    abilityValue: 1, // HP/sec while orbiting (scales with rarity)
    color: "#5fbf4f",
  },

  // --- New petals (no tuned attributes yet, placeholder stats) ----------
  glass: { id: "glass", name: "Glass", ...PLACEHOLDER, color: "#bfe3ec" },
  clover: { id: "clover", name: "Clover", ...PLACEHOLDER, color: "#3fae5a" },
  faster: { id: "faster", name: "Faster", ...PLACEHOLDER, color: "#d36cd1" },
  web: { id: "web", name: "Web", ...PLACEHOLDER, color: "#dfe3e6" },
  third_eye: { id: "third_eye", name: "Third Eye", ...PLACEHOLDER, color: "#7b5cff" },
  stinger: { id: "stinger", name: "Stinger", ...PLACEHOLDER, color: "#2b2b2b" },
  pollen: { id: "pollen", name: "Pollen", ...PLACEHOLDER, color: "#f4d35e" },
  honey: { id: "honey", name: "Honey", ...PLACEHOLDER, color: "#e6a417" },
  missile: { id: "missile", name: "Missile", ...PLACEHOLDER, color: "#5a5a5a" },
  antennae: { id: "antennae", name: "Antennae", ...PLACEHOLDER, color: "#8a6d3b" },
  orange: { id: "orange", name: "Orange", ...PLACEHOLDER, color: "#ff9f1c" },
  privet: { id: "privet", name: "Privet", ...PLACEHOLDER, color: "#2f7d4f" },
  beetle_egg: { id: "beetle_egg", name: "Beetle Egg", ...PLACEHOLDER, color: "#b08f5a" },
  pincer: { id: "pincer", name: "Pincer", ...PLACEHOLDER, color: "#c0392b" },
  cactus: { id: "cactus", name: "Cactus", ...PLACEHOLDER, color: "#4caf50" },
  sand: { id: "sand", name: "Sand", ...PLACEHOLDER, color: "#e0c178" },
  stick: { id: "stick", name: "Stick", ...PLACEHOLDER, color: "#8b5a2b" },
  claw: { id: "claw", name: "Claw", ...PLACEHOLDER, color: "#d35400" },
  sponge: { id: "sponge", name: "Sponge", ...PLACEHOLDER, color: "#f3d65b" },
  coral: { id: "coral", name: "Coral", ...PLACEHOLDER, color: "#ff7f7f" },
  jelly: { id: "jelly", name: "Jelly", ...PLACEHOLDER, color: "#c08ff0" },
  lightning: { id: "lightning", name: "Lightning", ...PLACEHOLDER, color: "#ffe066" },
  starfish: { id: "starfish", name: "Starfish", ...PLACEHOLDER, color: "#f0915a" },
};

export const PETAL_IDS = Object.keys(PETALS);
