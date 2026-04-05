import type { Recipe } from "~/types/recipe-map";

export interface Point {
  x: number;
  y: number;
}

export interface MidCluster {
  name: string;
  center: Point;
  radius: number;
  smalls: string[];
}

export interface BigCluster {
  name: string;
  color: string;
  center: Point;
  radius: number;
  mids: MidCluster[];
}

export const WORLD = { width: 2400, height: 1700 } as const;

export const bigClusters: BigCluster[] = [
  {
    name: "和食圏",
    color: "#e1833b",
    center: { x: 620, y: 780 },
    radius: 420,
    mids: [
      {
        name: "丼もの近傍",
        center: { x: 560, y: 710 },
        radius: 170,
        smalls: ["親子丼周辺", "牛丼周辺", "カツ丼周辺", "海鮮丼周辺"],
      },
      {
        name: "麺類近傍",
        center: { x: 740, y: 880 },
        radius: 160,
        smalls: ["うどん周辺", "そば周辺", "ラーメン周辺"],
      },
      {
        name: "汁物近傍",
        center: { x: 500, y: 900 },
        radius: 150,
        smalls: ["味噌汁周辺", "豚汁周辺", "すまし汁周辺"],
      },
      {
        name: "定食近傍",
        center: { x: 720, y: 650 },
        radius: 150,
        smalls: ["焼き魚周辺", "生姜焼き周辺", "唐揚げ周辺"],
      },
    ],
  },
  {
    name: "洋食圏",
    color: "#55a7b7",
    center: { x: 1320, y: 640 },
    radius: 420,
    mids: [
      {
        name: "パスタ近傍",
        center: { x: 1260, y: 610 },
        radius: 165,
        smalls: ["カルボナーラ周辺", "トマトパスタ周辺", "ペペロンチーノ周辺"],
      },
      {
        name: "パン近傍",
        center: { x: 1450, y: 760 },
        radius: 150,
        smalls: ["サンドイッチ周辺", "ホットサンド周辺", "フレンチトースト周辺"],
      },
      {
        name: "煮込み近傍",
        center: { x: 1160, y: 790 },
        radius: 160,
        smalls: ["シチュー周辺", "ポトフ周辺", "ミネストローネ周辺"],
      },
      {
        name: "グリル近傍",
        center: { x: 1450, y: 520 },
        radius: 150,
        smalls: ["ステーキ周辺", "ハンバーグ周辺", "ローストチキン周辺"],
      },
    ],
  },
  {
    name: "中華・アジア圏",
    color: "#7f8ec7",
    center: { x: 1820, y: 900 },
    radius: 390,
    mids: [
      {
        name: "炒め物近傍",
        center: { x: 1760, y: 840 },
        radius: 150,
        smalls: ["青椒肉絲周辺", "回鍋肉周辺", "ニラ玉周辺"],
      },
      {
        name: "飯もの近傍",
        center: { x: 1930, y: 960 },
        radius: 155,
        smalls: ["チャーハン周辺", "魯肉飯周辺", "ガパオライス周辺"],
      },
      {
        name: "麺近傍",
        center: { x: 1730, y: 1020 },
        radius: 150,
        smalls: ["担々麺周辺", "フォー周辺", "焼きそば周辺"],
      },
      {
        name: "カレー近傍",
        center: { x: 1960, y: 790 },
        radius: 140,
        smalls: ["バターチキン周辺", "グリーンカレー周辺", "キーマカレー周辺"],
      },
    ],
  },
  {
    name: "甘味・カフェ圏",
    color: "#cb5f7f",
    center: { x: 1080, y: 1220 },
    radius: 340,
    mids: [
      {
        name: "焼き菓子近傍",
        center: { x: 1000, y: 1160 },
        radius: 130,
        smalls: ["クッキー周辺", "マドレーヌ周辺", "スコーン周辺"],
      },
      {
        name: "冷たい甘味近傍",
        center: { x: 1180, y: 1290 },
        radius: 125,
        smalls: ["プリン周辺", "パフェ周辺", "アイス周辺"],
      },
      {
        name: "ドリンク近傍",
        center: { x: 1120, y: 1370 },
        radius: 120,
        smalls: ["ラテ周辺", "フルーツソーダ周辺", "紅茶周辺"],
      },
    ],
  },
];

export const roleCategories = [
  "主食",
  "主菜",
  "副菜",
  "汁物",
  "ドリンク",
  "デザート/お菓子",
] as const;

export const tasteCategories = ["辛い", "甘い", "酸っぱい", "しょっぱい", "苦い"] as const;

export const roleColors: Record<string, string> = {
  主食: "#f08a40",
  主菜: "#db5a52",
  副菜: "#7cb66a",
  汁物: "#5ba9d9",
  ドリンク: "#7f8ec7",
  "デザート/お菓子": "#cb5f7f",
};

export const tasteColors: Record<string, string> = {
  辛い: "#db5a52",
  甘い: "#cb5f7f",
  酸っぱい: "#e4b84d",
  しょっぱい: "#5ba9d9",
  苦い: "#8b7b68",
};

