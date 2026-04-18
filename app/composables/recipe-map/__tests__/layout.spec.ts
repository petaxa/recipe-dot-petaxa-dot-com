import { describe, expect, it } from "vite-plus/test";

import { WORLD, anchorSets } from "../anchors";
import { positionRecipesByAnchors } from "../layout";
import { recipes } from "../recipes";

describe("positionRecipesByAnchors", () => {
  it("同じ入力では座標が決定的になる", () => {
    const cuisine = anchorSets.find((item) => item.id === "cuisine");
    if (!cuisine) {
      throw new Error("Anchor set not found: cuisine");
    }

    const first = positionRecipesByAnchors(recipes, cuisine, WORLD);
    const second = positionRecipesByAnchors(recipes, cuisine, WORLD);

    expect(first.length).toBe(second.length);
    first.forEach((recipe, index) => {
      expect(recipe.x).toBe(second[index]?.x);
      expect(recipe.y).toBe(second[index]?.y);
      expect(recipe.dominantAnchorId).toBe(second[index]?.dominantAnchorId);
    });
  });

  it("アンカーセットを切り替えると座標分布が変化する", () => {
    const cuisine = anchorSets.find((item) => item.id === "cuisine");
    const style = anchorSets.find((item) => item.id === "style");
    if (!cuisine || !style) {
      throw new Error("Anchor sets not found");
    }

    const cuisineLayout = positionRecipesByAnchors(recipes, cuisine, WORLD);
    const styleLayout = positionRecipesByAnchors(recipes, style, WORLD);
    const changedCount = cuisineLayout.filter((recipe, index) => {
      const target = styleLayout[index];
      if (!target) {
        return false;
      }
      return Math.hypot(recipe.x - target.x, recipe.y - target.y) > 60;
    }).length;

    expect(changedCount).toBeGreaterThan(Math.floor(recipes.length * 0.65));
  });

  it("全レシピがワールド内に収まる", () => {
    const style = anchorSets.find((item) => item.id === "style");
    if (!style) {
      throw new Error("Anchor set not found: style");
    }

    const positioned = positionRecipesByAnchors(recipes, style, WORLD);
    positioned.forEach((recipe) => {
      expect(recipe.x).toBeGreaterThanOrEqual(0);
      expect(recipe.y).toBeGreaterThanOrEqual(0);
      expect(recipe.x).toBeLessThanOrEqual(WORLD.width);
      expect(recipe.y).toBeLessThanOrEqual(WORLD.height);
    });
  });
});
