/**
 * Global player settings, read live by the game loop and systems. Only a few
 * options are wired to real behavior (showDamageNumbers, keyboardMove); the
 * rest exist so the florr.io-style settings panel matches its layout and the
 * checkboxes persist for the session.
 */
export interface Settings {
  // 游戏 (game) — visual only
  language: string;
  server: string;
  autoJoinTeam: boolean;
  acceptInvites: boolean;
  hideOthersPetals: boolean;
  autoEquipDrops: boolean;
  // 图像 (graphics)
  quality: string; // visual only
  showDamageNumbers: boolean; // WIRED
  screenShake: boolean; // visual only
  livePetals: boolean; // visual only
  // 控制 (controls)
  keyboardMove: boolean; // WIRED
  mouseAssist: boolean; // visual only
  autoSearchOnBag: boolean; // visual only
  invertAttack: boolean; // visual only
  invertDefend: boolean; // visual only
  autoSaveLoadout: boolean; // visual only
}

export const settings: Settings = {
  language: "自动",
  server: "自动",
  autoJoinTeam: false,
  acceptInvites: false,
  hideOthersPetals: true,
  autoEquipDrops: false,
  quality: "高",
  showDamageNumbers: false,
  screenShake: false,
  livePetals: true,
  keyboardMove: true,
  mouseAssist: false,
  autoSearchOnBag: false,
  invertAttack: false,
  invertDefend: true,
  autoSaveLoadout: false,
};
