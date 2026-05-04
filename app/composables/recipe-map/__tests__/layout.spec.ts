import { describe, expect, it } from "vite-plus/test";

import { WORLD, positionRecipesBySimilarity } from "../layout";
import { recipes } from "../recipes";
import { normalizeSimilarityWeights } from "../similarity";

describe("positionRecipesBySimilarity", () => {
  it("同じ入力では座標が決定的になる", () => {
    const weights = normalizeSimilarityWeights({
      ingredients: 0.46,
      steps: 0.29,
      tags: 0.2,
      time: 0.05,
    });

    const first = positionRecipesBySimilarity(recipes, WORLD, { weights, iterations: 120 });
    const second = positionRecipesBySimilarity(recipes, WORLD, { weights, iterations: 120 });

    expect(first.length).toBe(second.length);
    first.forEach((recipe, index) => {
      expect(recipe.x).toBe(second[index]?.x);
      expect(recipe.y).toBe(second[index]?.y);
      expect(recipe.similarities[0]?.recipeId).toBe(second[index]?.similarities[0]?.recipeId);
    });
  });

  it("重みを変えると座標分布が変化する", () => {
    const ingredientHeavy = normalizeSimilarityWeights({
      ingredients: 0.85,
      steps: 0.05,
      tags: 0.05,
      time: 0.05,
    });
    const timeHeavy = normalizeSimilarityWeights({
      ingredients: 0.05,
      steps: 0.05,
      tags: 0.05,
      time: 0.85,
    });

    const ingredientLayout = positionRecipesBySimilarity(recipes, WORLD, {
      weights: ingredientHeavy,
      iterations: 120,
    });
    const timeLayout = positionRecipesBySimilarity(recipes, WORLD, {
      weights: timeHeavy,
      iterations: 120,
    });
    const changedCount = ingredientLayout.filter((recipe, index) => {
      const target = timeLayout[index];
      if (!target) {
        return false;
      }
      return Math.hypot(recipe.x - target.x, recipe.y - target.y) > 50;
    }).length;

    expect(changedCount).toBeGreaterThan(Math.floor(recipes.length * 0.45));
  });

  it("全レシピがワールド内に収まる", () => {
    const positioned = positionRecipesBySimilarity(recipes, WORLD, { iterations: 120 });
    positioned.forEach((recipe) => {
      expect(recipe.x).toBeGreaterThanOrEqual(0);
      expect(recipe.y).toBeGreaterThanOrEqual(0);
      expect(recipe.x).toBeLessThanOrEqual(WORLD.width);
      expect(recipe.y).toBeLessThanOrEqual(WORLD.height);
    });
  });

  it("各レシピに他レシピとの類似度一覧が付与される", () => {
    const positioned = positionRecipesBySimilarity(recipes, WORLD, { iterations: 120 });

    positioned.forEach((recipe) => {
      expect(recipe.similarities.length).toBe(recipes.length - 1);
      recipe.similarities.forEach((item) => {
        expect(item.recipeId).not.toBe(recipe.id);
      });
    });
  });
});
