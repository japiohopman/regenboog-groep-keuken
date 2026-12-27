/**
 * Pure serving calculations for the kitchen domain.
 *
 * Expected attendance and production margin are deliberately kept separate.
 * Downstream recipe and shopping calculations should use productionServings
 * exactly once, while the UI can still show expected attendance and margin.
 */

export type ServingMarginRule =
  | { kind: "fixed"; servings: number }
  | { kind: "percentage"; percent: number };

export interface ServingGroupInput {
  /** Expected people/portions for this group, excluding production margin. */
  expectedServings: number;
  /** Optional margin rule. When omitted, no margin is added. */
  margin?: ServingMarginRule;
}

export interface ServingGroupResult {
  expectedServings: number;
  marginServings: number;
  productionServings: number;
  marginRule: ServingMarginRule;
}

export interface ServingPlanInput {
  regular: ServingGroupInput;
  separate: ServingGroupInput;
}

export interface ServingPlanResult {
  regular: ServingGroupResult;
  separate: ServingGroupResult;
  totals: {
    expectedServings: number;
    marginServings: number;
    productionServings: number;
  };
}

const NO_MARGIN: ServingMarginRule = { kind: "fixed", servings: 0 };

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

function addSafely(a: number, b: number, label: string): number {
  const result = a + b;
  if (!Number.isSafeInteger(result)) {
    throw new RangeError(`${label} exceeds the safe integer range.`);
  }
  return result;
}

function calculateMargin(expectedServings: number, rule: ServingMarginRule): number {
  switch (rule.kind) {
    case "fixed":
      assertNonNegativeInteger(rule.servings, "Fixed margin");
      return rule.servings;

    case "percentage": {
      if (!Number.isFinite(rule.percent) || rule.percent < 0) {
        throw new RangeError("Margin percentage must be a finite non-negative number.");
      }

      // Always round a percentage margin up to a whole portion so the rule
      // cannot accidentally produce less than the configured safety margin.
      const margin = Math.ceil((expectedServings * rule.percent) / 100);
      if (!Number.isSafeInteger(margin)) {
        throw new RangeError("Calculated margin exceeds the safe integer range.");
      }
      return margin;
    }

    default: {
      const exhaustive: never = rule;
      throw new TypeError(`Unsupported margin rule: ${String(exhaustive)}`);
    }
  }
}

export function calculateServingGroup(input: ServingGroupInput): ServingGroupResult {
  assertNonNegativeInteger(input.expectedServings, "Expected servings");

  const marginRule = input.margin ?? NO_MARGIN;
  const marginServings = calculateMargin(input.expectedServings, marginRule);
  const productionServings = addSafely(
    input.expectedServings,
    marginServings,
    "Production servings",
  );

  return {
    expectedServings: input.expectedServings,
    marginServings,
    productionServings,
    marginRule: { ...marginRule },
  };
}

/**
 * Resolve expected attendance, margin, and kitchen production totals per group.
 *
 * For example, 75 regular expected servings + a fixed margin of 7, and
 * 28 separate servings + no margin, resolves to 103 expected and 110 to cook.
 */
export function calculateServingPlan(input: ServingPlanInput): ServingPlanResult {
  const regular = calculateServingGroup(input.regular);
  const separate = calculateServingGroup(input.separate);

  return {
    regular,
    separate,
    totals: {
      expectedServings: addSafely(
        regular.expectedServings,
        separate.expectedServings,
        "Expected servings total",
      ),
      marginServings: addSafely(
        regular.marginServings,
        separate.marginServings,
        "Margin servings total",
      ),
      productionServings: addSafely(
        regular.productionServings,
        separate.productionServings,
        "Production servings total",
      ),
    },
  };
}
