import {
  DEFAULT_SIMILARITY_WEIGHTS,
  buildRecipeSimilarityMatrix,
  normalizeSimilarityWeights,
} from "./similarity";
import type { PositionedRecipe, RecipeContent, SimilarityWeights } from "~/types/recipe-map";

export const WORLD = { width: 2400, height: 1700 } as const;

interface WorldSize {
  width: number;
  height: number;
}

interface LayoutOptions {
  weights?: Partial<SimilarityWeights> | SimilarityWeights;
  iterations?: number;
}

interface MutablePoint {
  x: number;
  y: number;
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

function recipeColor(recipe: RecipeContent): string {
  const hue = hashString(`${recipe.id}:${recipe.name}`) % 360;
  return `hsl(${hue} 68% 47%)`;
}

function initializePositions(
  recipes: RecipeContent[],
  world: WorldSize,
): Map<number, MutablePoint> {
  const positions = new Map<number, MutablePoint>();
  const centerX = world.width / 2;
  const centerY = world.height / 2;
  const baseRadius = Math.min(world.width, world.height) * 0.33;

  recipes.forEach((recipe, index) => {
    const rand = mulberry32(hashString(`${recipe.id}:${recipe.name}:seed`));
    const angle = (index / Math.max(recipes.length, 1)) * Math.PI * 2 + rand() * 0.38;
    const radius = baseRadius * (0.72 + rand() * 0.38);
    positions.set(recipe.id, {
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
    });
  });

  return positions;
}

function normalizeToWorld(
  positions: Map<number, MutablePoint>,
  world: WorldSize,
  margin: number,
): Map<number, MutablePoint> {
  const all = Array.from(positions.values());
  if (all.length === 0) {
    return positions;
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  all.forEach((point) => {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  });

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const targetWidth = world.width - margin * 2;
  const targetHeight = world.height - margin * 2;
  const scale = Math.min(targetWidth / spanX, targetHeight / spanY) * 0.94;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const normalized = new Map<number, MutablePoint>();
  positions.forEach((point, recipeId) => {
    normalized.set(recipeId, {
      x: clamp((point.x - centerX) * scale + world.width / 2, margin, world.width - margin),
      y: clamp((point.y - centerY) * scale + world.height / 2, margin, world.height - margin),
    });
  });

  return normalized;
}

function similarityToDistance(score: number): number {
  const clamped = clamp(score, 0, 1);
  return 110 + (1 - clamped) * 560;
}

export function positionRecipesBySimilarity(
  sourceRecipes: RecipeContent[],
  world: WorldSize,
  options: LayoutOptions = {},
): PositionedRecipe[] {
  if (sourceRecipes.length === 0) {
    return [];
  }

  const weights = normalizeSimilarityWeights(options.weights ?? DEFAULT_SIMILARITY_WEIGHTS);
  const matrix = buildRecipeSimilarityMatrix(sourceRecipes, weights);
  const similarityById = new Map<number, Map<number, number>>();

  matrix.forEach((list, recipeId) => {
    similarityById.set(recipeId, new Map(list.map((item) => [item.recipeId, item.score] as const)));
  });

  let positions = initializePositions(sourceRecipes, world);
  const velocities = new Map<number, MutablePoint>(
    sourceRecipes.map((recipe) => [recipe.id, { x: 0, y: 0 }] as const),
  );

  const iterations = Math.max(80, options.iterations ?? 180);
  const centerX = world.width / 2;
  const centerY = world.height / 2;
  const repulsion = 14000;
  const spring = 0.01;
  const centerPull = 0.0008;
  const damping = 0.87;

  for (let step = 0; step < iterations; step += 1) {
    const forces = new Map<number, MutablePoint>(
      sourceRecipes.map((recipe) => [recipe.id, { x: 0, y: 0 }] as const),
    );

    for (let leftIndex = 0; leftIndex < sourceRecipes.length; leftIndex += 1) {
      const left = sourceRecipes[leftIndex];
      if (!left) {
        continue;
      }
      const leftPoint = positions.get(left.id);
      if (!leftPoint) {
        continue;
      }

      for (let rightIndex = leftIndex + 1; rightIndex < sourceRecipes.length; rightIndex += 1) {
        const right = sourceRecipes[rightIndex];
        if (!right) {
          continue;
        }

        const rightPoint = positions.get(right.id);
        if (!rightPoint) {
          continue;
        }

        const dx = rightPoint.x - leftPoint.x;
        const dy = rightPoint.y - leftPoint.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const score = similarityById.get(left.id)?.get(right.id) ?? 0;
        const desired = similarityToDistance(score);
        const directionX = dx / distance;
        const directionY = dy / distance;
        const springForce = (distance - desired) * spring;
        const repulsionForce = repulsion / (distance * distance);
        const force = springForce - repulsionForce;

        const leftForce = forces.get(left.id);
        const rightForce = forces.get(right.id);
        if (!leftForce || !rightForce) {
          continue;
        }

        leftForce.x += directionX * force;
        leftForce.y += directionY * force;
        rightForce.x -= directionX * force;
        rightForce.y -= directionY * force;
      }
    }

    sourceRecipes.forEach((recipe) => {
      const point = positions.get(recipe.id);
      const velocity = velocities.get(recipe.id);
      const force = forces.get(recipe.id);
      if (!point || !velocity || !force) {
        return;
      }

      force.x += (centerX - point.x) * centerPull;
      force.y += (centerY - point.y) * centerPull;

      velocity.x = (velocity.x + force.x) * damping;
      velocity.y = (velocity.y + force.y) * damping;
      point.x += velocity.x;
      point.y += velocity.y;
    });
  }

  positions = normalizeToWorld(positions, world, 42);

  return sourceRecipes.map((recipe) => {
    const point = positions.get(recipe.id) ?? { x: world.width / 2, y: world.height / 2 };
    return {
      ...recipe,
      x: point.x,
      y: point.y,
      color: recipeColor(recipe),
      similarities: matrix.get(recipe.id) ?? [],
    };
  });
}
