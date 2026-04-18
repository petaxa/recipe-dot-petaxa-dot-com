import type { AnchorSet } from "~/types/recipe-map";

export const WORLD = { width: 2400, height: 1700 } as const;

export const anchorSets: AnchorSet[] = [
  {
    id: "cuisine",
    label: "料理圏アンカー",
    anchors: [
      {
        id: "washoku",
        label: "和食",
        color: "#e1833b",
        center: { x: 560, y: 760 },
        radius: 360,
        recipe: {
          description: "だしと醤油を軸に、米と季節食材を活かす家庭料理のモデル。",
          ingredients: ["だし", "醤油", "みりん", "味噌", "米", "ねぎ", "生姜"],
          steps: [
            "だしを取る",
            "醤油とみりんで味を整える",
            "具材を短時間で火入れする",
            "ご飯や汁物と合わせる",
          ],
        },
      },
      {
        id: "yoshoku",
        label: "洋食",
        color: "#55a7b7",
        center: { x: 1300, y: 560 },
        radius: 340,
        recipe: {
          description: "バターや乳製品を使い、焼きと煮込みを組み合わせる洋風家庭料理。",
          ingredients: ["バター", "オリーブオイル", "チーズ", "トマト", "生クリーム", "ワイン"],
          steps: [
            "油脂で香味野菜を炒める",
            "トマトやクリームでソースを作る",
            "肉やパスタを焼くまたは煮る",
            "チーズで仕上げる",
          ],
        },
      },
      {
        id: "chuka",
        label: "中華",
        color: "#7f8ec7",
        center: { x: 1840, y: 860 },
        radius: 360,
        recipe: {
          description: "強火と香味油で香りを立て、醤油やオイスターでコクを作る中華系モデル。",
          ingredients: [
            "にんにく",
            "生姜",
            "長ねぎ",
            "ごま油",
            "醤油",
            "オイスターソース",
            "豆板醤",
          ],
          steps: [
            "中華鍋を強火で熱する",
            "香味野菜をごま油で炒める",
            "肉や野菜を短時間で炒め合わせる",
            "醤油や豆板醤で一気に仕上げる",
          ],
        },
      },
      {
        id: "sweets",
        label: "甘味・カフェ",
        color: "#cb5f7f",
        center: { x: 1060, y: 1230 },
        radius: 320,
        recipe: {
          description: "砂糖や乳製品を中心に、焼き菓子とドリンクを含むカフェ向けモデル。",
          ingredients: ["砂糖", "小麦粉", "卵", "牛乳", "生クリーム", "果物", "バニラ"],
          steps: [
            "生地を混ぜる",
            "オーブンで焼くか冷やし固める",
            "クリームや果物で飾る",
            "コーヒーや紅茶と合わせる",
          ],
        },
      },
    ],
  },
  {
    id: "style",
    label: "調理スタイルアンカー",
    anchors: [
      {
        id: "donburi",
        label: "丼",
        color: "#d5843c",
        center: { x: 520, y: 700 },
        radius: 320,
        recipe: {
          description: "ご飯の上に具材とたれを重ね、短時間で完結するワンボウル料理。",
          ingredients: ["米", "卵", "玉ねぎ", "醤油", "みりん", "だし", "肉"],
          steps: ["鍋で具材を煮る", "たれを煮詰める", "溶き卵でとじる", "ご飯にのせる"],
        },
      },
      {
        id: "nimono",
        label: "煮物",
        color: "#8c7a62",
        center: { x: 980, y: 980 },
        radius: 300,
        recipe: {
          description: "煮汁に食材を浸し、味を含ませる穏やかな火入れが中心の調理スタイル。",
          ingredients: ["だし", "醤油", "砂糖", "酒", "根菜", "鶏肉", "こんにゃく"],
          steps: [
            "煮汁を合わせる",
            "食材を下ゆでする",
            "落とし蓋でじっくり煮る",
            "冷まして味を含ませる",
          ],
        },
      },
      {
        id: "shirumono",
        label: "汁物",
        color: "#5ba9d9",
        center: { x: 760, y: 1250 },
        radius: 300,
        recipe: {
          description: "だしやスープを主役に、具材を軽く煮て提供する液体中心の料理。",
          ingredients: ["だし", "味噌", "豆腐", "ねぎ", "きのこ", "コンソメ", "トマト"],
          steps: [
            "だしまたはスープを温める",
            "具材を加えて火を通す",
            "味噌や塩で調味する",
            "器に注ぐ",
          ],
        },
      },
      {
        id: "men",
        label: "麺",
        color: "#4b8fb0",
        center: { x: 1520, y: 860 },
        radius: 330,
        recipe: {
          description: "麺とスープまたはソースを組み合わせる、ゆでと和えを軸にしたスタイル。",
          ingredients: ["麺", "スープ", "醤油", "ごま油", "にんにく", "ねぎ", "だし"],
          steps: ["麺をゆでる", "スープやたれを作る", "具材を炒めるまたは茹でる", "麺と合わせる"],
        },
      },
      {
        id: "itamemono",
        label: "炒め",
        color: "#bc5c52",
        center: { x: 1820, y: 620 },
        radius: 300,
        recipe: {
          description: "強火で短時間に仕上げ、香りと食感を重視する炒め調理のモデル。",
          ingredients: ["にんにく", "生姜", "長ねぎ", "ごま油", "豚肉", "ピーマン", "豆板醤"],
          steps: [
            "鍋を強火で十分に熱する",
            "香味野菜を炒める",
            "肉と野菜を手早く炒める",
            "調味料を絡める",
          ],
        },
      },
      {
        id: "yakimono",
        label: "焼き",
        color: "#a2674c",
        center: { x: 1720, y: 1140 },
        radius: 300,
        recipe: {
          description: "表面を焼いて香ばしさを出し、ソースや塩で仕上げる焼き調理のモデル。",
          ingredients: ["肉", "魚", "塩", "胡椒", "バター", "醤油", "にんにく"],
          steps: [
            "表面の水分を拭く",
            "フライパンやグリルで焼き色を付ける",
            "火を調整して中心まで火を通す",
            "ソースで仕上げる",
          ],
        },
      },
    ],
  },
];

export function getAnchorSetById(id: string): AnchorSet | undefined {
  return anchorSets.find((anchorSet) => anchorSet.id === id);
}
