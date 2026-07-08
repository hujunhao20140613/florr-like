import { PETALS } from "../data/petals";
import { RARITY_COLOR, RARITY_NAME, type Rarity } from "../data/rarity";
import { SettingsPanel, SETTINGS_GEAR_SVG } from "./settingsPanel";

export type GameState = "title" | "playing" | "dead";

/** One aggregated petal type collected during a run (for the death panel). */
export interface CollectedEntry {
  defId: string;
  rarity: Rarity;
  count: number;
}

export interface DeathInfo {
  killer: string;
  collected: CollectedEntry[];
}

export interface ScreenCallbacks {
  onStart: () => void;
  onContinue: () => void;
  onClose: () => void;
}

/**
 * florr.io-style fullscreen overlays for the title menu and the death/result
 * screen. Pure DOM (mounted in #ui-root); the game canvas keeps rendering the
 * ambient world behind them. State changes are routed back through callbacks.
 */
/** White icon SVGs for the florr.io top-left corner buttons. */
const ICONS = {
  settings: SETTINGS_GEAR_SVG,
  account: `<svg viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`,
  changelog: `<svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>`,
};

/** Top-left corner buttons (colors sampled from the real florr.io homepage).
 *  Decorative for now — the underlying features don't exist in this clone. */
const CORNER_BUTTONS = [
  ["settings", "设置", "#aaaaaa", "#8a8a8a"],
  ["account", "账号", "#8f6cb7", "#735793"],
  ["changelog", "更新日志", "#9db76c", "#7e9357"],
]
  .map(
    ([icon, label, fill, border]) =>
      `<button class="corner-btn" id="corner-${icon}" title="${label}" style="background:${fill};border-color:${border}">${ICONS[icon as keyof typeof ICONS]}</button>`,
  )
  .join("");

export class Screens {
  private el: HTMLElement;
  /** Interval driving the title-screen petal spawner (undefined when idle). */
  private petalTimer: number | undefined;
  /** The florr.io-style settings panel (shared component). */
  private settings: SettingsPanel;

  constructor(mount: HTMLElement, private cb: ScreenCallbacks) {
    this.el = document.createElement("div");
    this.el.id = "screen-root";
    this.el.style.display = "none";
    mount.appendChild(this.el);
    this.settings = new SettingsPanel(this.el);
  }

  hide(): void {
    this.stopPetalSpawner();
    this.settings.close();
    this.el.style.display = "none";
    this.el.innerHTML = "";
  }

  showTitle(): void {
    this.el.innerHTML = `
      <div class="screen title-screen">
        <div class="title-petals"></div>
        <div class="corner-btns">${CORNER_BUTTONS}</div>
        <h1 class="logo">florr.io</h1>
        <div class="title-start">
          <span class="guest-label">游客</span>
          <button class="start-btn">开始<span class="play-tri"></span></button>
        </div>
        <div class="footer">© 2026 M28 Games</div>
      </div>`;
    this.el.style.display = "block";
    this.settings.close();
    this.el.querySelector<HTMLButtonElement>(".start-btn")!.onclick = () => this.cb.onStart();
    this.el.querySelector<HTMLButtonElement>("#corner-settings")!.onclick = () => this.settings.toggle();
    this.startPetalSpawner();
  }

  /** Every second, 0–5 white petals enter from the left edge at staggered
   *  moments, each gliding right at a constant speed that crosses the whole
   *  screen in 10–20s — the bigger the petal, the slower it moves. */
  private startPetalSpawner(): void {
    this.stopPetalSpawner();
    const tick = () => {
      const n = Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) {
        window.setTimeout(() => this.spawnPetal(), Math.random() * 1000);
      }
    };
    tick();
    this.petalTimer = window.setInterval(tick, 1000);
  }

  private stopPetalSpawner(): void {
    if (this.petalTimer !== undefined) {
      clearInterval(this.petalTimer);
      this.petalTimer = undefined;
    }
  }

  private spawnPetal(): void {
    // The layer disappears when the title screen does; late timeouts no-op.
    const layer = this.el.querySelector<HTMLElement>(".title-petals");
    if (!layer) return;
    const size = 5 + Math.random() * (Math.random() < 0.25 ? 30 : 12);
    // Size 5px → 10s crossing, size 35px → 20s: bigger petals drift slower.
    const duration = 10 + ((size - 5) / 30) * 10;
    const p = document.createElement("span");
    p.className = "drift-petal";
    p.style.width = `${size.toFixed(0)}px`;
    p.style.height = `${size.toFixed(0)}px`;
    p.style.borderWidth = `${Math.max(2, size * 0.16).toFixed(1)}px`;
    p.style.top = `${(Math.random() * 100).toFixed(1)}%`;
    p.style.animationDuration = `${duration.toFixed(2)}s`;
    p.addEventListener("animationend", () => p.remove());
    layer.appendChild(p);
  }

  showDeath(info: DeathInfo): void {
    this.stopPetalSpawner();
    const cards = info.collected.length
      ? info.collected
          .map((c) => {
            const def = PETALS[c.defId];
            const rc = RARITY_COLOR[c.rarity] ?? "#777";
            const name = def?.name ?? c.defId;
            const title = `${RARITY_NAME[c.rarity]} ${name} ×${c.count}`;
            return `<div class="pcard" style="background:${rc}" title="${title}">
                      <span class="pcount">x${c.count}</span>
                      <span class="pdot" style="background:${def?.color ?? "#fff"}"></span>
                      <span class="plabel">${name}</span>
                    </div>`;
          })
          .join("")
      : `<div class="collected-empty">No petals collected this run</div>`;

    this.el.innerHTML = `
      <div class="screen death-screen">
        <div class="collected-panel">
          <div class="collected-title">Collected this run</div>
          <div class="collected-grid">${cards}</div>
        </div>
        <div class="death-center">
          <div class="death-text">
            <div class="death-killed-by">You were destroyed by</div>
            <div class="death-killer">${info.killer}</div>
          </div>
          <div class="death-flower-gap"></div>
          <div class="death-buttons">
            <button class="continue-btn">继续</button>
            <button class="close-btn">关闭</button>
          </div>
        </div>
      </div>`;
    this.el.style.display = "block";
    this.el.querySelector<HTMLButtonElement>(".continue-btn")!.onclick = () => this.cb.onContinue();
    this.el.querySelector<HTMLButtonElement>(".close-btn")!.onclick = () => this.cb.onClose();
  }
}
