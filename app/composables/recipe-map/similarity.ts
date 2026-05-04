import type {
  RecipeContent,
  RecipeSimilarity,
  SimilarityBreakdown,
  SimilarityWeights,
} from "~/types/recipe-map";

export const DEFAULT_SIMILARITY_WEIGHTS: SimilarityWeights = {
  ingredients: 0.46,
  steps: 0.29,
  tags: 0.2,
  time: 0.05,
};

type SparseVector = Map<string, number>;

interface RecipeFeatures {
  ingredientVector: SparseVector;
  stepVector: SparseVector;
  tags: Set<string>;
  timeMinutes: number | null;
}

const WORD_PATTERN = /[a-z0-9一-龠ぁ-んァ-ヶー]+/g;

const INGREDIENT_RULES: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /(鶏もも肉|鶏むね肉|鶏ひき肉|鶏ささみ|鶏肉)/g, replacement: "鶏肉" },
  { pattern: /(豚バラ肉|豚こま肉|豚ひき肉|豚ロース|豚肉)/g, replacement: "豚肉" },
  { pattern: /(牛薄切り肉|牛こま肉|牛ひき肉|牛ステーキ肉|牛肉)/g, replacement: "牛肉" },
  { pattern: /(長ねぎ|青ねぎ|万能ねぎ|ねぎ)/g, replacement: "ねぎ" },
  { pattern: /(しょうが|生姜)/g, replacement: "生姜" },
  { pattern: /(しょうゆ|醤油)/g, replacement: "醤油" },
  { pattern: /(みそ|味噌)/g, replacement: "味噌" },
  { pattern: /(スパゲッティ|パスタ)/g, replacement: "パスタ" },
  { pattern: /(中華麺|乾麺|生麺|うどん|そば|ラーメン)/g, replacement: "麺" },
];

const STEP_ACTION_RULES: Array<{ pattern: RegExp; action: string }> = [
  { pattern: /炒め|ソテー/, action: "炒める" },
  { pattern: /煮|炊/, action: "煮る" },
  { pattern: /焼|ロースト|グリル/, action: "焼く" },
  { pattern: /揚|フライ/, action: "揚げる" },
  { pattern: /蒸/, action: "蒸す" },
  { pattern: /茹|ゆで/, action: "ゆでる" },
  { pattern: /和え|絡め|まぶ/, action: "和える" },
  { pattern: /混ぜ/, action: "混ぜる" },
  { pattern: /切/, action: "切る" },
  { pattern: /漬/, action: "漬ける" },
  { pattern: /盛|のせ|添/, action: "盛り付ける" },
];

const TAG_RULES: Array<{ tag: string; patterns: RegExp[] }> = [
  { tag: "和食", patterns: [/和食/, /だし|味噌|みりん/] },
  { tag: "洋食", patterns: [/洋食/, /バター|チーズ|クリーム|デミグラス|ワイン/] },
  { tag: "中華", patterns: [/中華/, /オイスター|豆板醤|甜麺醤|中華鍋/] },
  { tag: "甘味", patterns: [/甘味|スイーツ/, /砂糖|バニラ|焼き菓子|プリン|クッキー/] },
  { tag: "丼", patterns: [/丼/] },
  { tag: "煮物", patterns: [/煮物/] },
  { tag: "汁物", patterns: [/汁物|スープ|味噌汁|すまし汁|豚汁/] },
  { tag: "麺", patterns: [/麺料理|担々麺|焼きそば|ラーメン|うどん|そば|中華麺|パスタ/] },
  { tag: "炒め", patterns: [/炒め/] },
  { tag: "焼き", patterns: [/焼き|ロースト|グリル|ステーキ/] },
  { tag: "揚げ", patterns: [/揚げ|フライ/] },
  { tag: "カレー", patterns: [/カレー/] },
  { tag: "カフェ", patterns: [/カフェ|ラテ|コーヒー|紅茶/] },
];

function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[（）()［］[\]{}「」『』【】、。,.!！?？:：;；/\\\-+*"'`~^|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function addToken(vector: SparseVector, token: string, weight: number): void {
  vector.set(token, (vector.get(token) ?? 0) + weight);
}

