import { describe, expect, it } from "vite-plus/test";

import { recipes } from "../recipes";
import {
  DEFAULT_SIMILARITY_WEIGHTS,
  buildRecipeSimilarityMatrix,
  normalizeSimilarityWeights,
  scoreRecipePair,
} from "../similarity";
import type { RecipeContent } from "~/types/recipe-map";

function findRecipe(name: string): RecipeContent {
  const recipe = recipes.find((item) => item.name === name);
  if (!recipe) {
    throw new Error(`Recipe not found: ${name}`);
  }
  return recipe;
}

describe("scoreRecipePair", () => {
  it("同一レシピ同士はスコアが1に近い", () => {
    const recipe = findRecipe("親子丼");
    const result = scoreRecipePair(recipe, recipe, DEFAULT_SIMILARITY_WEIGHTS);

    expect(result.score).toBeCloseTo(1, 10);
    expect(result.breakdown.ingredients).toBeCloseTo(1, 10);
    expect(result.breakdown.steps).toBeCloseTo(1, 10);
  });

  it("材料表記ゆれを正規化できる", () => {
    const left: RecipeContent = {
      id: 90001,
      name: "鶏照り焼き",
      description: "鶏もも肉をしょうゆで焼く",
      ingredients: ["鶏もも肉", "しょうゆ"],
      steps: ["鶏肉を焼く", "しょうゆだれを絡める"],
      instructions: ["鶏肉を焼く。", "しょうゆだれを絡める。"],
      time: "20分",
      difficulty: "やさしい",
    };

    const right: RecipeContent = {
      id: 90002,
      name: "鶏の照焼",
      description: "鶏肉を醤油で焼く",
      ingredients: ["鶏肉", "醤油"],
      steps: ["鶏肉を焼く", "醤油だれを絡める"],
      instructions: ["鶏肉を焼く。", "醤油だれを絡める。"],
      time: "20分",
      difficulty: "やさしい",
    };

    const result = scoreRecipePair(left, right, DEFAULT_SIMILARITY_WEIGHTS);
    expect(result.score).toBeGreaterThan(0.9);
  });

  it("時間差が大きいと時間スコアが下がる", () => {
    const quick = findRecipe("ラテ");
    const slow = findRecipe("ビーフシチュー");
    const result = scoreRecipePair(quick, slow, DEFAULT_SIMILARITY_WEIGHTS);

    expect(result.breakdown.time).toBeLessThan(0.2);
  });

  it("重み変更でスコア優位が入れ替わる", () => {
    const base: RecipeContent = {
      id: 91001,
      name: "試作A",
      description: "肉料理",
      ingredients: ["鶏肉", "醤油"],
      steps: ["強火で焼く", "最後に絡める"],
      instructions: ["強火で焼く。", "最後に絡める。"],
      time: "20分",
      difficulty: "やさしい",
    };

    const ingredientNear: RecipeContent = {
      id: 91002,
      name: "試作B",
      description: "似た材料だが工程が異なる",
      ingredients: ["鶏肉", "醤油"],
      steps: ["じっくり煮込む", "落とし蓋で煮る"],
      instructions: ["じっくり煮込む。", "落とし蓋で煮る。"],
      time: "20分",
      difficulty: "ふつう",
    };

    const stepNear: RecipeContent = {
      id: 91003,
      name: "試作C",
      description: "工程は似るが材料は異なる",
      ingredients: ["牛肉", "塩"],
      steps: ["強火で焼く", "最後に絡める"],
      instructions: ["強火で焼く。", "最後に絡める。"],
      time: "20分",
      difficulty: "ふつう",
    };

    const ingredientHeavy = normalizeSimilarityWeights({
      ingredients: 0.85,
      steps: 0.05,
      tags: 0.05,
      time: 0.05,
    });
    const stepHeavy = normalizeSimilarityWeights({
      ingredients: 0.05,
      steps: 0.85,
      tags: 0.05,
      time: 0.05,
    });

    const ingredientPriorityA = scoreRecipePair(base, ingredientNear, ingredientHeavy).score;
    const ingredientPriorityB = scoreRecipePair(base, stepNear, ingredientHeavy).score;
    expect(ingredientPriorityA).toBeGreaterThan(ingredientPriorityB);

    const stepPriorityA = scoreRecipePair(base, ingredientNear, stepHeavy).score;
    const stepPriorityB = scoreRecipePair(base, stepNear, stepHeavy).score;
    expect(stepPriorityB).toBeGreaterThan(stepPriorityA);
  });
});

describe("buildRecipeSimilarityMatrix", () => {
  it("左右対称な類似度行列を作る", () => {
    const sample = [findRecipe("親子丼"), findRecipe("牛丼"), findRecipe("クッキー")];
    const matrix = buildRecipeSimilarityMatrix(sample, DEFAULT_SIMILARITY_WEIGHTS);

    const oyako = sample[0];
    const gyudon = sample[1];
    if (!oyako || !gyudon) {
      throw new Error("sample recipes unavailable");
    }

    const oyakoToGyudon = matrix.get(oyako.id)?.find((item) => item.recipeId === gyudon.id);
    const gyudonToOyako = matrix.get(gyudon.id)?.find((item) => item.recipeId === oyako.id);

    expect(oyakoToGyudon?.score).toBeDefined();
    expect(oyakoToGyudon?.score).toBe(gyudonToOyako?.score);
  });
});