const recipeSeeds: Array<[string, string, string[]]> = [
  ["親子丼", "主食", ["しょっぱい", "甘い"]],
  ["牛丼", "主食", ["しょっぱい", "甘い"]],
  ["カツ丼", "主食", ["しょっぱい"]],
  ["海鮮丼", "主食", ["しょっぱい"]],
  ["うどん", "主食", ["しょっぱい"]],
  ["そば", "主食", ["しょっぱい"]],
  ["味噌ラーメン", "主食", ["しょっぱい"]],
  ["味噌汁", "汁物", ["しょっぱい"]],
  ["豚汁", "汁物", ["しょっぱい"]],
  ["すまし汁", "汁物", ["しょっぱい"]],
  ["焼き魚定食", "主菜", ["しょっぱい"]],
  ["生姜焼き", "主菜", ["しょっぱい", "甘い"]],
  ["唐揚げ", "主菜", ["しょっぱい"]],
  ["カルボナーラ", "主食", ["しょっぱい"]],
  ["トマトパスタ", "主食", ["酸っぱい"]],
  ["ペペロンチーノ", "主食", ["辛い"]],
  ["サンドイッチ", "主食", ["しょっぱい"]],
  ["ホットサンド", "主食", ["しょっぱい"]],
  ["フレンチトースト", "主食", ["甘い"]],
  ["シチュー", "主菜", ["しょっぱい"]],
  ["ポトフ", "汁物", ["しょっぱい"]],
  ["ミネストローネ", "汁物", ["酸っぱい"]],
  ["ステーキ", "主菜", ["しょっぱい"]],
  ["ハンバーグ", "主菜", ["しょっぱい", "甘い"]],
  ["ローストチキン", "主菜", ["しょっぱい"]],
  ["青椒肉絲", "主菜", ["しょっぱい"]],
  ["回鍋肉", "主菜", ["辛い"]],
  ["ニラ玉", "主菜", ["しょっぱい"]],
  ["チャーハン", "主食", ["しょっぱい"]],
  ["魯肉飯", "主食", ["しょっぱい", "甘い"]],
  ["ガパオライス", "主食", ["辛い"]],
  ["担々麺", "主食", ["辛い"]],
  ["フォー", "主食", ["しょっぱい"]],
  ["焼きそば", "主食", ["しょっぱい"]],
  ["バターチキンカレー", "主菜", ["辛い", "甘い"]],
  ["グリーンカレー", "主菜", ["辛い"]],
  ["キーマカレー", "主菜", ["辛い"]],
  ["クッキー", "デザート/お菓子", ["甘い"]],
  ["マドレーヌ", "デザート/お菓子", ["甘い"]],
  ["スコーン", "デザート/お菓子", ["甘い"]],
  ["プリン", "デザート/お菓子", ["甘い"]],
  ["パフェ", "デザート/お菓子", ["甘い"]],
  ["アイスクリーム", "デザート/お菓子", ["甘い"]],
  ["ラテ", "ドリンク", ["苦い", "甘い"]],
  ["フルーツソーダ", "ドリンク", ["甘い", "酸っぱい"]],
  ["紅茶", "ドリンク", ["苦い"]],
];

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    let t = (value += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jitter(radius: number, rand: () => number): Point {
  const angle = rand() * Math.PI * 2;
  const distance = (0.15 + rand() * 0.85) * radius;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
  };
}

function pick<T>(items: T[], rand: () => number): T {
  return items[Math.floor(rand() * items.length)] as T;
}

export function generateRecipes(seed = 42): Recipe[] {
  const rand = mulberry32(seed);
  const recipes: Recipe[] = [];

  bigClusters.forEach((big) => {
    big.mids.forEach((mid) => {
      mid.smalls.forEach((small) => {
        for (let index = 0; index < 4; index += 1) {
          const sample = pick(recipeSeeds, rand);
          const offset = jitter(mid.radius * 0.55, rand);
          const ingredients = [
            "玉ねぎ",
            "卵",
            "醤油",
            "だし",
            "鶏肉",
            "にんにく",
            "トマト",
            "生クリーム",
            "きのこ",
            "米",
            "麺",
          ];

          recipes.push({
            id: recipes.length + 1,
            name:
              sample[0] + (index === 0 ? "" : ` ${["風", "仕立て", "アレンジ", "季節版"][index]}`),
            role: sample[1],
            tastes: sample[2],
            big: big.name,
            mid: mid.name,
            small,
            color: big.color,
            x: mid.center.x + offset.x,
            y: mid.center.y + offset.y,
            description: `${small.replace("周辺", "")}に近い方向性を持つレシピ。${big.name}の中でも${mid.name.replace("近傍", "")}らしさが強い一皿です。`,
            ingredients: ingredients.sort(() => rand() - 0.5).slice(0, 5),
            time: `${15 + Math.floor(rand() * 30)}分`,
            difficulty: ["やさしい", "ふつう", "少し手間"][Math.floor(rand() * 3)] ?? "ふつう",
          });
        }
      });
    });
  });

  return recipes;
}
