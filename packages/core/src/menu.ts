import { addDays, weekDays } from './dates.ts';
import type { Dish, MealSlot, Restriction } from './types.ts';

export interface PlannedMeal {
  date: string;
  slot: MealSlot;
  dishId: string | null; // null = refeição livre
  /** Prato cozinhado no jantar anterior e levado como marmita. */
  leftoverOf?: string;
  free?: boolean;
}

export interface HouseholdPrefs {
  /** Restrições de qualquer membro valem para a casa inteira. */
  restrictions: Restriction[];
  dislikes: string[];
  /** Pratos usados nas 2 semanas anteriores (a biblioteca gira para não repetir por 3 semanas). */
  recentDishIds: string[];
  /** Refeição livre: dia (0 = seg ... 6 = dom) e refeição. Padrão: sábado à noite. */
  freeMeal?: { day: number; slot: MealSlot } | null;
  /** Pratos marcados com ♥ por alguém da casa: entram primeiro (respeitando o rodízio). */
  favorites?: string[];
  /** Pratos que alguém pediu para não sugerir mais. */
  blocked?: string[];
}

/** Gerador pseudoaleatório determinístico, para o mesmo cardápio sair igual em todos os aparelhos. */
export function seededRandom(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const DIET_RESTRICTIONS: Restriction[] = ['vegetarian', 'no_pork', 'no_red_meat', 'no_fish'];

export function dishFits(d: Dish, restrictions: Restriction[]): boolean {
  return !restrictions.some((r) => d.contains.includes(r));
}

export function dishDisliked(d: Dish, dislikes: string[]): boolean {
  const text = (d.name + ' ' + d.ingredients.map((i) => i.item).join(' ')).toLowerCase();
  return dislikes.some((w) => w.trim() && text.includes(w.trim().toLowerCase()));
}

/** Uma pessoa com alergia ganha uma troca quando o prato não serve para ela. */
export function personalSwap(
  dish: Dish,
  library: Dish[],
  allergies: Restriction[],
  restrictions: Restriction[] = [],
): Dish | null {
  if (dishFits(dish, allergies)) return null;
  const all = [...allergies, ...restrictions];
  const byId = new Map(library.map((d) => [d.id, d]));
  for (const id of dish.swaps) {
    const s = byId.get(id);
    if (s && dishFits(s, all)) return s;
  }
  return library.find((d) => d.slot === dish.slot && d.id !== dish.id && dishFits(d, all)) ?? null;
}

export function swapOptions(dish: Dish, library: Dish[], restrictions: Restriction[]): Dish[] {
  const byId = new Map(library.map((d) => [d.id, d]));
  const listed = dish.swaps.map((id) => byId.get(id)).filter((d): d is Dish => !!d && dishFits(d, restrictions));
  if (listed.length >= 3) return listed;
  const extra = library.filter(
    (d) => d.slot === dish.slot && d.id !== dish.id && !listed.includes(d) && dishFits(d, restrictions),
  );
  return [...listed, ...extra].slice(0, 5);
}

/**
 * Monta a semana da casa:
 * - cada jantar rende a marmita do almoço seguinte;
 * - segunda e sábado o almoço é cozinhado na hora;
 * - feijão ou lentilha em pelo menos 5 dias;
 * - uma refeição livre (sábado à noite, por padrão);
 * - não repete pratos das 2 semanas anteriores, quando possível.
 * Restrições de dieta e alergias de qualquer membro filtram a biblioteca.
 */
export function planWeek(start: string, library: Dish[], prefs: HouseholdPrefs, seed = ''): PlannedMeal[] {
  const rnd = seededRandom(start + seed);
  const blocked = new Set(prefs.blocked ?? []);
  const fav = new Set(prefs.favorites ?? []);
  const fits = (d: Dish) => dishFits(d, prefs.restrictions) && !dishDisliked(d, prefs.dislikes) && !blocked.has(d.id);
  const fresh = (d: Dish) => !prefs.recentDishIds.includes(d.id);

  const pool = (slot: Dish['slot']) => {
    const ok = library.filter((d) => d.slot === slot && fits(d));
    const base = ok.length ? ok : library.filter((d) => d.slot === slot && dishFits(d, prefs.restrictions.filter((r) => DIET_RESTRICTIONS.includes(r))));
    const favFresh = shuffle(base.filter((d) => fresh(d) && fav.has(d.id)), rnd);
    const preferred = shuffle(base.filter((d) => fresh(d) && !fav.has(d.id)), rnd);
    const rest = shuffle(base.filter((d) => !fresh(d)), rnd);
    return [...favFresh, ...preferred, ...rest];
  };

  const mains = pool('main');
  const legumes = mains.filter((d) => d.hasLegumes);
  const others = mains.filter((d) => !d.hasLegumes);
  const days = weekDays(start);
  const free = prefs.freeMeal === undefined ? { day: 5, slot: 'dinner' as MealSlot } : prefs.freeMeal;

  // Pratos cozinhados: almoço de segunda, almoço de sábado e cada jantar (menos o livre).
  // Ordem: seg-almoço, seg..dom jantares, sáb-almoço.
  const cookSlots: { date: string; slot: MealSlot }[] = [];
  cookSlots.push({ date: days[0], slot: 'lunch' });
  days.forEach((date, i) => {
    if (!(free && free.day === i && free.slot === 'dinner')) cookSlots.push({ date, slot: 'dinner' });
    if (i === 5) cookSlots.push({ date, slot: 'lunch' });
  });

  // Escolhe alternando leguminosas e outros, garantindo leguminosa em pelo menos 5 dias.
  const used = new Set<string>();
  const take = (list: Dish[]) => {
    const d = list.find((x) => !used.has(x.id)) ?? list[0];
    if (d) used.add(d.id);
    return d;
  };
  const cooked = new Map<string, Dish>();
  const key = (date: string, slot: MealSlot) => `${date}|${slot}`;
  // Leguminosas nos jantares de seg, qua, sex e nos almoços de seg e sáb: cobrem 5+ dias com as marmitas.
  const legumeSlots = new Set([key(days[0], 'lunch'), key(days[0], 'dinner'), key(days[2], 'dinner'), key(days[4], 'dinner'), key(days[5], 'lunch')]);
  for (const c of cookSlots) {
    const wantLegume = legumeSlots.has(key(c.date, c.slot));
    const d = take(wantLegume && legumes.length ? legumes : others.length ? others : legumes);
    if (d) cooked.set(key(c.date, c.slot), d);
  }

  const out: PlannedMeal[] = [];
  const breakfasts = pool('breakfast');
  const snacks = pool('snack');
  days.forEach((date, i) => {
    out.push({ date, slot: 'breakfast', dishId: breakfasts[i % Math.max(1, breakfasts.length)]?.id ?? null });
    // Almoço
    const cookedLunch = cooked.get(key(date, 'lunch'));
    if (cookedLunch) out.push({ date, slot: 'lunch', dishId: cookedLunch.id });
    else {
      // Marmita do jantar anterior; se o anterior foi livre, marmita do almoço anterior.
      const prev = addDays(date, -1);
      const fromDinner = cooked.get(key(prev, 'dinner'));
      const fromLunch = cooked.get(key(prev, 'lunch'));
      const src = fromDinner ?? fromLunch ?? take(others.length ? others : legumes);
      out.push({ date, slot: 'lunch', dishId: src?.id ?? null, leftoverOf: fromDinner ? key(prev, 'dinner') : fromLunch ? key(prev, 'lunch') : undefined });
    }
    out.push({ date, slot: 'snack', dishId: snacks[i % Math.max(1, snacks.length)]?.id ?? null });
    if (free && free.day === i && free.slot === 'dinner') out.push({ date, slot: 'dinner', dishId: null, free: true });
    else out.push({ date, slot: 'dinner', dishId: cooked.get(key(date, 'dinner'))?.id ?? null });
  });
  return out;
}

export function legumeDays(plan: PlannedMeal[], library: Dish[]): number {
  const byId = new Map(library.map((d) => [d.id, d]));
  const days = new Set<string>();
  for (const m of plan) if (m.dishId && byId.get(m.dishId)?.hasLegumes) days.add(m.date);
  return days.size;
}

/**
 * Opções para a pessoa escolher numa refeição: até `n` pratos do mesmo tipo que servem
 * para a casa, com favoritos primeiro e sem os bloqueados nem o prato atual.
 */
export function menuOptions(
  slot: Dish['slot'],
  library: Dish[],
  prefs: Pick<HouseholdPrefs, 'restrictions' | 'dislikes' | 'favorites' | 'blocked' | 'recentDishIds'>,
  opts: { exclude?: string[]; n?: number; seed?: string; preferLegumes?: boolean } = {},
): Dish[] {
  const rnd = seededRandom(opts.seed ?? slot);
  const fav = new Set(prefs.favorites ?? []);
  const blocked = new Set(prefs.blocked ?? []);
  const exclude = new Set(opts.exclude ?? []);
  const ok = library.filter(
    (d) => d.slot === slot && !exclude.has(d.id) && !blocked.has(d.id) && dishFits(d, prefs.restrictions) && !dishDisliked(d, prefs.dislikes),
  );
  const score = (d: Dish) =>
    (fav.has(d.id) ? 4 : 0) + (prefs.recentDishIds.includes(d.id) ? -2 : 0) + (opts.preferLegumes && d.hasLegumes ? 2 : 0) + rnd();
  return ok.sort((a, b) => score(b) - score(a)).slice(0, opts.n ?? 3);
}
