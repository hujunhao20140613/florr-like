import { Rarity } from "./rarity";

/**
 * Chinese display names, kept centralized so the florr.io-style title/death
 * screens (and HUD banners) can localize without editing every data def.
 * Keys mirror the ids in data/mobs.ts, data/petals.ts, and data/biomes.ts.
 */

export const RARITY_CN: Record<Rarity, string> = {
  [Rarity.Common]: "普通",
  [Rarity.Unusual]: "罕见",
  [Rarity.Rare]: "稀有",
  [Rarity.Epic]: "史诗",
  [Rarity.Legendary]: "传奇",
  [Rarity.Mythic]: "神话",
  [Rarity.Ultra]: "超级",
};

export const BIOME_CN: Record<string, string> = {
  garden: "花园",
  ocean: "海洋",
  desert: "沙漠",
  jungle: "丛林",
};

export const PETAL_CN: Record<string, string> = {
  basic: "基本",
  iris: "鸢尾",
  corruption: "腐蚀",
  leaf: "叶子",
  glass: "玻璃",
  clover: "三叶草",
  faster: "加速",
  web: "蛛网",
  third_eye: "第三只眼",
  stinger: "刺",
  pollen: "花粉",
  honey: "蜂蜜",
  missile: "导弹",
  antennae: "触角",
  orange: "橙子",
  privet: "女贞",
  beetle_egg: "甲虫卵",
  pincer: "钳",
  cactus: "仙人掌",
  sand: "沙",
  stick: "木棍",
  claw: "爪",
  sponge: "海绵",
  coral: "珊瑚",
  jelly: "果冻",
  lightning: "闪电",
  starfish: "海星",
};

export const MOB_CN: Record<string, string> = {
  ladybug: "瓢虫",
  ant: "兵蚁",
  bee: "蜜蜂",
  hornet: "黄蜂",
  spider: "蜘蛛",
  beetle: "甲虫",
  cactus: "仙人掌",
  scorpion: "蝎子",
  sandstorm: "沙暴",
  crab: "螃蟹",
  jellyfish: "水母",
  starfish: "海星",
  sponge: "海绵",
  worker_ant: "工蚁",
  baby_ant: "幼蚁",
  ant_hole: "蚁穴",
  soldier_fire_ant: "兵火蚁",
  worker_fire_ant: "工火蚁",
  baby_fire_ant: "幼火蚁",
  fire_ant_hole: "火蚁穴",
  shiny_ladybug: "闪光瓢虫",
  leech: "水蛭",
  shell: "贝壳",
  diver: "潜水兵",
  baby_termite: "幼白蚁",
  worker_termite: "工白蚁",
  soldier_termite: "兵白蚁",
  termite_overmind: "白蚁主宰",
  termite_egg: "白蚁卵",
  wasp: "胡蜂",
  termite_mound: "白蚁丘",
};

export function mobCn(id: string): string {
  return MOB_CN[id] ?? id;
}
export function petalCn(id: string): string {
  return PETAL_CN[id] ?? id;
}
export function biomeCn(id: string): string {
  return BIOME_CN[id] ?? id;
}
