export interface RecipeContent {
  id: number;
  name: string;
  description: string;
  ingredients: string[];
  steps: string[];
  instructions: string[];
  time: string;
  difficulty: "やさしい" | "ふつう" | "むずかしい";
}

export interface SimilarityBreakdown {
  ingredients: number;
  steps: number;
  tags: number;
  time: number;
}

export interface SimilarityWeights {
  ingredients: number;
  steps: number;
  tags: number;
  time: number;
}

export interface SimilarityWeightInputs {
  ingredients: number;
  steps: number;
  tags: number;
  time: number;
}

export interface RecipeSimilarity {
  recipeId: number;
  recipeName: string;
  score: number;
  breakdown: SimilarityBreakdown;
}

export interface PositionedRecipe extends RecipeContent {
  x: number;
  y: number;
  color: string;
  similarities: RecipeSimilarity[];
}

export interface BackTarget {
  x: number;
  y: number;
  name: string;
  zoom: number;
}
