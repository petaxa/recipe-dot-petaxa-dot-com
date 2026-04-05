export interface Recipe {
  id: number;
  name: string;
  role: string;
  tastes: string[];
  big: string;
  mid: string;
  small: string;
  color: string;
  x: number;
  y: number;
  description: string;
  ingredients: string[];
  time: string;
  difficulty: string;
}

export type CompassMode = "role" | "taste";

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