function addText(vector: SparseVector, text: string, weight: number, bigramWeight = 0.35): void {
  const normalized = normalizeText(text);
  if (!normalized) {
    return;
  }

  const words = normalized.match(WORD_PATTERN) ?? [];
  for (const word of words) {
    addToken(vector, `w:${word}`, weight);
  }

  const compact = normalized.replace(/\s+/g, "");
  for (let index = 0; index < compact.length - 1; index += 1) {
    const bigram = compact.slice(index, index + 2);
    addToken(vector, `g:${bigram}`, weight * bigramWeight);
  }
}

function canonicalizeIngredient(text: string): string {
  let normalized = normalizeText(text);
  for (const rule of INGREDIENT_RULES) {
    normalized = normalized.replace(rule.pattern, rule.replacement);
  }
  return normalized.replace(/\s+/g, " ").trim();
}

function extractStepActions(text: string): string[] {
  const actions = new Set<string>();
  for (const rule of STEP_ACTION_RULES) {
    if (rule.pattern.test(text)) {
      actions.add(rule.action);
    }
  }
  return Array.from(actions);
}

function buildIngredientVector(ingredients: string[]): SparseVector {
  const vector: SparseVector = new Map();
  ingredients.forEach((ingredient) => {
    const canonical = canonicalizeIngredient(ingredient);
    if (!canonical) {
      return;
    }
    addToken(vector, `i:${canonical}`, 1.65);
    addText(vector, canonical, 1.1, 0.2);
  });
  return vector;
}

function buildStepVector(steps: string[]): SparseVector {
  const vector: SparseVector = new Map();
  steps.forEach((step) => {
    const normalized = normalizeText(step);
    if (!normalized) {
      return;
    }

    addText(vector, normalized, 1, 0.2);
    extractStepActions(normalized).forEach((action) => addToken(vector, `a:${action}`, 1.7));
  });
  return vector;
}

function parseMinutes(value?: string): number | null {
  if (!value) {
    return null;
  }

  const normalized = normalizeText(value);
  let minutes = 0;
  let matched = false;

  const hours = normalized.match(/(\d+)\s*時間/);
  if (hours?.[1]) {
    minutes += Number.parseInt(hours[1], 10) * 60;
    matched = true;
  }

  const mins = normalized.match(/(\d+)\s*分/);
  if (mins?.[1]) {
    minutes += Number.parseInt(mins[1], 10);
    matched = true;
  }

  if (!matched && /^\d+$/.test(normalized)) {
    minutes += Number.parseInt(normalized, 10);
    matched = true;
  }

  return matched ? minutes : null;
}

function collectTags(textBlocks: string[], stepBlocks: string[]): Set<string> {
  const tags = new Set<string>();
  const merged = normalizeText(textBlocks.join(" "));

  TAG_RULES.forEach((rule) => {
    if (rule.patterns.some((pattern) => pattern.test(merged))) {
      tags.add(rule.tag);
    }
  });

  stepBlocks.forEach((step) => {
    extractStepActions(normalizeText(step)).forEach((action) => {
      if (action === "炒める") {
        tags.add("炒め");
      } else if (action === "焼く") {
        tags.add("焼き");
      } else if (action === "煮る") {
        tags.add("煮物");
      } else if (action === "揚げる") {
        tags.add("揚げ");
      }
    });
  });

  return tags;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 0.5;
  }
  if (a.size === 0 || b.size === 0) {
    return 0;
  }

  let intersection = 0;
  a.forEach((value) => {
    if (b.has(value)) {
      intersection += 1;
    }
  });
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function timeSimilarity(left: number | null, right: number | null): number {
  if (left == null && right == null) {
    return 0.5;
  }
  if (left == null || right == null) {
    return 0.35;
  }

  const delta = Math.abs(left - right);
  return Math.exp(-delta / 35);
}

function vectorNorm(vector: SparseVector): number {
  let sum = 0;
  vector.forEach((value) => {
    sum += value * value;
  });
  return Math.sqrt(sum);
}

function cosineSimilarity(a: SparseVector, b: SparseVector): number {
  const normA = vectorNorm(a);
  const normB = vectorNorm(b);
  if (normA === 0 || normB === 0) {
    return 0;
  }

  const [shorter, longer] = a.size < b.size ? [a, b] : [b, a];
  let dot = 0;
  shorter.forEach((value, token) => {
    const other = longer.get(token);
    if (other != null) {
      dot += value * other;
    }
  });

  return dot / (normA * normB);
}

