import type { Dish, Macros } from './types.ts';
import type { PlannedMeal } from './menu.ts';

export interface Portion {
  grams: number;
  measures: number; // em unidades da medida caseira, arredondado a meia
  measureName: string;
  macros: Macros;
}

const r = (n: number, s = 1) => Math.round(n / s) * s;

export function macrosFor(dish: Dish, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: r(dish.per100g.kcal * f),
    protein: r(dish.per100g.protein * f),
    carbs: r(dish.per100g.carbs * f),
    fat: r(dish.per100g.fat * f),
    fiber: r(dish.per100g.fiber * f),
  };
}

/** Porção de um prato para bater a meta de kcal da refeição de uma pessoa. */
export function portionFor(dish: Dish, mealKcal: number): Portion {
  const grams = r((mealKcal / dish.per100g.kcal) * 100, 5);
  return {
    grams,
    measures: Math.max(0.5, r(grams / dish.measure.grams, 0.5)),
    measureName: dish.measure.name,
    macros: macrosFor(dish, grams),
  };
}

export function formatMeasure(p: Portion): string {
  const n = p.measures;
  const txt = Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
  return `${txt} ${p.measureName}${n > 1 && !p.measureName.endsWith('s') ? '' : ''}`;
}

/**
 * Divide um prato entre os membros da casa conforme a meta de cada um.
 * Retorna as porções e o fator da receita (1 = receita da casa).
 */
export function splitDish(dish: Dish, members: { id: string; mealKcal: number }[], servings = 1) {
  const portions = members.map((m) => ({ memberId: m.id, ...portionFor(dish, m.mealKcal) }));
  const totalG = portions.reduce((a, p) => a + p.grams, 0) * servings;
  return { portions, totalG, recipeFactor: Math.round((totalG / dish.yieldG) * 100) / 100 };
}

export interface ShoppingItem {
  item: string;
  qty: number;
  unit: string;
  bc?: string;
  dishes: string[];
}

export function parseQty(q: string): { n: number; unit: string } | null {
  const t = q.trim();
  const frac = t.match(/^(\d+)\/(\d+)\s*(.*)$/);
  if (frac) return { n: Number(frac[1]) / Number(frac[2]), unit: frac[3].trim() };
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m) return null;
  return { n: Number(m[1].replace(',', '.')), unit: m[2].trim() };
}

/**
 * Lista de compras da semana: soma os ingredientes dos pratos cozinhados,
 * escalados pelo fator da receita (o jantar já cobre a marmita do dia seguinte).
 */
export function shoppingList(
  plan: PlannedMeal[],
  library: Dish[],
  members: { id: string; mealKcal: Record<string, number> }[],
): ShoppingItem[] {
  const byId = new Map(library.map((d) => [d.id, d]));
  const acc = new Map<string, ShoppingItem>();
  const cooked = plan.filter((m) => m.dishId && !m.leftoverOf);
  const leftovers = new Set(plan.filter((m) => m.leftoverOf).map((m) => m.leftoverOf));
  for (const m of cooked) {
    const d = byId.get(m.dishId!);
    if (!d) continue;
    const servings = leftovers.has(`${m.date}|${m.slot}`) ? 2 : 1;
    const { recipeFactor } = splitDish(
      d,
      members.map((x) => ({ id: x.id, mealKcal: x.mealKcal[m.slot] ?? 500 })),
      servings,
    );
    for (const ing of d.ingredients) {
      const q = parseQty(ing.qty);
      const k = `${ing.item}|${q?.unit ?? ''}`;
      const cur = acc.get(k) ?? { item: ing.item, qty: 0, unit: q?.unit ?? ing.qty, bc: ing.bc, dishes: [] };
      if (q) cur.qty += q.n * recipeFactor;
      if (!cur.dishes.includes(d.name)) cur.dishes.push(d.name);
      acc.set(k, cur);
    }
  }
  return [...acc.values()]
    .map((i) => ({ ...i, qty: Math.ceil(i.qty * 10) / 10 }))
    .sort((a, b) => a.item.localeCompare(b.item, 'pt-BR'));
}
