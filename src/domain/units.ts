/**
 * Unit conversion engine driven by explicit unit and ingredient-conversion data.
 *
 * Standard conversions stay within one dimension (mass, volume, count).
 * Cross-dimension conversions, such as cups to grams, require an
 * ingredient-specific conversion supplied by the caller (ultimately D1 data).
 */

export type UnitDimension = "mass" | "volume" | "count";

export interface MeasurementUnitDefinition {
  code: string;
  dimension: UnitDimension;
  /** Canonical unit for this dimension, for example g or ml. */
  baseUnitCode: string;
  /** Number of canonical units represented by one unit of this kind. */
  factorToBase: number;
}

export interface IngredientUnitConversion {
  ingredientId: string;
  fromUnitCode: string;
  toUnitCode: string;
  /** Target-unit amount for one source unit. */
  factor: number;
  /** Optional kitchen context, such as dry, sifted, packed, or chopped. */
  context?: string;
}

export interface ConvertUnitInput {
  quantity: number;
  fromUnitCode: string;
  toUnitCode: string;
  units: readonly MeasurementUnitDefinition[];
  ingredientConversions?: readonly IngredientUnitConversion[];
  ingredientId?: string;
}

export interface ConvertUnitResult {
  quantity: number;
  fromUnitCode: string;
  toUnitCode: string;
  /** Multiplier applied to the supplied quantity. */
  factor: number;
  method: "identity" | "standard" | "ingredient";
  ingredientId?: string;
  context?: string;
}

export class UnitConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnitConfigurationError";
  }
}

export class UnitConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnitConversionError";
  }
}

function buildUnitMap(units: readonly MeasurementUnitDefinition[]): Map<string, MeasurementUnitDefinition> {
  const unitMap = new Map<string, MeasurementUnitDefinition>();

  for (const unit of units) {
    if (!unit.code.trim() || !unit.baseUnitCode.trim()) {
      throw new UnitConfigurationError("Every unit must have a code and base unit code.");
    }
    if (!["mass", "volume", "count"].includes(unit.dimension)) {
      throw new UnitConfigurationError(`Unsupported unit dimension for ${unit.code}.`);
    }
    if (!Number.isFinite(unit.factorToBase) || unit.factorToBase <= 0) {
      throw new UnitConfigurationError(`Unit ${unit.code} must have a positive finite base factor.`);
    }
    if (unitMap.has(unit.code)) {
      throw new UnitConfigurationError(`Duplicate unit code: ${unit.code}.`);
    }
    unitMap.set(unit.code, unit);
  }

  for (const unit of unitMap.values()) {
    const baseUnit = unitMap.get(unit.baseUnitCode);
    if (
      !baseUnit
      || baseUnit.dimension !== unit.dimension
      || baseUnit.baseUnitCode !== baseUnit.code
      || baseUnit.factorToBase !== 1
    ) {
      throw new UnitConfigurationError(
        `Unit ${unit.code} refers to an invalid base unit: ${unit.baseUnitCode}.`,
      );
    }
  }

  return unitMap;
}

function findIngredientConversion(
  conversions: readonly IngredientUnitConversion[],
  ingredientId: string,
  fromUnitCode: string,
  toUnitCode: string,
): { factor: number; context?: string } | undefined {
  for (const conversion of conversions) {
    if (
      !conversion.ingredientId.trim()
      || !conversion.fromUnitCode.trim()
      || !conversion.toUnitCode.trim()
      || !Number.isFinite(conversion.factor)
      || conversion.factor <= 0
    ) {
      throw new UnitConfigurationError("Ingredient conversions must have valid IDs, units, and positive finite factors.");
    }
  }

  const direct = conversions.find((conversion) =>
    conversion.ingredientId === ingredientId
    && conversion.fromUnitCode === fromUnitCode
    && conversion.toUnitCode === toUnitCode
  );

  if (direct) return { factor: direct.factor, context: direct.context };

  const reverse = conversions.find((conversion) =>
    conversion.ingredientId === ingredientId
    && conversion.fromUnitCode === toUnitCode
    && conversion.toUnitCode === fromUnitCode
  );

  if (reverse) return { factor: 1 / reverse.factor, context: reverse.context };
  return undefined;
}

export function convertUnitQuantity(input: ConvertUnitInput): ConvertUnitResult {
  if (!Number.isFinite(input.quantity) || input.quantity < 0) {
    throw new RangeError("Conversion quantity must be finite and non-negative.");
  }

  const unitMap = buildUnitMap(input.units);
  const from = unitMap.get(input.fromUnitCode);
  const to = unitMap.get(input.toUnitCode);

  if (!from) throw new UnitConfigurationError(`Unknown source unit: ${input.fromUnitCode}.`);
  if (!to) throw new UnitConfigurationError(`Unknown target unit: ${input.toUnitCode}.`);

  if (from.code === to.code) {
    return {
      quantity: input.quantity,
      fromUnitCode: from.code,
      toUnitCode: to.code,
      factor: 1,
      method: "identity",
    };
  }

  if (from.dimension === to.dimension && from.baseUnitCode === to.baseUnitCode) {
    const factor = from.factorToBase / to.factorToBase;
    const quantity = input.quantity * factor;

    if (!Number.isFinite(quantity)) {
      throw new RangeError("Converted quantity exceeds the finite number range.");
    }

    return {
      quantity,
      fromUnitCode: from.code,
      toUnitCode: to.code,
      factor,
      method: "standard",
    };
  }

  if (!input.ingredientId?.trim()) {
    throw new UnitConversionError(
      `Cannot convert ${from.code} to ${to.code} without an ingredient-specific conversion.`,
    );
  }

  const ingredientConversion = findIngredientConversion(
    input.ingredientConversions ?? [],
    input.ingredientId,
    from.code,
    to.code,
  );

  if (!ingredientConversion) {
    throw new UnitConversionError(
      `No configured conversion from ${from.code} to ${to.code} for ingredient ${input.ingredientId}.`,
    );
  }

  const quantity = input.quantity * ingredientConversion.factor;
  if (!Number.isFinite(quantity)) {
    throw new RangeError("Converted quantity exceeds the finite number range.");
  }

  return {
    quantity,
    fromUnitCode: from.code,
    toUnitCode: to.code,
    factor: ingredientConversion.factor,
    method: "ingredient",
    ingredientId: input.ingredientId,
    ...(ingredientConversion.context ? { context: ingredientConversion.context } : {}),
  };
}