function buildRecipeFeatures(recipe: RecipeContent): RecipeFeatures {
  return {
    ingredientVector: buildIngredientVector(recipe.ingredients),
    stepVector: buildStepVector(recipe.steps),
    tags: collectTags(
      [recipe.name, recipe.description, ...recipe.ingredients, ...recipe.steps],
      recipe.steps,
    ),
    timeMinutes: parseMinutes(recipe.time),
  };
}

function scoreByFeatures(
  left: RecipeFeatures,
  right: RecipeFeatures,
  weights: SimilarityWeights,
): { score: number; breakdown: SimilarityBreakdown } {
  const breakdown: SimilarityBreakdown = {
    ingredients: cosineSimilarity(left.ingredientVector, right.ingredientVector),
    steps: cosineSimilarity(left.stepVector, right.stepVector),
    tags: jaccardSimilarity(left.tags, right.tags),
    time: timeSimilarity(left.timeMinutes, right.timeMinutes),
  };

  const score =
    breakdown.ingredients * weights.ingredients +
    breakdown.steps * weights.steps +
    breakdown.tags * weights.tags +
    breakdown.time * weights.time;

  return {
    score: clamp(score, 0, 1),
    breakdown,
  };
}

export function normalizeSimilarityWeights(
  input: Partial<SimilarityWeights> | SimilarityWeights,
): SimilarityWeights {
  const merged: SimilarityWeights = {
    ingredients: input.ingredients ?? DEFAULT_SIMILARITY_WEIGHTS.ingredients,
    steps: input.steps ?? DEFAULT_SIMILARITY_WEIGHTS.steps,
    tags: input.tags ?? DEFAULT_SIMILARITY_WEIGHTS.tags,
    time: input.time ?? DEFAULT_SIMILARITY_WEIGHTS.time,
  };

  const safe = {
    ingredients: Math.max(0, merged.ingredients),
    steps: Math.max(0, merged.steps),
    tags: Math.max(0, merged.tags),
    time: Math.max(0, merged.time),
  };

  const sum = safe.ingredients + safe.steps + safe.tags + safe.time;
  if (sum <= 0) {
    return { ...DEFAULT_SIMILARITY_WEIGHTS };
  }

  return {
    ingredients: safe.ingredients / sum,
    steps: safe.steps / sum,
    tags: safe.tags / sum,
    time: safe.time / sum,
  };
}

export function scoreRecipePair(
  left: RecipeContent,
  right: RecipeContent,
  weightsInput: Partial<SimilarityWeights> | SimilarityWeights = DEFAULT_SIMILARITY_WEIGHTS,
): { score: number; breakdown: SimilarityBreakdown } {
  const weights = normalizeSimilarityWeights(weightsInput);
  const leftFeatures = buildRecipeFeatures(left);
  const rightFeatures = buildRecipeFeatures(right);
  return scoreByFeatures(leftFeatures, rightFeatures, weights);
}

export function buildRecipeSimilarityMatrix(
  recipes: RecipeContent[],
  weightsInput: Partial<SimilarityWeights> | SimilarityWeights = DEFAULT_SIMILARITY_WEIGHTS,
): Map<number, RecipeSimilarity[]> {
  const weights = normalizeSimilarityWeights(weightsInput);
  const matrix = new Map<number, RecipeSimilarity[]>();
  const featuresById = new Map<number, RecipeFeatures>();
  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe] as const));

  recipes.forEach((recipe) => {
    matrix.set(recipe.id, []);
    featuresById.set(recipe.id, buildRecipeFeatures(recipe));
  });

  for (let i = 0; i < recipes.length; i += 1) {
    const left = recipes[i];
    if (!left) {
      continue;
    }

    for (let j = i + 1; j < recipes.length; j += 1) {
      const right = recipes[j];
      if (!right) {
        continue;
      }

      const leftFeatures = featuresById.get(left.id);
      const rightFeatures = featuresById.get(right.id);
      if (!leftFeatures || !rightFeatures) {
        continue;
      }

      const { score, breakdown } = scoreByFeatures(leftFeatures, rightFeatures, weights);
      matrix.get(left.id)?.push({
        recipeId: right.id,
        recipeName: right.name,
        score,
        breakdown,
      });
      matrix.get(right.id)?.push({
        recipeId: left.id,
        recipeName: left.name,
        score,
        breakdown,
      });
    }
  }

  matrix.forEach((list, recipeId) => {
    list.sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return left.recipeId - right.recipeId;
    });

    matrix.set(
      recipeId,
      list.filter((item) => recipeById.has(item.recipeId)),
    );
  });

  return matrix;
}
