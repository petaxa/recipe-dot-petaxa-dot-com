export interface Point {
  x: number;
  y: number;
}

export interface RecipeContent {
  id: number;
  name: string;
  description: string;
  ingredients: string[];
  steps: string[];
  time: string;
  difficulty: string;
}

export interface AnchorRecipe {
  description: string;
  ingredients: string[];
  steps: string[];
}

export interface Anchor {
  id: string;
  label: string;
  color: string;
  center: Point;
  radius: number;
  recipe: AnchorRecipe;
}

export interface AnchorSet {
  id: string;
  label: string;
  anchors: Anchor[];
}

export interface AnchorSimilarity {
  anchorId: string;
  anchorLabel: string;
  color: string;
  score: number;
}

export interface PositionedRecipe extends RecipeContent {
  x: number;
  y: number;
  color: string;
  dominantAnchorId: string;
  dominantAnchorLabel: string;
  similarities: AnchorSimilarity[];
}

export interface BackTarget {
  x: number;
  y: number;
  name: string;
  zoom: number;
}

export interface LegendItem {
  label: string;
  color: string;
}
