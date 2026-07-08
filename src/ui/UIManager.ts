import type { Player } from "../game/Player";
import type { GameActions } from "../game/actions";
import type { World } from "../core/World";
import { PETALS } from "../data/petals";
import { MOBS, CALIBRATED_MOBS } from "../data/mobs";
import { mobStats } from "../data/stats";
import { dropDistribution } from "../game/loot";
import { RARITY_COLOR, RARITY_NAME, RARITY_ORDER, RARITY_MULT, MAX_RARITY, type Rarity } from "../data/rarity";
import { CRAFT_COUNT, CRAFT_CHANCE } from "../game/crafting";
import { drawBug } from "../render/bugs";
import {
  TALENTS,
  talentState,
  costToLevel,
  canUpgradeTo,
  upgradeTalentTo,
  type TalentId,
  type TalentDef,
} from "../game/talents";

type Mode = "none" | "bag" | "craft" | "bestiary" | "talents";

/** Bestiary grid columns: a leading mob-art cell + one column per rarity.
 *  Rows are mob species, so every column lines up to a single rarity. */
const BESTIARY_COLS = 1 + RARITY_ORDER.length;

interface CardItem {
  defId: string;
  rarity: Rarity;
  count: number;
}

/**
 * florr.io-style 背包 (blue) and 合成 (brown) panels. Click-driven: click a bag
 * petal to equip it to the first empty hotbar slot; in the craft panel click a
 * stack to select it, then 合成. Unequipping is handled by clicking the canvas
 * hotbar (wired in main.ts). The view is a pure function of Player state and is
 * rebuilt on each refresh.
 */
export class UIManager {
  private root: HTMLElement;
  private mode: Mode = "none";
  private toast?: HTMLElement;

  // 背包 controls.
  private stackSame = true;
  private search = "";
  // 合成 selection.
  private craftSel: { defId: string; rarity: Rarity } | null = null;

  // 天赋 long-press state.
  private holdTimer?: number;
  private holdEl?: HTMLElement;
  // 天赋 radial-web pan offset (persisted across re-renders; null = center on
  // the flower root the first time the panel is measured).
  private talPan: { x: number; y: number } | null = null;

  private tip: HTMLElement;

  constructor(
    private player: Player,
    private actions: GameActions,
    mount: HTMLElement,
    private world: World,
  ) {
    this.root = document.createElement("div");
    this.root.id = "ui-panel";
    this.root.style.display = "none";
    mount.appendChild(this.root);

    this.toast = document.createElement("div");
    this.toast.id = "ui-toast";
    mount.appendChild(this.toast);

    this.tip = document.createElement("div");
    this.tip.id = "bestiary-tip";
    this.tip.style.display = "none";
    mount.appendChild(this.tip);
  }

  isOpen(): boolean {
    return this.mode !== "none";
  }

  /** Legacy single-key toggle (kept so existing callers don't break) → 背包. */
  toggle(): void {
    this.toggleBag();
  }

  toggleBag(): void {
    this.mode = this.mode === "bag" ? "none" : "bag";
    this.apply();
  }

  toggleCraft(): void {
    this.mode = this.mode === "craft" ? "none" : "craft";
    this.apply();
  }

  toggleBestiary(): void {
    this.mode = this.mode === "bestiary" ? "none" : "bestiary";
    this.apply();
  }

  toggleTalents(): void {
    this.mode = this.mode === "talents" ? "none" : "talents";
    this.apply();
  }

  close(): void {
    this.mode = "none";
    this.apply();
  }

  private apply(): void {
    this.cancelHold();
    this.root.style.display = this.mode === "none" ? "none" : "block";
    this.tip.style.display = "none";
    if (this.mode !== "none") this.refresh();
  }

  private showToast(msg: string, color: string): void {
    if (!this.toast) return;
    this.toast.textContent = msg;
    this.toast.style.color = color;
    this.toast.style.opacity = "1";
    window.setTimeout(() => {
      if (this.toast) this.toast.style.opacity = "0";
    }, 1200);
  }

