import { PETALS, type PetalDef } from "../data/petals";
import { RARITY_NAME, type Rarity } from "../data/rarity";

/** An inventory/loadout unit: a petal type at a specific rarity. */
export interface PetalItem {
  defId: string;
  rarity: Rarity;
}

export function itemDef(item: PetalItem): PetalDef {
  return PETALS[item.defId];
}

export function itemKey(item: PetalItem): string {
  return `${item.defId}@${item.rarity}`;
}

export function itemLabel(item: PetalItem): string {
  return `${RARITY_NAME[item.rarity]} ${PETALS[item.defId].name}`;
}

export function makeItem(defId: string, rarity: Rarity): PetalItem {
  return { defId, rarity };
}
