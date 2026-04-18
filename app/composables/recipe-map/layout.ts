import { scoreRecipeAgainstAnchors } from "./similarity";
import type { AnchorSet, PositionedRecipe, RecipeContent } from "~/types/recipe-map";

interface WorldSize {
  width: number;
  height: number;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    let t = (value += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function softmax(values: number[]): number[] {
  if (values.length === 0) {
    return [];
  }

  const max = Math.max(...values);
  const exponentials = values.map((value) => Math.exp(value - max));
  const sum = exponentials.reduce((acc, value) => acc + value, 0);
  if (!Number.isFinite(sum) || sum <= 0) {
    const uniform = 1 / values.length;
    return values.map(() => uniform);
  }

  return exponentials.map((value) => value / sum);
}

function normalizeScores(rawScores: number[]): number[] {
  const hasPositive = rawScores.some((score) => score > 0);
  if (!hasPositive) {
    return rawScores.map(() => 1);
  }

  return rawScores.map((score) => Math.pow(Math.max(score, 0), 1.45) * 6);
}

export function getAnchorSetCenter(anchorSet: AnchorSet): { x: number; y: number } {
  if (anchorSet.anchors.length === 0) {
    return { x: 0, y: 0 };
  }

  const aggregate = anchorSet.anchors.reduce(
    (acc, anchor) => {
      acc.x += anchor.center.x;
      acc.y += anchor.center.y;
      return acc;
    },
    { x: 0, y: 0 },
  );

  return {
    x: aggregate.x / anchorSet.anchors.length,
    y: aggregate.y / anchorSet.anchors.length,
  };
}

export function positionRecipesByAnchors(
  sourceRecipes: RecipeContent[],
  anchorSet: AnchorSet,
  world: WorldSize,
): PositionedRecipe[] {
  const anchors = anchorSet.anchors;
  if (anchors.length === 0) {
    return sourceRecipes.map((recipe) => ({
      ...recipe,
      x: world.width / 2,
      y: world.height / 2,
      color: "#777",
      dominantAnchorId: "",
      dominantAnchorLabel: "未定義",
      similarities: [],
    }));
  }

  const anchorById = new Map(anchors.map((anchor) => [anchor.id, anchor]));
  const margin = 36;

  return sourceRecipes.map((recipe) => {
    const scored = scoreRecipeAgainstAnchors(recipe, anchors);
    const scoreById = new Map(scored.map((item) => [item.anchorId, item.score]));
    const rawScores = anchors.map((anchor) => scoreById.get(anchor.id) ?? 0);
    const weights = softmax(normalizeScores(rawScores));

    let x = 0;
    let y = 0;

    anchors.forEach((anchor, index) => {
      const weight = weights[index] ?? 0;
      x += anchor.center.x * weight;
      y += anchor.center.y * weight;
    });

    const topSimilarity = scored[0];
    const dominantAnchor = topSimilarity ? anchorById.get(topSimilarity.anchorId) : anchors[0];
    const dominantScore = topSimilarity?.score ?? 0;
    const spread = 34 + (1 - dominantScore) * 110;
    const rand = mulberry32(hashString(`${anchorSet.id}:${recipe.id}:${recipe.name}`));
    const angle = rand() * Math.PI * 2;
    const distance = spread * (0.35 + rand() * 0.65);

    x += Math.cos(angle) * distance;
    y += Math.sin(angle) * distance;

    const dominant = dominantAnchor ?? anchors[0];
    const similarities = scored
      .map((item) => {
        const anchor = anchorById.get(item.anchorId);
        if (!anchor) {
          return null;
        }
        return {
          anchorId: item.anchorId,
          anchorLabel: anchor.label,
          color: anchor.color,
          score: item.score,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item != null);

    return {
      ...recipe,
      x: clamp(x, margin, world.width - margin),
      y: clamp(y, margin, world.height - margin),
      color: dominant?.color ?? "#777",
      dominantAnchorId: dominant?.id ?? "",
      dominantAnchorLabel: dominant?.label ?? "未定義",
      similarities,
    };
  });
}
