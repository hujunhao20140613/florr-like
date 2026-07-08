export enum Rarity {
  Common = 0,
  Unusual = 1,
  Rare = 2,
  Epic = 3,
  Legendary = 4,
  Mythic = 5,
  Ultra = 6,
}

export const RARITY_ORDER: Rarity[] = [
  Rarity.Common,
  Rarity.Unusual,
  Rarity.Rare,
  Rarity.Epic,
  Rarity.Legendary,
  Rarity.Mythic,
  Rarity.Ultra,
];

export const MAX_RARITY = Rarity.Ultra;

export const RARITY_NAME: Record<Rarity, string> = {
  [Rarity.Common]: "Common",
  [Rarity.Unusual]: "Unusual",
  [Rarity.Rare]: "Rare",
  [Rarity.Epic]: "Epic",
  [Rarity.Legendary]: "Legendary",
  [Rarity.Mythic]: "Mythic",
  [Rarity.Ultra]: "Ultra",
};

/** Stat multiplier applied to a petal's base stats for each rarity (3^tier). */
export const RARITY_MULT: Record<Rarity, number> = {
  [Rarity.Common]: 1,
  [Rarity.Unusual]: 3,
  [Rarity.Rare]: 9,
  [Rarity.Epic]: 27,
  [Rarity.Legendary]: 81,
  [Rarity.Mythic]: 243,
  [Rarity.Ultra]: 729,
};

/** Mob HEALTH scales on its own curve (steeper than the petal multiplier). */
export const MOB_HEALTH_MULT: Record<Rarity, number> = {
  [Rarity.Common]: 1,
  [Rarity.Unusual]: 3.75,
  [Rarity.Rare]: 13.5,
  [Rarity.Epic]: 54,
  [Rarity.Legendary]: 324,
  [Rarity.Mythic]: 3159,
  [Rarity.Ultra]: 145800,
};

/** Mob DIAMETER (radius) scales with rarity — higher rarities are bigger. */
export const MOB_SIZE_MULT: Record<Rarity, number> = {
  [Rarity.Common]: 1,
  [Rarity.Unusual]: 1.5,
  [Rarity.Rare]: 3,
  [Rarity.Epic]: 5,
  [Rarity.Legendary]: 10,
  [Rarity.Mythic]: 25,
  [Rarity.Ultra]: 50,
};

export const RARITY_COLOR: Record<Rarity, string> = {
  [Rarity.Common]: "#7eef6d",
  [Rarity.Unusual]: "#ffe65d",
  [Rarity.Rare]: "#4d52e3",
  [Rarity.Epic]: "#861fde",
  [Rarity.Legendary]: "#db1f1f",
  [Rarity.Mythic]: "#1fdbdb",
  [Rarity.Ultra]: "#ff44cc",
};

export function nextRarity(r: Rarity): Rarity | null {
  return r < MAX_RARITY ? ((r + 1) as Rarity) : null;
}
