import assert from "node:assert/strict";
import test from "node:test";

import { calculateServingGroup, calculateServingPlan } from "../src/domain/servings.ts";

test("keeps expected attendance and production margin separate", () => {
  const result = calculateServingPlan({
    regular: { expectedServings: 75, margin: { kind: "fixed", servings: 7 } },
    separate: { expectedServings: 28 },
  });

  assert.deepEqual(result, {
    regular: {
      expectedServings: 75,
      marginServings: 7,
      productionServings: 82,
      marginRule: { kind: "fixed", servings: 7 },
    },
    separate: {
      expectedServings: 28,
      marginServings: 0,
      productionServings: 28,
      marginRule: { kind: "fixed", servings: 0 },
    },
    totals: {
      expectedServings: 103,
      marginServings: 7,
      productionServings: 110,
    },
  });
});

test("supports a percentage margin and rounds it up to a whole portion", () => {
  const result = calculateServingGroup({
    expectedServings: 75,
    margin: { kind: "percentage", percent: 5 },
  });

  assert.equal(result.expectedServings, 75);
  assert.equal(result.marginServings, 4);
  assert.equal(result.productionServings, 79);
});

test("allows a group to have zero expected servings", () => {
  const result = calculateServingPlan({
    regular: { expectedServings: 82 },
    separate: { expectedServings: 0, margin: { kind: "fixed", servings: 0 } },
  });

  assert.equal(result.separate.productionServings, 0);
  assert.equal(result.totals.productionServings, 82);
});

test("does not add a margin when the rule is omitted", () => {
  const result = calculateServingGroup({ expectedServings: 28 });

  assert.equal(result.marginServings, 0);
  assert.equal(result.productionServings, 28);
});

test("rejects negative or fractional serving counts", () => {
  assert.throws(() => calculateServingGroup({ expectedServings: -1 }), RangeError);
  assert.throws(() => calculateServingGroup({ expectedServings: 1.5 }), RangeError);
  assert.throws(
    () => calculateServingGroup({
      expectedServings: 10,
      margin: { kind: "fixed", servings: 0.5 },
    }),
    RangeError,
  );
});

test("rejects invalid percentage margins", () => {
  for (const percent of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => calculateServingGroup({
        expectedServings: 10,
        margin: { kind: "percentage", percent },
      }),
      RangeError,
    );
  }
});

test("rejects totals outside JavaScript's safe integer range", () => {
  assert.throws(
    () => calculateServingPlan({
      regular: { expectedServings: Number.MAX_SAFE_INTEGER },
      separate: { expectedServings: 1 },
    }),
    RangeError,
  );
});