  /** Current bag contents as cards, honoring the stack toggle + search filter. */
  private cards(): CardItem[] {
    let items: CardItem[] = this.stackSame
      ? this.player.stacks().map((s) => ({ defId: s.defId, rarity: s.rarity as Rarity, count: s.count }))
      : this.player.inventory.map((it) => ({ defId: it.defId, rarity: it.rarity, count: 1 }));
    const q = this.search.trim().toLowerCase();
    if (q) items = items.filter((c) => PETALS[c.defId].name.toLowerCase().includes(q) || c.defId.includes(q));
    return items.sort((a, b) => b.rarity - a.rarity || a.defId.localeCompare(b.defId));
  }

  private cardHtml(c: CardItem, disabled = false): string {
    const def = PETALS[c.defId];
    const rc = RARITY_COLOR[c.rarity];
    const tip = disabled
      ? `${RARITY_NAME[c.rarity]} ${def.name} ×${c.count} — need ${CRAFT_COUNT} to craft`
      : `${RARITY_NAME[c.rarity]} ${def.name} ×${c.count}`;
    return `<div class="petal-card${disabled ? " disabled" : ""}" data-def="${c.defId}" data-rarity="${c.rarity}"
                 style="background:${rc}" title="${tip}">
              ${c.count > 1 ? `<span class="pc-count">x${c.count}</span>` : ""}
              <span class="pc-icon" style="background:${def.color}"></span>
              <span class="pc-name">${def.name}</span>
            </div>`;
  }

  refresh(): void {
    if (this.mode === "bag") this.renderBag();
    else if (this.mode === "craft") this.renderCraft();
    else if (this.mode === "bestiary") this.renderBestiary();
    else if (this.mode === "talents") this.renderTalents();
  }

