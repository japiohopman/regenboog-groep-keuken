import assert from "node:assert/strict";
import test from "node:test";

import {
  convertUnitQuantity,
  UnitConfigurationError,
  UnitConversionError,
} from "../src/domain/units.ts";

const units = [
  { code: "g", dimension: "mass", baseUnitCode: "g", factorToBase: 1 },
  { code: "kg", dimension: "mass", baseUnitCode: "g", factorToBase: 1000 },
  { code: "oz", dimension: "mass", baseUnitCode: "g", factorToBase: 28.349523125 },
  { code: "ml", dimension: "volume", baseUnitCode: "ml", factorToBase: 1 },
  { code: "l", dimension: "volume", baseUnitCode: "ml", factorToBase: 1000 },
  { code: "us_cup", dimension: "volume", baseUnitCode: "ml", factorToBase: 236.5882365 },
  { code: "metric_cup", dimension: "volume", baseUnitCode: "ml", factorToBase: 250 },
  { code: "us_fl_oz", dimension: "volume", baseUnitCode: "ml", factorToBase: 29.5735295625 },
];

test("converts mass units through their shared base unit", () => {
  const result = convertUnitQuantity({
    quantity: 2.5,
    fromUnitCode: "kg",
    toUnitCode: "g",
    units,
  });

  assert.equal(result.quantity, 2500);
  assert.equal(result.method, "standard");
});

test("distinguishes a weight ounce from a US fluid ounce", () => {
  const weightOunce = convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "oz",
    toUnitCode: "g",
    units,
  });

  assert.ok(Math.abs(weightOunce.quantity - 28.349523125) < 1e-12);
  assert.throws(() => convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "oz",
    toUnitCode: "us_fl_oz",
    units,
  }), UnitConversionError);
});

test("converts volume units without treating cups as a weight", () => {
  const result = convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "us_cup",
    toUnitCode: "ml",
    units,
  });

  assert.ok(Math.abs(result.quantity - 236.5882365) < 1e-10);
  assert.equal(result.method, "standard");
  assert.throws(() => convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "us_cup",
    toUnitCode: "g",
    units,
  }), UnitConversionError);
});

test("uses a configured ingredient conversion for cups to grams", () => {
  const ingredientConversions = [
    {
      ingredientId: "plain-flour",
      fromUnitCode: "us_cup",
      toUnitCode: "g",
      factor: 120,
      context: "Spoon-filled US cup, levelled",
    },
  ];

  const result = convertUnitQuantity({
    quantity: 2,
    fromUnitCode: "us_cup",
    toUnitCode: "g",
    units,
    ingredientConversions,
    ingredientId: "plain-flour",
  });

  assert.equal(result.quantity, 240);
  assert.equal(result.method, "ingredient");
  assert.equal(result.context, "Spoon-filled US cup, levelled");
});

test("does not reuse another ingredient's cup-to-gram conversion", () => {
  assert.throws(() => convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "us_cup",
    toUnitCode: "g",
    units,
    ingredientConversions: [{
      ingredientId: "plain-flour",
      fromUnitCode: "us_cup",
      toUnitCode: "g",
      factor: 120,
    }],
    ingredientId: "dry-rice",
  }), UnitConversionError);
});

test("can use the reverse of a configured ingredient conversion", () => {
  const result = convertUnitQuantity({
    quantity: 240,
    fromUnitCode: "g",
    toUnitCode: "us_cup",
    units,
    ingredientConversions: [{
      ingredientId: "plain-flour",
      fromUnitCode: "us_cup",
      toUnitCode: "g",
      factor: 120,
    }],
    ingredientId: "plain-flour",
  });

  assert.ok(Math.abs(result.quantity - 2) < 1e-12);
  assert.equal(result.method, "ingredient");
});

test("returns the quantity unchanged for the same unit", () => {
  const result = convertUnitQuantity({
    quantity: 15,
    fromUnitCode: "g",
    toUnitCode: "g",
    units,
  });

  assert.equal(result.quantity, 15);
  assert.equal(result.method, "identity");
});

test("rejects invalid quantities and invalid unit configuration", () => {
  assert.throws(() => convertUnitQuantity({
    quantity: -1, fromUnitCode: "g", toUnitCode: "kg", units,
  }), RangeError);

  assert.throws(() => convertUnitQuantity({
    quantity: Number.POSITIVE_INFINITY, fromUnitCode: "g", toUnitCode: "kg", units,
  }), RangeError);

  assert.throws(() => convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "g",
    toUnitCode: "kg",
    units: [...units, units[0]],
  }), UnitConfigurationError);

  assert.throws(() => convertUnitQuantity({
    quantity: 1,
    fromUnitCode: "unknown",
    toUnitCode: "kg",
    units,
  }), UnitConfigurationError);
});
