// Quantidade e tamanho dos itens de cupons: "0,174 kg", "2 L", "12x350 ml".
// Cálculo puro, para o servidor e para o navegador.
import { z } from "zod";

/** Como o item foi vendido. O preço unitário vale para uma destas unidades. */
export const itemUnits = ["un", "kg", "l"] as const;
export type ItemUnit = (typeof itemUnits)[number];

type MeasuredItem = {
  name: string;
  quantity: number;
  unitPrice: number;
  unit?: string | null;
  size?: string | null;
  kind?: string | null;
};

const sizeSource =
  "(?:(\\d+)\\s*x\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(kg|gr?|litros?|lt|l|ml)(?![a-zà-ú0-9])";
const factors: Record<string, [measure: "kg" | "L", factor: number]> = {
  kg: ["kg", 1],
  g: ["kg", 0.001],
  gr: ["kg", 0.001],
  l: ["L", 1],
  lt: ["L", 1],
  litro: ["L", 1],
  litros: ["L", 1],
  ml: ["L", 0.001],
};

/** "1,5 L" → 1,5 litro. null se o texto não tiver um peso ou volume. */
function parseSize(text: string) {
  const match = new RegExp(`(?<![\\d.,])${sizeSource}`, "i").exec(text);
  if (!match) return null;
  const [measure, factor] = factors[match[3].toLowerCase()];
  const amount =
    Number(match[1] ?? 1) * Number(match[2].replace(",", ".")) * factor;
  return amount > 0 ? { amount, measure, text: match[0] } : null;
}

const isWholeSize = (value: string) => parseSize(value)?.text === value;

export const itemUnitSchema = z.enum(itemUnits).nullable().catch(null);
/** Da IA: o que não for um tamanho completo vira null. */
export const itemSizeSchema = z
  .string()
  .trim()
  .max(30)
  .refine(isWholeSize)
  .nullable()
  .catch(null);
/** Da pessoa: vazio apaga, e o que não for um tamanho é recusado. */
export const itemSizeInput = z
  .string()
  .trim()
  .max(30)
  .refine((value) => !value || isWholeSize(value))
  .transform((value) => value || null)
  .nullable();

const fuel = /\b(gasolina|gasol|etanol|alcool|álcool|diesel|gnv)\b/i;

/** A unidade informada ou, em itens antigos, a que a quantidade indica. */
export function itemUnit({ unit, name, quantity, kind }: MeasuredItem) {
  const known = itemUnitSchema.parse(unit ?? null);
  if (known) return known;
  if (kind === "service") return "un";
  // ninguém leva 0,174 unidade: foi pesado, ou abastecido
  const fraction = !Number.isInteger(Number(quantity));
  if (!fraction) return "un";
  return fuel.test(name) ? "l" : "kg";
}

/** Tamanho da embalagem: o informado vale mais do que o do nome. */
export function itemSize(item: MeasuredItem) {
  if (itemUnit(item) !== "un" || item.kind === "service") return null;
  return parseSize(item.size ?? "") ?? parseSize(item.name);
}

/** Preço por kg ou litro. null se o tamanho não for conhecido. */
export function pricePerMeasure(item: MeasuredItem) {
  const unit = itemUnit(item);
  const price = Number(item.unitPrice);
  if (unit === "kg") return { price, measure: "kg" as const };
  if (unit === "l") return { price, measure: "L" as const };
  const size = itemSize(item);
  return size && { price: price / size.amount, measure: size.measure };
}

/**
 * Nome com a medida, para comparar preços: "Pão carioca kg",
 * "Coca-Cola 1 L". É o que o serviço de preços sabe ler.
 */
export function measuredName(item: MeasuredItem) {
  const name = item.name.trim();
  if (item.kind === "service") return name;
  const unit = itemUnit(item);
  const bare = name
    .replace(new RegExp(sizeSource, "gi"), " ")
    .replace(/\s+/g, " ")
    .trim();
  if (unit === "kg") return /\bkg\b/i.test(bare) ? bare : `${bare} kg`.trim();
  if (unit === "l")
    return /\blitro\b/i.test(bare) ? bare : `${bare} litro`.trim();
  return item.size && isWholeSize(item.size)
    ? `${bare} ${item.size}`.trim()
    : name;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * Desconta de cada item o que a nota imprime na linha de baixo. Se a leitura
 * já veio com desconto, a soma bate com o total pago e nada muda.
 */
export function applyDiscounts<
  T extends {
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    discount: number;
  },
>(items: T[], amount: number | null): Omit<T, "discount">[] {
  const read = items.map(({ discount: _, ...item }) => item);
  const net = items.map(({ discount, ...item }) => {
    if (!(discount > 0) || discount >= item.totalPrice) return item;
    const gross = cents(item.quantity * item.unitPrice);
    const alreadyNet = Math.abs(gross - discount - item.totalPrice) < 0.015;
    const totalPrice = alreadyNet
      ? item.totalPrice
      : cents(item.totalPrice - discount);
    return {
      ...item,
      totalPrice,
      unitPrice: cents(totalPrice / item.quantity),
    };
  });
  if (amount === null) return net;
  const gap = (rows: { totalPrice: number }[]) =>
    cents(
      Math.abs(rows.reduce((sum, row) => sum + row.totalPrice, 0) - amount),
    );
  return gap(read) < gap(net) ? read : net;
}

export const itemDiscountSchema = z.coerce
  .number()
  .finite()
  .transform(Math.abs)
  .catch(0);

/** Instruções para a IA que lê cupons e notas. */
export const itemMeasurePrompt = `- "unit" de cada item: como ele foi vendido. "kg" se foi pesado (ex.: "0,174 kg X 26,90"), "l" se foi por litro (combustível) e "un" para o resto. "quantity" e "unitPrice" seguem essa unidade: 0,174 kg a 26,90 o quilo é quantity 0.174, unitPrice 26.9 e totalPrice 4.68. Se a nota pesar em gramas, converta para kg.
- "size" de cada item: peso ou volume da embalagem escrito na descrição, ex.: "1,5 L", "500 g", "12x350 ml". Se a descrição estiver cortada (ex.: "COCA COLA 1," ou "COCA COLA 2"), sem a unidade, ou se o item for pesado, use null. Nunca deduza o tamanho pelo preço nem pela marca.
- "discount" de cada item: o desconto impresso para ele, em geral na linha de baixo ("desconto -0,34" é 0.34), ou 0. Mantenha em "unitPrice" e "totalPrice" os valores impressos na linha do item, antes do desconto, e em "amount" o valor final pago. Desconto nunca é um item.`;
