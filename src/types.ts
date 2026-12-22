export type Scenario = "normal" | "frost";
export type MealType = "daghap" | "maaltijdsoep";
export type DayStatus = "idee" | "bevestigd";
export type IngredientScope = "regular" | "separate" | "everyone";

export interface PortionTargets {
  meatGrams: number;
  vegetableGrams: number;
  starchGrams: number;
}

export interface Ingredient {
  id: string;
  name: string;
  category: string;
  gramsPerPerson: number;
  scope: IngredientScope;
}

export interface PrepTask {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyPlan {
  periodId?: string;
  date: string;
  weekday: string;
  mealType: MealType;
  usesRice: boolean;
  riceScope: IngredientScope;
  menu: string;
  separateMenu: string;
  dessert: string;
  note: string;
  status: DayStatus;
  ingredients: Ingredient[];
  prepTasks: PrepTask[];
}

export interface AppSettings {
  /** Legacy field: automatic weather rules now select cold-day portions. */
  scenario?: Scenario;
  standardPeople: number;
  separatePeople: number;
  frostStandardPeople: number;
  frostSeparatePeople: number;
  portions: PortionTargets;
  riceBatchGrams: number;
  riceBatchServings: number;
}

export interface PlanningPeriod {
  id: string;
  name: string;
  /** Inclusive first day of the operational period. */
  startDate: string;
  /** Exclusive closing date: the first day the period is no longer active. */
  endDate: string;
  status: "active" | "archived";
  settings: AppSettings;
}

export interface AppState {
  settings: AppSettings;
  days: DailyPlan[];
  periods: PlanningPeriod[];
  activePeriodId: string;
}