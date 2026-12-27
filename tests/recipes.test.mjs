import assert from "node:assert/strict";
import test from "node:test";

import { scaleRecipe } from "../src/domain/recipes.ts";

test("scales every recipe line from 10 to 110 production servings", () => {
  const recipe = {
    baseServings: 10,
    targetServings: 110,
    ingredients: [
      { ingredientId: "rice", quantity: 2000, unitCode: "g" },
      { ingredientId: "stock", quantity: 0.5, unitCode: "l" },
    ],
  };

  const result = scaleRecipe(recipe);

  assert.equal(result.scalingFactor, 11);
  assert.deepEqual(result.ingredients, [
    { ingredientId: "rice", baseQuantity: 2000, scaledQuantity: 22000, unitCode: "g" },
    { ingredientId: "stock", baseQuantity: 0.5, scaledQuantity: 5.5, unitCode: "l" },
  ]);
});

test("scales down without changing the source quantities", () => {
  const sourceIngredients = [
    { ingredientId: "potato", quantity: 2, unitCode: "kg" },
  ];

  const result = scaleRecipe({
    baseServings: 10,
    targetServings: 5,
    ingredients: sourceIngredients,
  });

  assert.equal(result.ingredients[0].scaledQuantity, 1);
  assert.deepEqual(sourceIngredients, [
    { ingredientId: "potato", quantity: 2, unitCode: "kg" },
  ]);
});

test("supports a zero target for a meal group that is not served", () => {
  const result = scaleRecipe({
    baseServings: 10,
    targetServings: 0,
    ingredients: [{ ingredientId: "rice", quantity: 2000, unitCode: "g" }],
  });

  assert.equal(result.scalingFactor, 0);
  assert.equal(result.ingredients[0].scaledQuantity, 0);
});

test("does not round recipe quantities prematurely", () => {
  const result = scaleRecipe({
    baseServings: 3,
    targetServings: 10,
    ingredients: [{ ingredientId: "spice", quantity: 1, unitCode: "g" }],
  });

  assert.ok(Math.abs(result.ingredients[0].scaledQuantity - 10 / 3) < 1e-12);
});

test("rejects invalid recipe yields", () => {
  assert.throws(() => scaleRecipe({
    baseServings: 0,
    targetServings: 10,
    ingredients: [],
  }), RangeError);

  assert.throws(() => scaleRecipe({
    baseServings: 10,
    targetServings: -1,
    ingredients: [],
  }), RangeError);

  assert.throws(() => scaleRecipe({
    baseServings: 10,
    targetServings: 1.5,
    ingredients: [],
  }), RangeError);
});

test("rejects invalid ingredient rows and quantities", () => {
  const invalidRows = [
    { ingredientId: "", quantity: 10, unitCode: "g" },
    { ingredientId: "rice", quantity: -1, unitCode: "g" },
    { ingredientId: "rice", quantity: Number.NaN, unitCode: "g" },
    { ingredientId: "rice", quantity: 10, unitCode: "" },
  ];

  for (const ingredient of invalidRows) {
    assert.throws(() => scaleRecipe({
      baseServings: 10,
      targetServings: 20,
      ingredients: [ingredient],
    }));
  }
});

test("rejects scaled quantities that overflow", () => {
  assert.throws(() => scaleRecipe({
    baseServings: 1,
    targetServings: 2,
    ingredients: [{ ingredientId: "salt", quantity: Number.MAX_VALUE, unitCode: "g" }],
  }), RangeError);
});
