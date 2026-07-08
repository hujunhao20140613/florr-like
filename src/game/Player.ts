import type { Flower } from "../entities/Flower";
import { itemKey, type PetalItem } from "./items";

/** Aggregated inventory stack for UI display. */
export interface InvStack {
  defId: string;
  rarity: number;
  count: number;
}

/**
 * Wraps the human player's flower with the petal bag and equip/inventory
 * operations. AI flowers don't have a Player — they use a fixed loadout.
 */
export class Player {
  flower: Flower;
  /** Unequipped petals. */
  inventory: PetalItem[] = [];

  constructor(flower: Flower) {
    this.flower = flower;
  }

  addItem(item: PetalItem): void {
    this.inventory.push(item);
  }

  /** Group inventory by (defId, rarity) for display, preserving discovery order. */
  stacks(): InvStack[] {
    const map = new Map<string, InvStack>();
    for (const it of this.inventory) {
      const k = itemKey(it);
      const s = map.get(k);
      if (s) s.count++;
      else map.set(k, { defId: it.defId, rarity: it.rarity, count: 1 });
    }
    return [...map.values()];
  }

  /** Remove `n` items matching (defId,rarity). Returns how many were removed. */
  removeMatching(defId: string, rarity: number, n: number): number {
    let removed = 0;
    for (let i = this.inventory.length - 1; i >= 0 && removed < n; i--) {
      const it = this.inventory[i];
      if (it.defId === defId && it.rarity === rarity) {
        this.inventory.splice(i, 1);
        removed++;
      }
    }
    return removed;
  }

  countMatching(defId: string, rarity: number): number {
    let c = 0;
    for (const it of this.inventory) {
      if (it.defId === defId && it.rarity === rarity) c++;
    }
    return c;
  }
}
