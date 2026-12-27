/**
 * Ingredient aggregation and package-order calculations.
 *
 * Inputs must already be converted to the ingredient's chosen purchase unit.
 * This module never guesses unit conversions or chooses supplier products.
 */

export interface IngredientRequirementInput {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unitCode: string;
  sourceId: string;
  sourceDate: string;
}

export interface AggregatedIngredientRequirement {
  ingredientId: string;
  ingredientName: string;
  unitCode: string;
  requiredQuantity: number;
  dates: string[];
  sourceReferences: Array<{ id: string; date: string }>;
}

export interface PackageOrderInput {
  requiredQuantity: number;
  packageQuantity: number;
  unitCode: string;
  /** Price in the currency's minor unit (for EUR: euro cents). */
  packagePriceMinor: number;
  currencyCode: string;
}

export interface PackageOrderResult {
  requiredQuantity: number;
  packageQuantity: number;
  packageCount: number;
  purchasedQuantity: number;
  surplusQuantity: number;
  packagePriceMinor: number;
  purchaseCostMinor: number;
  /** Allocated consumption cost, rounded to the nearest minor unit. */
  consumptionCostMinor: number;
  currencyCode: string;
  unitCode: string;
}

function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be finite and non-negative.`);
  }
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be positive and finite.`);
  }
}

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

/**
 * Merge requirements for the same canonical ingredient and unit.
 * Different units deliberately remain separate until converted explicitly.
 */
export function aggregateIngredientRequirements(
  requirements: readonly IngredientRequirementInput[],
): AggregatedIngredientRequirement[] {
  const grouped = new Map<string, {
    ingredientId: string;
    ingredientName: string;
    unitCode: string;
    requiredQuantity: number;
    sources: Map<string, { id: string; date: string }>;
  }>();

  for (const requirement of requirements) {
    if (
      !requirement.ingredientId.trim()
      || !requirement.ingredientName.trim()
      || !requirement.unitCode.trim()
      || !requirement.sourceId.trim()
      || !requirement.sourceDate.trim()
    ) {
      throw new TypeError("Ingredient requirements need an ID, name, unit, source ID, and source date.");
    }
    assertFiniteNonNegative(requirement.quantity, "Ingredient requirement quantity");
    if (requirement.quantity === 0) continue;

    const key = JSON.stringify([requirement.ingredientId, requirement.unitCode]);
    const current = grouped.get(key) ?? {
      ingredientId: requirement.ingredientId,
      ingredientName: requirement.ingredientName.trim(),
      unitCode: requirement.unitCode,
      requiredQuantity: 0,
      sources: new Map<string, { id: string; date: string }>(),
    };

    current.requiredQuantity += requirement.quantity;
    if (!Number.isFinite(current.requiredQuantity)) {
      throw new RangeError(`Aggregated quantity for ${requirement.ingredientId} exceeds the finite number range.`);
    }

    const sourceKey = JSON.stringify([requirement.sourceId, requirement.sourceDate]);
    current.sources.set(sourceKey, { id: requirement.sourceId, date: requirement.sourceDate });
    grouped.set(key, current);
  }

  return Array.from(grouped.values())
    .map((item) => {
      const sourceReferences = Array.from(item.sources.values())
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
      return {
        ingredientId: item.ingredientId,
        ingredientName: item.ingredientName,
        unitCode: item.unitCode,
        requiredQuantity: item.requiredQuantity,
        dates: Array.from(new Set(sourceReferences.map((source) => source.date))).sort(),
        sourceReferences,
      };
    })
    .sort((a, b) =>
      a.ingredientName.localeCompare(b.ingredientName, "nl")
      || a.unitCode.localeCompare(b.unitCode, "nl"),
    );
}

/**
 * Calculate whole supplier packages from an already-normalized requirement.
 * Package rounding is deliberately the last quantity step, after aggregation.
 */
export function calculatePackageOrder(input: PackageOrderInput): PackageOrderResult {
  assertFiniteNonNegative(input.requiredQuantity, "Required quantity");
  assertPositiveFinite(input.packageQuantity, "Package quantity");
  assertSafeInteger(input.packagePriceMinor, "Package price");
  if (!input.unitCode.trim()) throw new TypeError("Package unit code is required.");
  if (!/^[A-Z]{3}$/.test(input.currencyCode)) {
    throw new TypeError("Currency code must be a three-letter uppercase code.");
  }

  const rawPackageRatio = input.requiredQuantity / input.packageQuantity;
  if (!Number.isFinite(rawPackageRatio)) {
    throw new RangeError("Package count exceeds the finite number range.");
  }

  // Compensate only for machine-precision noise around an exact whole pack.
  // A genuinely positive remainder still rounds up to another full package.
  const nearestInteger = Math.round(rawPackageRatio);
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(rawPackageRatio)) * 4;
  const normalizedRatio = Math.abs(rawPackageRatio - nearestInteger) <= tolerance
    ? nearestInteger
    : rawPackageRatio;
  const packageCount = Math.ceil(normalizedRatio);
  assertSafeInteger(packageCount, "Package count");

  const purchasedQuantity = packageCount * input.packageQuantity;
  const purchaseCostMinor = packageCount * input.packagePriceMinor;
  const consumptionCostMinor = Math.round(rawPackageRatio * input.packagePriceMinor);

  if (!Number.isFinite(purchasedQuantity)) {
    throw new RangeError("Purchased quantity exceeds the finite number range.");
  }
  assertSafeInteger(purchaseCostMinor, "Purchase cost");
  assertSafeInteger(consumptionCostMinor, "Consumption cost");

  const rawSurplus = purchasedQuantity - input.requiredQuantity;
  const surplusTolerance = Number.EPSILON
    * Math.max(1, Math.abs(purchasedQuantity), Math.abs(input.requiredQuantity))
    * 8;
  const surplusQuantity = rawSurplus <= surplusTolerance ? 0 : rawSurplus;

  return {
    requiredQuantity: input.requiredQuantity,
    packageQuantity: input.packageQuantity,
    packageCount,
    purchasedQuantity,
    surplusQuantity,
    packagePriceMinor: input.packagePriceMinor,
    purchaseCostMinor,
    consumptionCostMinor,
    currencyCode: input.currencyCode,
    unitCode: input.unitCode,
  };
}
