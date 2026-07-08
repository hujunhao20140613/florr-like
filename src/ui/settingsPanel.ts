import { settings, type Settings } from "../game/settings";

/** White gear SVG for the top-left 设置 corner button (title + in-game). */
export const SETTINGS_GEAR_SVG = `<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>`;

type SettingsTab = "game" | "graphics" | "controls";

/**
 * florr.io-style 设置 panel (游戏 / 图像 / 控制 tabs). Shared by the title screen
 * and the in-game gear button so both look and behave identically. It writes to
 * the shared `settings` store, but the values have no gameplay effect yet — the
 * panel is presentational for now.
 *
 * Mount it into any full-screen container; it creates/removes its own element
 * (`.settings-panel`, anchored top-left under the corner buttons via CSS).
 */
export class SettingsPanel {
  private el: HTMLElement | undefined;
  private tab: SettingsTab = "game";

  constructor(private mount: HTMLElement) {}

  isOpen(): boolean {
    return this.el !== undefined;
  }

  toggle(): void {
    if (this.el) {
      this.close();
      return;
    }
    this.el = document.createElement("div");
    this.el.className = "settings-panel";
    this.mount.appendChild(this.el);
    this.render();
  }

  close(): void {
    this.el?.remove();
    this.el = undefined;
  }

  private render(): void {
    const el = this.el;
    if (!el) return;
    const tab = this.tab;

    const chk = (key: keyof Settings, label: string, hint?: string) =>
      `<label class="set-row">
         <input type="checkbox" data-key="${key}" ${settings[key] ? "checked" : ""}/>
         <span class="set-lbl">${label}${hint ? `<span class="set-hint">${hint}</span>` : ""}</span>
       </label>`;
    const sel = (key: keyof Settings, label: string, opts: string[], note?: string) =>
      `<div class="set-select">
         <span class="set-slabel">${label}</span>
         <select data-key="${key}">
           ${opts.map((o) => `<option ${settings[key] === o ? "selected" : ""}>${o}</option>`).join("")}
         </select>
         ${note ? `<div class="set-note">${note}</div>` : ""}
       </div>`;

    let body: string;
    if (tab === "game") {
      body =
        sel("language", "语言", ["自动", "简体中文", "English"], "语言改动只有在游戏重新启动后才会生效") +
        sel("server", "服务器", ["自动", "亚洲", "美国", "欧洲"]) +
        chk("autoJoinTeam", "自动加入小队") +
        chk("acceptInvites", "接收小队邀请") +
        chk("hideOthersPetals", "隐藏其他人的花瓣") +
        chk("autoEquipDrops", "自动装备掉落物");
    } else if (tab === "graphics") {
      body =
        sel("quality", "画面质量", ["低", "中", "高"]) +
        chk("showDamageNumbers", "显示伤害数值") +
        chk("screenShake", "受伤屏幕震动") +
        chk("livePetals", "实时花瓣显示");
    } else {
      body =
        chk("keyboardMove", "使用键盘移动") +
        chk("mouseAssist", "鼠标移动辅助") +
        chk("autoSearchOnBag", "打开背包时自动搜索花瓣") +
        chk("invertAttack", "反转攻击控制") +
        chk("invertDefend", "反转防御控制") +
        chk("autoSaveLoadout", "自动保存装备", "可以在禁用后按 [O] 保存当前装备");
    }

    const tabBtn = (id: SettingsTab, lbl: string) =>
      `<button class="set-tab${tab === id ? " active" : ""}" data-tab="${id}">${lbl}</button>`;

    el.innerHTML = `
      <div class="panel-head">
        <h2>设置</h2>
        <button class="panel-x" title="关闭">✕</button>
      </div>
      <div class="set-tabs">
        ${tabBtn("game", "游戏")}${tabBtn("graphics", "图像")}${tabBtn("controls", "控制")}
      </div>
      <div class="set-body">${body}</div>`;

    el.querySelector<HTMLButtonElement>(".panel-x")!.onclick = () => this.close();
    el.querySelectorAll<HTMLButtonElement>(".set-tab").forEach((b) => {
      b.onclick = () => {
        this.tab = b.dataset.tab as SettingsTab;
        this.render();
      };
    });
    el.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-key]").forEach((inp) => {
      const key = inp.dataset.key as keyof Settings;
      const store = settings as unknown as Record<string, boolean | string>;
      if (inp instanceof HTMLInputElement && inp.type === "checkbox") {
        inp.onchange = () => { store[key] = inp.checked; };
      } else {
        inp.onchange = () => { store[key] = (inp as HTMLSelectElement).value; };
      }
    });
  }
}
