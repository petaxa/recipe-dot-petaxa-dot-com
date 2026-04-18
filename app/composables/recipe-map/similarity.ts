import type { Anchor, RecipeContent } from "~/types/recipe-map";

export interface AnchorScore {
  anchorId: string;
  score: number;
}

type SparseVector = Map<string, number>;

const WORD_PATTERN = /[a-z0-9一-龠ぁ-んァ-ヶー]+/g;

function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[（）()［］[\]{}「」『』【】、。,.!！?？:：;；/\\\-+*"'`~^|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function addToken(vector: SparseVector, token: string, weight: number): void {
  vector.set(token, (vector.get(token) ?? 0) + weight);
}

function addText(vector: SparseVector, text: string, weight: number): void {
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
    addToken(vector, `g:${bigram}`, weight * 0.35);
  }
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

export function buildRecipeVector(recipe: RecipeContent): SparseVector {
  const vector: SparseVector = new Map();
  addText(vector, recipe.name, 1.3);
  addText(vector, recipe.description, 1.15);
  recipe.ingredients.forEach((ingredient) => addText(vector, ingredient, 1.4));
  recipe.steps.forEach((step) => addText(vector, step, 1.2));
  return vector;
}

export function buildAnchorVector(anchor: Anchor): SparseVector {
  const vector: SparseVector = new Map();
  addText(vector, anchor.label, 1.2);
  addText(vector, anchor.recipe.description, 1.15);
  anchor.recipe.ingredients.forEach((ingredient) => addText(vector, ingredient, 1.4));
  anchor.recipe.steps.forEach((step) => addText(vector, step, 1.2));
  return vector;
}

export function scoreRecipeAgainstAnchors(recipe: RecipeContent, anchors: Anchor[]): AnchorScore[] {
  const recipeVector = buildRecipeVector(recipe);
  const scored = anchors.map((anchor, index) => {
    const anchorVector = buildAnchorVector(anchor);
    return {
      index,
      anchorId: anchor.id,
      score: cosineSimilarity(recipeVector, anchorVector),
    };
  });

  scored.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }

    return left.index - right.index;
  });

  return scored.map(({ anchorId, score }) => ({ anchorId, score }));
}
