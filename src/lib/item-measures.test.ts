import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyDiscounts,
  itemSizeInput,
  itemSizeSchema,
  itemUnit,
  measuredName,
  pricePerMeasure,
} from "./item-measures";

const item = (name: string, unitPrice: number, extra = {}) => ({
  name,
  quantity: 1,
  unitPrice,
  ...extra,
});

test("reconhece item pesado, mesmo em compra antiga sem unidade", () => {
  const bread = item("Pão carioca", 26.9, { quantity: 0.174 });
  assert.equal(itemUnit(bread), "kg");
  assert.equal(measuredName(bread), "Pão carioca kg");
  assert.deepEqual(pricePerMeasure(bread), { price: 26.9, measure: "kg" });
  const fuel = item("Gasolina comum", 5.8, { quantity: 31.52 });
  assert.equal(measuredName(fuel), "Gasolina comum litro");
  assert.equal(
    itemUnit(item("Consulta", 200, { quantity: 1.5, kind: "service" })),
    "un",
  );
  // o que a pessoa escolheu vale mais do que a dedução
  assert.equal(itemUnit({ ...bread, unit: "un" }), "un");
});

test("calcula o preço por litro e por quilo da embalagem", () => {
  const cola = item("Refrigerante Coca-Cola", 7.95);
  assert.equal(pricePerMeasure(cola), null);
  assert.equal(measuredName(cola), "Refrigerante Coca-Cola");
  const known = { ...cola, size: "1,5 L" };
  assert.deepEqual(pricePerMeasure(known), { price: 5.3, measure: "L" });
  assert.equal(measuredName(known), "Refrigerante Coca-Cola 1,5 L");
  const box = pricePerMeasure(item("Cerveja 12x350ml", 42));
  assert.equal(box?.price.toFixed(2), "10.00");
  assert.equal(pricePerMeasure(item("Pão de forma 500g", 9))?.price, 18);
  // o tamanho corrigido troca o do nome
  assert.equal(
    measuredName(item("Coca-Cola 2L", 8, { size: "1 L" })),
    "Coca-Cola 1 L",
  );
  assert.equal(
    measuredName(item("Picanha 1kg", 80, { unit: "kg" })),
    "Picanha kg",
  );
});

test("não aceita tamanho cortado nem texto qualquer", () => {
  for (const value of ["1,", "1", "L", "grande", "1,5 L promo", null])
    assert.equal(itemSizeSchema.parse(value), null);
  assert.equal(itemSizeSchema.parse("12x350 ml"), "12x350 ml");
  assert.equal(itemSizeInput.parse(" "), null);
  assert.equal(itemSizeInput.safeParse("1,").success, false);
});

test("desconta a linha de desconto uma vez só", () => {
  const row = (unitPrice: number, totalPrice: number, discount: number) => ({
    quantity: 1,
    unitPrice,
    totalPrice,
    discount,
  });
  const bread = {
    quantity: 0.174,
    unitPrice: 26.9,
    totalPrice: 4.68,
    discount: 0,
  };
  // lido como impresso, já com desconto nos dois, ou só no total
  for (const cola of [
    row(8.29, 8.29, 0.34),
    row(7.95, 7.95, 0.34),
    row(8.29, 7.95, 0.34),
  ])
    assert.deepEqual(applyDiscounts([cola, bread], 12.63), [
      { quantity: 1, unitPrice: 7.95, totalPrice: 7.95 },
      { quantity: 0.174, unitPrice: 26.9, totalPrice: 4.68 },
    ]);
  assert.equal(
    applyDiscounts([row(8.29, 8.29, 0.34)], null)[0].totalPrice,
    7.95,
  );
});
