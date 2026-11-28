// Tipos de domínio compartilhados entre o app web e um futuro app nativo.
// Nada aqui depende de React, navegador ou Supabase.

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high';
export type Goal = 'lose' | 'maintain' | 'gain' | 'eat_better';
export type Pace = 'light' | 'moderate' | 'firm';
export type ThemeId = 'arcade' | 'games';
export type BodyType = 'a' | 'b';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type MealStatus = 'followed' | 'swapped' | 'slipped';
export type SlipAction = 'rebalance' | 'compensate';

/** Restrições e alergias reconhecidas pela biblioteca de pratos. */
export type Restriction =
  | 'vegetarian'
  | 'no_pork'
  | 'no_red_meat'
  | 'no_fish'
  | 'gluten'
  | 'lactose'
  | 'egg'
  | 'peanut'
  | 'tree_nut'
  | 'shellfish'
  | 'soy';

export interface Profile {
  id: string;
  displayName: string;
  sex: Sex;
  birthDate: string; // AAAA-MM-DD
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number | null;
  activity: ActivityLevel;
  goal: Goal;
  pace?: Pace | null;
  restrictions: Restriction[];
  allergies: Restriction[];
  dislikes: string[];
  theme: ThemeId;
  bodyType: BodyType;
  startStage: number; // 1..5 escolhido no cadastro
  avatarUrl?: string | null;
  avatarEnabled: boolean;
  /** Casos em que o app bloqueia o déficit (gestante, transtorno alimentar). Menor de 18 é calculado pela data. */
  safetyFlags: { pregnant?: boolean; eatingDisorder?: boolean };
}

export interface Targets {
  kcalPerDay: number;
  proteinG: number;
  fiberG: number;
  bmr: number;
  tdee: number;
  deficitBlocked: boolean;
  notes: string[];
}

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface Range {
  low: number;
  high: number;
}

export interface Dish {
  id: string;
  name: string;
  slot: 'main' | 'breakfast' | 'snack';
  /** Valores por 100 g do prato pronto. */
  per100g: Macros;
  /** Rendimento da receita da casa, em gramas de prato pronto. */
  yieldG: number;
  /** Medida caseira para mostrar a porção ("colher de servir"). */
  measure: { name: string; grams: number };
  ingredients: { item: string; qty: string; bc?: string }[];
  steps: string[];
  /** Ingredientes que tornam o prato impróprio para a restrição. */
  contains: Restriction[];
  hasLegumes: boolean;
  addedSugarG: number;
  /** Pratos equivalentes para o botão "troquei". */
  swaps: string[];
  tags: string[];
}
