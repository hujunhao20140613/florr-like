import type { Player } from "./Player";
import type { Rarity } from "../data/rarity";
import { craft, CRAFT_COUNT } from "./crafting";
import { makeItem } from "./items";
import { PETALS } from "../data/petals";

/**
 * Mutating game operations driven by the UI. Keeps the DOM layer from poking
 * entity internals directly; everything funnels through here and re-syncs the
 * live petal ring.
 */
export class GameActions {
  constructor(private player: Player) {}

  /** Equip one petal (defId,rarity) from inventory into a loadout slot. */
  equip(slot: number, defId: string, rarity: Rarity): boolean {
    const f = this.player.flower;
    if (slot < 0 || slot >= f.loadout.length) return false;
    if (this.player.removeMatching(defId, rarity, 1) === 0) return false;

    const displaced = f.loadout[slot];
    if (displaced) this.player.addItem(displaced);
    f.loadout[slot] = makeItem(defId, rarity);
    f.rebuildPetals();
    return true;
  }

  /** Move a petal from a loadout slot back into the inventory. */
  unequip(slot: number): boolean {
    const f = this.player.flower;
    const item = f.loadout[slot];
    if (!item) return false;
    // Corruption can't be removed while the flower is alive.
    if (PETALS[item.defId].corrupt && !f.dead) return false;
    f.loadout[slot] = null;
    this.player.addItem(item);
    f.rebuildPetals();
    return true;
  }

  /** Auto-fill empty slots from inventory (best rarity first). */
  autoEquip(): void {
    const f = this.player.flower;
    const stacks = this.player
      .stacks()
      .slice()
      .sort((a, b) => b.rarity - a.rarity);
    for (let slot = 0; slot < f.loadout.length; slot++) {
      if (f.loadout[slot]) continue;
      const s = stacks.find((st) => st.count > 0);
      if (!s) break;
      if (this.equip(slot, s.defId, s.rarity as Rarity)) s.count--;
    }
  }

  /** Try to craft a 5-stack; returns whether it succeeded (for UI feedback). */
  craftStack(defId: string, rarity: Rarity): { attempted: boolean; success: boolean } {
    if (this.player.countMatching(defId, rarity) < CRAFT_COUNT) {
      return { attempted: false, success: false };
    }
    this.player.removeMatching(defId, rarity, CRAFT_COUNT);
    const outcome = craft(defId, rarity);
    for (const it of outcome.returned) this.player.addItem(it);
    if (outcome.produced) this.player.addItem(outcome.produced);
    return { attempted: true, success: outcome.success };
  }
}