  // --- 背包 (blue) ------------------------------------------------------
  private renderBag(): void {
    const cards = this.cards();
    let body: string;
    if (!cards.length) {
      body = `<div class="empty-note">Your inventory is empty — go fight some bugs!</div>`;
    } else {
      // Group by rarity (high → low), one section each.
      const sections: string[] = [];
      for (let i = RARITY_ORDER.length - 1; i >= 0; i--) {
        const r = RARITY_ORDER[i];
        const group = cards.filter((c) => c.rarity === r);
        if (!group.length) continue;
        sections.push(
          `<div class="rarity-head" style="color:${RARITY_COLOR[r]}">${RARITY_NAME[r]}</div>
           <div class="petal-grid">${group.map((c) => this.cardHtml(c)).join("")}</div>`,
        );
      }
      body = sections.join("");
    }

    this.root.className = "panel-bag";
    this.root.innerHTML = `
      <div class="panel-head">
        <h2>Inventory</h2>
        <button class="panel-x" title="Close">✕</button>
      </div>
      <div class="panel-sub">Click a petal to equip · click an equipped slot to remove</div>
      <div class="bag-controls">
        <label class="chk"><input type="checkbox" id="stack-same" ${this.stackSame ? "checked" : ""}/> Stack</label>
        <input type="text" id="bag-search" class="search" placeholder="Search petals…" value="${this.search}"/>
      </div>
      <div class="panel-body">${body}</div>`;

    this.bindCommon();
    const stack = this.root.querySelector<HTMLInputElement>("#stack-same");
    if (stack) stack.onchange = () => { this.stackSame = stack.checked; this.renderBag(); };
    const search = this.root.querySelector<HTMLInputElement>("#bag-search");
    if (search) {
      search.oninput = () => { this.search = search.value; this.renderBag(); };
      // Keep focus/caret after re-render.
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
    this.root.querySelectorAll<HTMLElement>(".petal-card").forEach((el) => {
      el.onclick = () => this.equipCard(el.dataset.def!, Number(el.dataset.rarity) as Rarity);
    });
  }

  private equipCard(defId: string, rarity: Rarity): void {
    const slot = this.player.flower.loadout.findIndex((s) => s === null);
    if (slot < 0) {
      this.showToast("No empty slot", "#ffe65d");
      return;
    }
    this.actions.equip(slot, defId, rarity);
    this.renderBag();
  }

  // --- 合成 (brown) -----------------------------------------------------
  private renderCraft(): void {
    const sel = this.craftSel;
    const have = sel ? this.player.countMatching(sel.defId, sel.rarity) : 0;
    const canCraft = !!sel && have >= CRAFT_COUNT && sel.rarity < MAX_RARITY;
    const rate = sel ? Math.round((CRAFT_CHANCE[sel.rarity] ?? 0) * 100) : null;

    const slots: string[] = [];
    for (let i = 0; i < CRAFT_COUNT; i++) {
      if (sel) {
        const def = PETALS[sel.defId];
        const filled = i < Math.min(CRAFT_COUNT, have);
        slots.push(
          `<div class="craft-slot ${filled ? "filled" : ""}" style="${filled ? `background:${RARITY_COLOR[sel.rarity]}` : ""}">
             ${filled ? `<span class="pc-icon" style="background:${def.color}"></span>` : ""}
           </div>`,
        );
      } else {
        slots.push(`<div class="craft-slot"></div>`);
      }
    }

    // A petal is craftable only with at least CRAFT_COUNT of it and below max
    // rarity; everything else is shown greyed-out and can't be selected.
    const cards = this.cards();
    const craftable = (c: CardItem) => c.count >= CRAFT_COUNT && c.rarity < MAX_RARITY;
    const bag = cards.length
      ? `<div class="petal-grid">${cards.map((c) => this.cardHtml(c, !craftable(c))).join("")}</div>`
      : `<div class="empty-note">No craftable petals in your inventory</div>`;

    this.root.className = "panel-craft";
    this.root.innerHTML = `
      <div class="panel-head">
        <h2>Craft</h2>
        <button class="panel-x" title="Close">✕</button>
      </div>
      <div class="craft-top">
        <div class="craft-pentagon">${slots.join("")}</div>
        <div class="craft-go">
          <button class="craft-btn" ${canCraft ? "" : "disabled"}>Craft</button>
          <div class="craft-rate">${rate === null ? "?" : rate}% success chance</div>
        </div>
      </div>
      <div class="craft-info">
        Combine 5 of the same petal to craft an upgrade
        <div class="craft-warn">Failure destroys 1–4 petals</div>
      </div>
      <div class="panel-body">${bag}</div>`;

    this.bindCommon();
    this.root.querySelectorAll<HTMLElement>(".petal-card:not(.disabled)").forEach((el) => {
      el.onclick = () => {
        this.craftSel = { defId: el.dataset.def!, rarity: Number(el.dataset.rarity) as Rarity };
        this.renderCraft();
      };
    });
    const go = this.root.querySelector<HTMLButtonElement>(".craft-btn");
    if (go && canCraft) {
      go.onclick = () => {
        this.actions.craftStack(sel!.defId, sel!.rarity);
        // Success/failure is shown by the grid updating — no toast text.
        // Drop selection if the stack ran out.
        if (this.player.countMatching(sel!.defId, sel!.rarity) < CRAFT_COUNT) this.craftSel = null;
        this.renderCraft();
      };
    }
  }

  private bindCommon(): void {
    const x = this.root.querySelector<HTMLButtonElement>(".panel-x");
    if (x) x.onclick = () => this.close();
  }

  // --- 天赋 (florr.io radial web) --------------------------------------
  /** How long (ms) to hold on a node before it upgrades. */
  private static readonly HOLD_MS = 1000;
  /** White glyph per talent type (shown inside the orb). */
  private static readonly TALENT_ICON: Record<TalentId, string> = {
    health: "✚",
    rotation: "❋",
    reload: "⟳",
    loadout: "▦",
  };
  /** Branch fan direction (degrees from straight up; negative = left). The four
   *  talents radiate from the flower root like florr's talent web. */
  private static readonly TALENT_ANGLE: Record<TalentId, number> = {
    health: -52,
    rotation: -18,
    reload: 18,
    loadout: 52,
  };
  // Inner web geometry (world space, pannable via drag).
  private static readonly TAL_CW = 1000;
  private static readonly TAL_CH = 820;
  private static readonly TAL_ROOTX = 500;
  private static readonly TAL_ROOTY = 720;
  private static readonly TAL_R0 = 100;
  private static readonly TAL_STEP = 84;

  private renderTalents(): void {
    const U = UIManager;
    // Build the radial web: the flower sits at the root; each talent is a branch
    // of quality orbs radiating outward, joined by dashed connectors. Holding a
    // distant orb skip-levels and pays the whole path.
    const defs = TALENTS as TalentDef[];
    const lines: string[] = [];
    const orbs: string[] = [];
    for (const t of defs) {
      const cur = talentState.levels[t.id];
      const ang = (U.TALENT_ANGLE[t.id] * Math.PI) / 180;
      let px = U.TAL_ROOTX;
      let py = U.TAL_ROOTY;
      for (let lvl = 1; lvl <= t.maxLevel; lvl++) {
        const d = U.TAL_R0 + (lvl - 1) * U.TAL_STEP;
        const x = U.TAL_ROOTX + Math.sin(ang) * d;
        const y = U.TAL_ROOTY - Math.cos(ang) * d;
        lines.push(
          `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="tconn3 ${cur >= lvl ? "on" : ""}"/>`,
        );
        const owned = cur >= lvl;
        const isNext = lvl === cur + 1;
        const reachable = canUpgradeTo(t.id, lvl);
        const cost = costToLevel(t.id, lvl);
        const r = (lvl - 1) as Rarity;
        const cls = owned ? "owned" : isNext ? "next" : "future";
        orbs.push(
          `<button class="tnode3 ${cls} ${reachable ? "reachable" : ""}"
             data-id="${t.id}" data-level="${lvl}"
             style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--rc:${RARITY_COLOR[r]}">
             <span class="tnode3-ic">${U.TALENT_ICON[t.id]}</span>
             ${owned ? "" : `<span class="tnode3-cost">${cost}</span>`}
           </button>`,
        );
        px = x;
        py = y;
      }
    }

    const f = this.player.flower;
    this.root.className = "panel-talents";
    this.root.innerHTML = `
      <div class="panel-head">
        <h2>Talents</h2>
        <button class="panel-x" title="Close">✕</button>
      </div>
      <div class="tal-tp"><b>${talentState.points}</b> TP</div>
      <div class="tal-view">
        <div class="tal-canvas" style="width:${U.TAL_CW}px;height:${U.TAL_CH}px">
          <svg class="tal-lines" viewBox="0 0 ${U.TAL_CW} ${U.TAL_CH}" width="${U.TAL_CW}" height="${U.TAL_CH}">${lines.join("")}</svg>
          <div class="tal-root" style="left:${U.TAL_ROOTX}px;top:${U.TAL_ROOTY}px"></div>
          ${orbs.join("")}
        </div>
      </div>
      <div class="tal-stats">
        <div>Flower Health: <b>${Math.round(f.maxHealth)}</b></div>
        <div>Body Damage: <b>${(f.bodyDamage / 5).toFixed(2)}</b></div>
      </div>`;

    this.bindCommon();
    this.wireTalentNodes();
    this.wireTalentPan();
  }

  /** Hold-to-unlock + hover tooltip on each orb. */
  private wireTalentNodes(): void {
    this.root.querySelectorAll<HTMLButtonElement>(".tnode3[data-id]").forEach((el) => {
      const id = el.dataset.id as TalentId;
      const level = Number(el.dataset.level);
      el.addEventListener("pointerdown", (e) => {
        e.stopPropagation(); // don't start a pan drag
        e.preventDefault();
        if (!canUpgradeTo(id, level)) return;
        this.beginHold(el, () => {
          upgradeTalentTo(id, level, this.player.flower);
          this.renderTalents(); // success shown by the orb filling in
        });
      });
      el.addEventListener("pointerup", () => this.cancelHold());
      el.addEventListener("pointercancel", () => this.cancelHold());
      el.addEventListener("mouseenter", () => {
        this.tip.innerHTML = this.talentTip(id, level);
        this.tip.style.display = "block";
      });
      el.addEventListener("mousemove", (e) => {
        this.tip.style.left = `${e.clientX + 16}px`;
        this.tip.style.top = `${Math.min(e.clientY + 12, window.innerHeight - this.tip.offsetHeight - 8)}px`;
      });
      el.addEventListener("mouseleave", () => {
        this.cancelHold();
        this.tip.style.display = "none";
      });
    });
  }

  /** Drag the web to pan (the tree is larger than the viewport). */
  private wireTalentPan(): void {
    const view = this.root.querySelector<HTMLElement>(".tal-view");
    const canvas = this.root.querySelector<HTMLElement>(".tal-canvas");
    if (!view || !canvas) return;

    // Center on the flower root the first time (root near the bottom-center).
    if (!this.talPan) {
      const vw = view.clientWidth || 640;
      const vh = view.clientHeight || 420;
      this.talPan = {
        x: vw / 2 - UIManager.TAL_ROOTX,
        y: vh - 70 - UIManager.TAL_ROOTY,
      };
    }
    const apply = () => {
      canvas.style.transform = `translate(${this.talPan!.x}px, ${this.talPan!.y}px)`;
    };
    apply();

    let dragging = false;
    let sx = 0;
    let sy = 0;
    let ox = 0;
    let oy = 0;
    view.addEventListener("pointerdown", (e) => {
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
      ox = this.talPan!.x;
      oy = this.talPan!.y;
      view.setPointerCapture(e.pointerId);
      view.classList.add("grabbing");
    });
    view.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      this.talPan = { x: ox + (e.clientX - sx), y: oy + (e.clientY - sy) };
      apply();
    });
    const end = () => {
      dragging = false;
      view.classList.remove("grabbing");
    };
    view.addEventListener("pointerup", end);
    view.addEventListener("pointercancel", end);
    view.addEventListener("pointerleave", end);
  }

  /** florr-style hover card: talent name, tier, and the effect description. */
  private talentTip(id: TalentId, level: number): string {
    const t = (TALENTS as TalentDef[]).find((d) => d.id === id)!;
    const r = (level - 1) as Rarity;
    const owned = talentState.levels[id] >= level;
    const cost = costToLevel(id, level);
    const foot = owned
      ? `<div class="tip-foot owned">Owned</div>`
      : `<div class="tip-foot">Hold 1s to unlock · ${cost} TP</div>`;
    return `
      <div class="tip-name">${t.name}</div>
      <div class="tip-rarity" style="color:${RARITY_COLOR[r]}">${RARITY_NAME[r]}</div>
      <div class="tip-desc">${t.stat}: <b>${t.fmt(t.values[level])}</b></div>
      ${foot}`;
  }

  /** Start the 1s fill on a node; fires `onDone` if the hold isn't cancelled. */
  private beginHold(el: HTMLElement, onDone: () => void): void {
    this.cancelHold();
    this.holdEl = el;
    el.classList.add("holding");
    this.holdTimer = window.setTimeout(() => {
      el.classList.remove("holding");
      this.holdTimer = undefined;
      this.holdEl = undefined;
      onDone();
    }, UIManager.HOLD_MS);
  }

  private cancelHold(): void {
    if (this.holdTimer !== undefined) {
      clearTimeout(this.holdTimer);
      this.holdTimer = undefined;
    }
    if (this.holdEl) {
      this.holdEl.classList.remove("holding");
      this.holdEl = undefined;
    }
  }

  // --- 生物图鉴 (bestiary, yellow) -------------------------------------
  private renderBestiary(): void {
    const mobs = Object.values(MOBS);
    const rows: string[] = [];
    for (const def of mobs) {
      // Leading identifier cell (mob art, always visible) so each row reads as
      // one species, then one cell per rarity — same column = same rarity.
      const cells: string[] = [
        `<div class="mob-icon"><canvas class="mob-canvas" width="48" height="48" data-mob="${def.id}"></canvas></div>`,
      ];
      for (const r of RARITY_ORDER) {
        const n = this.world.kills.get(`${def.id}|${r}`) ?? 0;
        if (n > 0) {
          cells.push(
            `<div class="mob-card" style="background:${RARITY_COLOR[r]}" data-mob="${def.id}" data-rarity="${r}">
               <span class="mob-count">x${n}</span>
               <canvas class="mob-canvas" width="48" height="48" data-mob="${def.id}"></canvas>
             </div>`,
          );
        } else {
          cells.push(`<div class="mob-cell"></div>`);
        }
      }
      rows.push(cells.join(""));
    }

    this.root.className = "panel-bestiary";
    this.root.innerHTML = `
      <div class="panel-head">
        <h2>Bestiary</h2>
        <button class="panel-x" title="Close">✕</button>
      </div>
      <div class="panel-body bestiary-grid" style="grid-template-columns:repeat(${BESTIARY_COLS},1fr)">
        ${rows.join("")}
      </div>`;

    this.bindCommon();
    this.tip.style.display = "none";

    // Draw each discovered mob's in-game art into its canvas.
    this.root.querySelectorAll<HTMLCanvasElement>(".mob-canvas").forEach((cv) => {
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.translate(cv.width / 2, cv.height / 2);
      drawBug(ctx, cv.dataset.mob!, 18, false, 0);
      ctx.restore();
    });

    // Rich hover tooltip per card.
    this.root.querySelectorAll<HTMLElement>(".mob-card").forEach((el) => {
      el.onmouseenter = () => {
        this.tip.innerHTML = this.bestiaryTip(el.dataset.mob!, Number(el.dataset.rarity) as Rarity);
        this.tip.style.display = "block";
      };
      el.onmousemove = (e) => {
        this.tip.style.left = `${e.clientX + 16}px`;
        this.tip.style.top = `${Math.min(e.clientY + 12, window.innerHeight - this.tip.offsetHeight - 8)}px`;
      };
      el.onmouseleave = () => { this.tip.style.display = "none"; };
    });
  }

  /** Tooltip markup: mob name/rarity, stats, and the drop table at that rarity. */
  private bestiaryTip(mobId: string, rarity: Rarity): string {
    const def = MOBS[mobId];
    const n = this.world.kills.get(`${mobId}|${rarity}`) ?? 0;

    // Only calibrated mobs have trustworthy HP/damage; everyone else's numbers
    // are placeholders, so we hide them rather than show wrong values.
    const statRows: string[] = [];
    if (CALIBRATED_MOBS.has(mobId)) {
      const s = mobStats(def, rarity);
      statRows.push(`<div class="tip-stat"><span>Health</span><b>${Math.round(s.health)}</b></div>`);
      // bodyDamage is a per-second value (5 ticks/s); show the single-hit amount.
      statRows.push(`<div class="tip-stat"><span>Demage</span><b>${Math.round(s.bodyDamage / 5)}</b></div>`);
      if (def.missile) {
        const dur = def.missile.health * Math.pow(5, rarity);
        const dmg = def.missile.damage * RARITY_MULT[rarity];
        statRows.push(`<div class="tip-stat"><span>Missile HP</span><b>${Math.round(dur)}</b></div>`);
        statRows.push(`<div class="tip-stat"><span>Missile Demage</span><b>${Math.round(dmg)}</b></div>`);
      }
    }

    // Drop table: each loot entry's per-rarity chance at this mob rarity.
    const drops: string[] = [];
    for (const entry of def.lootTable) {
      const dist = dropDistribution(entry.chance, rarity);
      for (let k = dist.length - 1; k >= 0; k--) {
        if (dist[k] < 0.001) continue;
        const pdef = PETALS[entry.petalId];
        drops.push(
          `<div class="tip-drop">
             <span class="tip-drop-card" style="background:${RARITY_COLOR[k as Rarity]}">
               <span class="pc-icon" style="background:${pdef?.color ?? "#fff"}"></span>
               <span class="pc-name">${pdef?.name ?? entry.petalId}</span>
             </span>
             <span class="tip-pct">${(dist[k] * 100).toFixed(1)}%</span>
           </div>`,
        );
      }
    }

    return `
      <div class="tip-head">
        <span class="tip-name">${def.name}</span>
        <span class="tip-count">x${n}</span>
      </div>
      <div class="tip-rarity" style="color:${RARITY_COLOR[rarity]}">${RARITY_NAME[rarity]}</div>
      <div class="tip-stats">${statRows.join("")}</div>
      ${drops.length ? `<div class="tip-drops-head">Drops</div><div class="tip-drops">${drops.join("")}</div>` : ""}`;
  }
}
