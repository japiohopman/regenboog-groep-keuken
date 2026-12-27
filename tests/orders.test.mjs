import assert from "node:assert/strict";
import test from "node:test";

import {
  aggregateIngredientRequirements,
  calculatePackageOrder,
} from "../src/domain/orders.ts";

test("aggregates the same ingredient across dishes and dates", () => {
  const result = aggregateIngredientRequirements([
    {
      ingredientId: "rice",
      ingredientName: "Droge rijst",
      quantity: 3.2,
      unitCode: "kg",
      sourceId: "dish-mon",
      sourceDate: "2026-12-28",
    },
    {
      ingredientId: "rice",
      ingredientName: "Droge rijst",
      quantity: 4.14,
      unitCode: "kg",
      sourceId: "dish-tue",
      sourceDate: "2026-12-29",
    },
    {
      ingredientId: "rice",
      ingredientName: "Droge rijst",
      quantity: 0,
      unitCode: "kg",
      sourceId: "dish-wed",
      sourceDate: "2026-12-30",
    },
  ]);

  assert.deepEqual(result, [{
    ingredientId: "rice",
    ingredientName: "Droge rijst",
    unitCode: "kg",
    requiredQuantity: 7.34,
    dates: ["2026-12-28", "2026-12-29"],
    sourceReferences: [
      { id: "dish-mon", date: "2026-12-28" },
      { id: "dish-tue", date: "2026-12-29" },
    ],
  }]);
});

test("does not aggregate the same ingredient when units differ", () => {
  const result = aggregateIngredientRequirements([
    {
      ingredientId: "potato",
      ingredientName: "Aardappel",
      quantity: 1000,
      unitCode: "g",
      sourceId: "dish-a",
      sourceDate: "2026-12-28",
    },
    {
      ingredientId: "potato",
      ingredientName: "Aardappel",
      quantity: 2,
      unitCode: "kg",
      sourceId: "dish-b",
      sourceDate: "2026-12-29",
    },
  ]);

  assert.equal(result.length, 2);
});

test("rejects incomplete or negative ingredient requirements", () => {
  assert.throws(() => aggregateIngredientRequirements([{
    ingredientId: "rice",
    ingredientName: "Droge rijst",
    quantity: -1,
    unitCode: "kg",
    sourceId: "dish",
    sourceDate: "2026-12-28",
  }]), RangeError);

  assert.throws(() => aggregateIngredientRequirements([{
    ingredientId: "",
    ingredientName: "Droge rijst",
    quantity: 1,
    unitCode: "kg",
    sourceId: "dish",
    sourceDate: "2026-12-28",
  }]), TypeError);
});

test("rounds a 7.34 kg requirement up to two 5 kg packages", () => {
  const result = calculatePackageOrder({
    requiredQuantity: 7.34,
    packageQuantity: 5,
    unitCode: "kg",
    packagePriceMinor: 1500,
    currencyCode: "EUR",
  });

  assert.deepEqual(result, {
    requiredQuantity: 7.34,
    packageQuantity: 5,
    packageCount: 2,
    purchasedQuantity: 10,
    surplusQuantity: 2.66,
    packagePriceMinor: 1500,
    purchaseCostMinor: 3000,
    consumptionCostMinor: 2202,
    currencyCode: "EUR",
    unitCode: "kg",
  });
});

test("does not order an extra package because of floating-point noise", () => {
  const result = calculatePackageOrder({
    requiredQuantity: 0.3,
    packageQuantity: 0.1,
    unitCode: "kg",
    packagePriceMinor: 1000,
    currencyCode: "EUR",
  });

  assert.equal(result.packageCount, 3);
  assert.equal(result.surplusQuantity, 0);
});

test("returns zero packages for a zero requirement", () => {
  const result = calculatePackageOrder({
    requiredQuantity: 0,
    packageQuantity: 5,
    unitCode: "kg",
    packagePriceMinor: 1500,
    currencyCode: "EUR",
  });

  assert.equal(result.packageCount, 0);
  assert.equal(result.purchaseCostMinor, 0);
  assert.equal(result.consumptionCostMinor, 0);
});

test("rejects invalid package sizes, prices, and currency codes", () => {
  assert.throws(() => calculatePackageOrder({
    requiredQuantity: 10,
    packageQuantity: 0,
    unitCode: "kg",
    packagePriceMinor: 1000,
    currencyCode: "EUR",
  }), RangeError);

  assert.throws(() => calculatePackageOrder({
    requiredQuantity: 10,
    packageQuantity: 2,
    unitCode: "kg",
    packagePriceMinor: -1,
    currencyCode: "EUR",
  }), RangeError);

  assert.throws(() => calculatePackageOrder({
    requiredQuantity: 10,
    packageQuantity: 2,
    unitCode: "kg",
    packagePriceMinor: 1000,
    currencyCode: "eur",
  }), TypeError);
});
