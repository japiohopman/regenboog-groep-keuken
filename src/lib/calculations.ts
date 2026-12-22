import type { AppSettings, DailyPlan, Ingredient, IngredientScope } from "../types";

export interface PeopleCount {
  regular: number;
  separate: number;
  total: number;
}

export interface ShoppingTotal {
  key: string;
  name: string;
  category: string;
  grams: number;
  dates: string[];
}

export function isSaturday(day: DailyPlan): boolean {
  return day.weekday.toLowerCase() === "zaterdag";
}

export function peopleForDay(day: DailyPlan, settings: AppSettings, frostDates: readonly string[] = []): PeopleCount {
  // Vorst wordt per voorspelde kookdag toegepast; de oude globale keuzeknop is niet meer leidend.
  const frostExpected = frostDates.includes(day.date);
  const regular = frostExpected ? settings.frostStandardPeople : settings.standardPeople;
  const separate = isSaturday(day)
    ? 0
    : frostExpected ? settings.frostSeparatePeople : settings.separatePeople;
  return { regular, separate, total: regular + separate };
}

export function portionsForScope(scope: IngredientScope, people: PeopleCount): number {
  if (scope === "regular") return people.regular;
  if (scope === "separate") return people.separate;
  return people.total;
}

export function ingredientQuantityGrams(ingredient: Ingredient, people: PeopleCount): number {
  return ingredient.gramsPerPerson * portionsForScope(ingredient.scope, people);
}

export function shoppingTotals(days: DailyPlan[], settings: AppSettings, frostDates: readonly string[] = []): ShoppingTotal[] {
  const totals = new Map<string, ShoppingTotal>();
  for (const day of days) {
    const people = peopleForDay(day, settings, frostDates);
    for (const ingredient of day.ingredients) {
      const servings = portionsForScope(ingredient.scope, people);
      if (servings <= 0) continue;
      const key = ingredient.name.trim().toLocaleLowerCase("nl-NL") + "::" + ingredient.category;
      const current = totals.get(key) ?? {
        key,
        name: ingredient.name.trim(),
        category: ingredient.category,
        grams: 0,
        dates: [],
      };
      current.grams += ingredientQuantityGrams(ingredient, people);
      if (!current.dates.includes(day.date)) current.dates.push(day.date);
      totals.set(key, current);
    }
  }
  return Array.from(totals.values()).sort((a, b) =>
    a.category.localeCompare(b.category, "nl") || a.name.localeCompare(b.name, "nl"),
  );
}

export function periodPortions(days: DailyPlan[], settings: AppSettings, frostDates: readonly string[] = []): number {
  return days.reduce((sum, day) => sum + peopleForDay(day, settings, frostDates).total, 0);
}

export function riceNeededGrams(servings: number, batchGrams: number, batchServings: number): number {
  if (batchServings <= 0) return 0;
  return (servings * batchGrams) / batchServings;
}

export function kgLabel(grams: number): string {
  return (grams / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 2 }) + " kg";
}

export function formatDate(date: string, options?: Intl.DateTimeFormatOptions): string {
  const value = new Date(date + "T12:00:00");
  return value.toLocaleDateString("nl-NL", options ?? {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}