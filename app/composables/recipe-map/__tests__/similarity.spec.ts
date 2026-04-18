import { describe, expect, it } from "vite-plus/test";

import { anchorSets } from "../anchors";
import { recipes } from "../recipes";
import { scoreRecipeAgainstAnchors } from "../similarity";

function findRecipe(name: string) {
  const recipe = recipes.find((item) => item.name === name);
  if (!recipe) {
    throw new Error(`Recipe not found: ${name}`);
  }
  return recipe;
}

describe("scoreRecipeAgainstAnchors", () => {
  it("親子丼が料理圏アンカーでは和食に最も近くなる", () => {
    const cuisine = anchorSets.find((item) => item.id === "cuisine");
    if (!cuisine) {
      throw new Error("Anchor set not found: cuisine");
    }

    const result = scoreRecipeAgainstAnchors(findRecipe("親子丼"), cuisine.anchors);
    expect(result[0]?.anchorId).toBe("washoku");
  });

  it("回鍋肉が料理圏アンカーでは中華に最も近くなる", () => {
    const cuisine = anchorSets.find((item) => item.id === "cuisine");
    if (!cuisine) {
      throw new Error("Anchor set not found: cuisine");
    }

    const result = scoreRecipeAgainstAnchors(findRecipe("回鍋肉"), cuisine.anchors);
    expect(result[0]?.anchorId).toBe("chuka");
  });

  it("クッキーが料理圏アンカーでは甘味に寄る", () => {
    const cuisine = anchorSets.find((item) => item.id === "cuisine");
    if (!cuisine) {
      throw new Error("Anchor set not found: cuisine");
    }

    const result = scoreRecipeAgainstAnchors(findRecipe("クッキー"), cuisine.anchors);
    expect(result[0]?.anchorId).toBe("sweets");
  });
});
