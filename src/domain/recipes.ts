/**
 * Pure recipe scaling.
 *
 * Quantities remain in their original units and are not rounded here.
 * Unit conversion and purchase-package rounding are separate domain steps.
 */

export interface RecipeIngredientInput {
  ingredientId: string;
  quantity: number;
  unitCode: string;
}

export interface ScaleRecipeInput {
  /** The yield of the recipe as written. Must be greater than zero. */
  baseServings: number;
  /** Desired production yield. Zero is supported for an unused meal group. */
  targetServings: number;
  ingredients: readonly RecipeIngredientInput[];
}

export interface ScaledRecipeIngredient {
  ingredientId: string;
  baseQuantity: number;
  scaledQuantity: number;
  unitCode: string;
}

export interface ScaledRecipeResult {
  baseServings: number;
  targetServings: number;
  scalingFactor: number;
  ingredients: ScaledRecipeIngredient[];
}

function assertPositiveSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive safe integer.`);
  }
}

function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

/**
 * Scale recipe ingredient quantities proportionally to a target production yield.
 *
 * The function deliberately does not convert units or round ingredient amounts.
 * That allows later steps to convert compatible units, aggregate ingredients,
 * and only then round up to supplier package sizes.
 */
export function scaleRecipe(input: ScaleRecipeInput): ScaledRecipeResult {
  assertPositiveSafeInteger(input.baseServings, "Recipe base servings");
  assertNonNegativeSafeInteger(input.targetServings, "Target servings");

  if (!Array.isArray(input.ingredients)) {
    throw new TypeError("Recipe ingredients must be an array.");
  }

  const scalingFactor = input.targetServings / input.baseServings;
  const ingredients = input.ingredients.map((ingredient, index) => {
    if (!ingredient.ingredientId.trim()) {
      throw new TypeError(`Recipe ingredient at index ${index} is missing an ingredient ID.`);
    }
    if (!ingredient.unitCode.trim()) {
      throw new TypeError(`Recipe ingredient at index ${index} is missing a unit code.`);
    }
    if (!Number.isFinite(ingredient.quantity) || ingredient.quantity < 0) {
      throw new RangeError(
        `Recipe ingredient quantity at index ${index} must be finite and non-negative.`,
      );
    }

    const scaledQuantity = ingredient.quantity * scalingFactor;
    if (!Number.isFinite(scaledQuantity)) {
      throw new RangeError(
        `Scaled recipe quantity at index ${index} exceeds the finite number range.`,
      );
    }

    return {
      ingredientId: ingredient.ingredientId,
      baseQuantity: ingredient.quantity,
      scaledQuantity,
      unitCode: ingredient.unitCode,
    };
  });

  return {
    baseServings: input.baseServings,
    targetServings: input.targetServings,
    scalingFactor,
    ingredients,
  };
}
