import { describe, expect, it } from 'vitest';
import {
  bmr, computeTargets, mealTargets, allowedPaces, goalProgress, ageOn,
  rebalance, minutesToBurn, excessToGrams, slipExcess, weekBalance,
  phaseStars, streak, avatarStage, mealCoins, workoutCoins, DEFAULT_GOALS,
  summarizeWeek, aerobicGoalForWeek, planWeek, legumeDays, DISHES, DISH_BY_ID,
  portionFor, splitDish, shoppingList, personalSwap, exerciseScore, rankScores,
  weekStart, addDays, dishFits, swapOptions, isStrengthWorkout,
} from '../src/index.ts';
import type { Profile } from '../src/index.ts';

const base: Profile = {
  id: 'p1', displayName: 'Pessoa', sex: 'male', birthDate: '1986-06-15', heightCm: 178, weightKg: 92,
  targetWeightKg: 80, activity: 'light', goal: 'lose', pace: 'moderate', restrictions: [], allergies: [],
  dislikes: [], theme: 'arcade', bodyType: 'a', startStage: 2, avatarEnabled: true, safetyFlags: {},
};
const ON = new Date(2026, 10, 28);

describe('motor nutricional', () => {
  it('Mifflin-St Jeor', () => {
    expect(bmr('male', 80, 180, 30)).toBe(1780);
    expect(bmr('female', 60, 165, 30)).toBeCloseTo(1320.25);
  });
  it('idade considera aniversário', () => {
    expect(ageOn('1986-06-15', ON)).toBe(40);
    expect(ageOn('1986-12-15', ON)).toBe(39);
  });
  it('déficit moderado e proteína pelo peso-meta', () => {
    const t = computeTargets(base, ON);
    // TMB = 920 + 1112,5 - 200 + 5 = 1837,5 ; ×1,375 = 2526,6 ; -550 = 1976,6 -> 1980
    expect(t.bmr).toBe(1838);
    expect(t.kcalPerDay).toBe(1980);
    expect(t.proteinG).toBe(128); // 80 × 1,6
    expect(t.fiberG).toBe(28);
  });
  it('ritmo firme só com IMC > 27', () => {
    expect(allowedPaces({ weightKg: 92, heightCm: 178 })).toContain('firm'); // IMC 29
    expect(allowedPaces({ weightKg: 75, heightCm: 178 })).not.toContain('firm');
    const t = computeTargets({ ...base, weightKg: 75, pace: 'firm' }, ON);
    expect(t.notes.join()).toMatch(/moderado/);
  });
  it('perda máxima de 1% do peso por semana', () => {
    const t = computeTargets({ ...base, weightKg: 70, heightCm: 150, sex: 'female', pace: 'firm', activity: 'high' }, ON);
    // IMC 31; 1% de 70 kg = 0,7 kg × 7700 / 7 = 770 kcal/dia, menor que o firme (825)
    expect(t.notes.join()).toMatch(/1%/);
  });
  it('respeita o piso de kcal', () => {
    const t = computeTargets({ ...base, sex: 'female', weightKg: 55, heightCm: 155, activity: 'sedentary', birthDate: '1960-01-01' }, ON);
    expect(t.kcalPerDay).toBe(1200);
  });
  it('ganho limitado a 0,25% por semana e proteína 1,6', () => {
    const t = computeTargets({ ...base, goal: 'gain', weightKg: 60 }, ON);
    // 0,25% de 60 = 0,15 kg × 7700 / 7 = 165 kcal
    expect(t.kcalPerDay).toBe(Math.round((t.tdee + 165) / 10) * 10);
    expect(t.proteinG).toBe(96);
  });
  it('manter: sem ajuste e proteína 1,2', () => {
    const t = computeTargets({ ...base, goal: 'maintain' }, ON);
    expect(t.kcalPerDay).toBe(Math.round(t.tdee / 10) * 10);
    expect(t.proteinG).toBe(110);
  });
  it('bloqueia déficit para menor de 18 e gestante', () => {
    expect(computeTargets({ ...base, birthDate: '2010-01-01' }, ON).deficitBlocked).toBe(true);
    const g = computeTargets({ ...base, sex: 'female', safetyFlags: { pregnant: true } }, ON);
    expect(g.deficitBlocked).toBe(true);
    expect(g.kcalPerDay).toBe(Math.round(g.tdee / 10) * 10);
  });
  it('divide 25/35/10/30', () => {
    expect(mealTargets(2000)).toEqual({ breakfast: 500, lunch: 700, snack: 200, dinner: 600 });
  });
  it('progresso até a meta', () => {
    expect(goalProgress(92, 89, 80)).toBeCloseTo(0.25);
    expect(goalProgress(92, 95, 80)).toBe(0);
    expect(goalProgress(60, 63, 66)).toBeCloseTo(0.5);
  });
});

describe('orçamento semanal e escapulidas', () => {
  it('excesso pelo meio da faixa', () => {
    expect(slipExcess({ low: 900, high: 1300 }, 700)).toBe(400);
  });
  it('rebalancear: no máximo 200 por dia, piso e saldo', () => {
    const days = [1, 2, 3].map((i) => ({ date: `d${i}`, targetKcal: 2000, reduction: 0 }));
    const r = rebalance(450, days, 1500);
    expect(r.reductions.reduce((a, b) => a + b.kcal, 0)).toBe(450);
    expect(Math.max(...r.reductions.map((x) => x.kcal))).toBeLessThanOrEqual(200);
    const big = rebalance(1000, days, 1500);
    expect(big.leftover).toBe(400);
    const floor = rebalance(500, [{ date: 'x', targetKcal: 1600, reduction: 0 }], 1500);
    expect(floor.reductions[0].kcal).toBe(100);
    expect(floor.leftover).toBe(400);
    const prior = rebalance(300, [{ date: 'x', targetKcal: 2000, reduction: 150 }], 1500);
    expect(prior.reductions[0].kcal).toBe(50);
  });
  it('compensar: minutos por MET', () => {
    // 80 kg, caminhada 4,3 MET: 4,3 × 3,5 × 80 / 200 = 6,02 kcal/min -> 300 kcal = 50 min
    expect(minutesToBurn(300, 4.3, 80)).toBe(50);
    expect(minutesToBurn(300, 9.8, 80)).toBe(22);
  });
  it('curiosidade em gramas', () => {
    expect(excessToGrams(770)).toBe(100);
  });
  it('saldo da fase com compensação parcial', () => {
    const logs = [
      { date: 'a', slot: 'lunch' as const, status: 'followed' as const, plannedKcal: 700 },
      { date: 'a', slot: 'dinner' as const, status: 'slipped' as const, plannedKcal: 600, kcal: 1000, action: 'compensate' as const },
    ];
    const w = weekBalance({ dailyKcal: 1300, logs, days: 1, bonusMinutesTarget: 60, bonusMinutesDone: 30 });
    expect(w.compensatedKcal).toBe(400);
    expect(w.burnedKcal).toBe(200);
    expect(w.spent).toBe(1500);
    expect(w.balance).toBe(-200);
  });
});

describe('jogo', () => {
  const act = { aerobicMinutes: 150, strengthSessions: 2, avgSteps: 8000, daysAboveSteps: 5, sleepNightsOk: 5, activeEnergy: 2000 };
  it('estrelas', () => {
    const args = { budgetRatio: 1.04, activity: act, goals: DEFAULT_GOALS, aerobicGoal: 150, bonusMinutes: 0 };
    expect(phaseStars(args)).toBe(3);
    expect(phaseStars({ ...args, budgetRatio: 1.06 })).toBe(0);
    expect(phaseStars({ ...args, bonusMinutes: 30 })).toBe(1);
    expect(phaseStars({ ...args, activity: { ...act, sleepNightsOk: 4 } })).toBe(2);
  });
  it('moedas', () => {
    expect(mealCoins('followed')).toBe(10);
    expect(mealCoins('swapped')).toBe(7);
    expect(mealCoins('slipped')).toBe(3);
    expect(mealCoins('slipped', true)).toBe(5);
    expect(workoutCoins(44)).toBe(10);
  });
  it('sequência não quebra com hoje incompleto', () => {
    const days = [
      { date: '2026-11-24', complete: false },
      { date: '2026-11-25', complete: true },
      { date: '2026-11-26', complete: true },
      { date: '2026-11-27', complete: true },
      { date: '2026-11-28', complete: false },
    ];
    expect(streak(days, '2026-11-28')).toBe(3);
  });
  it('estágio do avatar', () => {
    expect(avatarStage({ startStage: 2, goal: 'lose', progress: 0.5, lastStars: [] })).toBe(4);
    expect(avatarStage({ startStage: 2, goal: 'lose', progress: 1, lastStars: [] })).toBe(5);
    expect(avatarStage({ startStage: 3, goal: 'maintain', progress: null, lastStars: [3, 2, 1, 2] })).toBe(5);
  });
});

describe('exercício', () => {
  it('rampa', () => {
    expect(aerobicGoalForWeek(DEFAULT_GOALS, 0)).toBe(90);
    expect(aerobicGoalForWeek(DEFAULT_GOALS, 2)).toBe(150);
    expect(aerobicGoalForWeek(DEFAULT_GOALS, null)).toBe(150);
  });
  it('resumo da semana', () => {
    const s = summarizeWeek([
      { date: 'a', kind: 'exercise_minutes', value: 30, source: 'watch' },
      { date: 'a', kind: 'exercise_minutes', value: 40, source: 'watch' },
      { date: 'b', kind: 'workout', value: 20, source: 'manual', workoutKind: 'aerobic', intensity: 'vigorous' },
      { date: 'b', kind: 'workout', value: 45, source: 'watch', workoutKind: 'strength' },
      { date: 'a', kind: 'sleep_hours', value: 7.2, source: 'watch' },
      { date: 'a', kind: 'steps', value: 8000, source: 'watch' },
    ]);
    expect(s.aerobicMinutes).toBe(80);
    expect(s.strengthSessions).toBe(1);
    expect(s.sleepNightsOk).toBe(1);
    expect(s.daysAboveSteps).toBe(1);
  });
  it('reconhece treino de força', () => {
    expect(isStrengthWorkout('Traditional Strength Training')).toBe(true);
    expect(isStrengthWorkout('Outdoor Run')).toBe(false);
  });
});

describe('biblioteca e cardápio', () => {
  it('tem 41 pratos, 15 cafés e 15 lanches, com ids únicos', () => {
    expect(DISHES.filter((d) => d.slot === 'main')).toHaveLength(41);
    expect(DISHES.filter((d) => d.slot === 'breakfast')).toHaveLength(15);
    expect(DISHES.filter((d) => d.slot === 'snack')).toHaveLength(15);
    expect(new Set(DISHES.map((d) => d.id)).size).toBe(DISHES.length);
  });
  it('trocas apontam para pratos existentes do mesmo tipo', () => {
    for (const d of DISHES) for (const s of d.swaps) {
      expect(DISH_BY_ID.get(s), `${d.id} -> ${s}`).toBeDefined();
      expect(DISH_BY_ID.get(s)!.slot).toBe(d.slot);
    }
  });
  it('macros coerentes com as kcal (±20%)', () => {
    for (const d of DISHES) {
      const { kcal, protein, carbs, fat } = d.per100g;
      const est = protein * 4 + carbs * 4 + fat * 9;
      expect(Math.abs(est - kcal) / kcal, d.id).toBeLessThan(0.2);
    }
  });
  it('semana: feijão em 5+ dias, refeição livre no sábado e marmitas', () => {
    const start = weekStart('2026-11-25');
    expect(start).toBe('2026-11-23');
    const plan = planWeek(start, DISHES, { restrictions: [], dislikes: [], recentDishIds: [] }, 'casa');
    expect(plan).toHaveLength(28);
    expect(legumeDays(plan, DISHES)).toBeGreaterThanOrEqual(5);
    const sat = plan.find((m) => m.date === addDays(start, 5) && m.slot === 'dinner')!;
    expect(sat.free).toBe(true);
    const tueLunch = plan.find((m) => m.date === addDays(start, 1) && m.slot === 'lunch')!;
    const monDinner = plan.find((m) => m.date === start && m.slot === 'dinner')!;
    expect(tueLunch.dishId).toBe(monDinner.dishId);
    const sunLunch = plan.find((m) => m.date === addDays(start, 6) && m.slot === 'lunch')!;
    const satLunch = plan.find((m) => m.date === addDays(start, 5) && m.slot === 'lunch')!;
    expect(sunLunch.dishId).toBe(satLunch.dishId);
  });
  it('cardápio é determinístico e respeita restrições', () => {
    const prefs = { restrictions: ['vegetarian' as const], dislikes: [], recentDishIds: [] };
    const a = planWeek('2026-11-23', DISHES, prefs, 'x');
    const b = planWeek('2026-11-23', DISHES, prefs, 'x');
    expect(a).toEqual(b);
    for (const m of a) if (m.dishId) expect(dishFits(DISH_BY_ID.get(m.dishId)!, ['vegetarian'])).toBe(true);
  });
  it('evita repetir pratos recentes', () => {
    const w1 = planWeek('2026-11-23', DISHES, { restrictions: [], dislikes: [], recentDishIds: [] });
    const recent = w1.filter((m) => m.slot === 'dinner' && m.dishId).map((m) => m.dishId!);
    const w2 = planWeek('2026-11-30', DISHES, { restrictions: [], dislikes: [], recentDishIds: recent });
    const dinners2 = w2.filter((m) => m.slot === 'dinner' && m.dishId).map((m) => m.dishId!);
    expect(dinners2.filter((d) => recent.includes(d))).toHaveLength(0);
  });
  it('troca pessoal para alergia', () => {
    const d = DISH_BY_ID.get('arroz-feijao-ovo')!;
    const s = personalSwap(d, DISHES, ['egg']);
    expect(s).not.toBeNull();
    expect(s!.contains).not.toContain('egg');
    expect(swapOptions(d, DISHES, ['egg']).every((x) => !x.contains.includes('egg'))).toBe(true);
  });
});

describe('porções e compras', () => {
  it('porção pela meta da refeição', () => {
    const d = DISH_BY_ID.get('arroz-feijao-frango')!;
    const p = portionFor(d, 640);
    expect(p.grams).toBe(500);
    expect(p.macros.protein).toBeGreaterThanOrEqual(25);
  });
  it('divide entre membros e calcula fator da receita', () => {
    const d = DISH_BY_ID.get('arroz-feijao-frango')!;
    const r = splitDish(d, [{ id: 'a', mealKcal: 700 }, { id: 'b', mealKcal: 500 }]);
    expect(r.portions).toHaveLength(2);
    expect(r.portions[0].grams).toBeGreaterThan(r.portions[1].grams);
    expect(r.recipeFactor).toBeGreaterThan(0.4);
  });
  it('lista de compras soma ingredientes', () => {
    const plan = planWeek('2026-11-23', DISHES, { restrictions: [], dislikes: [], recentDishIds: [] });
    const list = shoppingList(plan, DISHES, [{ id: 'a', mealKcal: mealTargets(2000) }]);
    expect(list.length).toBeGreaterThan(10);
  });
});

describe('campeonatos', () => {
  it('minutos limitados a 150%', () => {
    expect(exerciseScore([{ minutes: 300, goal: 150 }, { minutes: 75, goal: 150 }])).toBe(200);
  });
  it('ranking com empates', () => {
    const r = rankScores([{ id: 'a', points: 10 }, { id: 'b', points: 20 }, { id: 'c', points: 10 }]);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 2]);
  });
});

import { summarizePhase, mealKcalForDay } from '../src/index.ts';
describe('fase', () => {
  it('resume moedas, saldo e estrelas', () => {
    const s = summarizePhase({
      dailyKcal: 2000,
      logs: [
        { date: 'a', slot: 'lunch', status: 'followed', plannedKcal: 700, coins: 10 },
        { date: 'a', slot: 'dinner', status: 'slipped', plannedKcal: 600, kcal: 900, action: 'compensate', coins: 5 },
      ],
      pendingPlannedKcal: 12000,
      health: [{ date: 'a', kind: 'workout', value: 30, source: 'manual', workoutKind: 'aerobic' }],
      goals: DEFAULT_GOALS, aerobicGoal: 150, weightKg: 80, weighedIn: true,
    });
    expect(s.budget).toBe(14000);
    expect(s.coins).toBe(10 + 5 + 10 + 5);
    expect(s.bonusMinutes).toBe(50);
    expect(s.stars).toBe(1);
  });
  it('redução do dia proporcional', () => {
    expect(mealKcalForDay(2000, 200)).toEqual({ breakfast: 450, lunch: 630, snack: 180, dinner: 540 });
  });
});

import { parseQty } from '../src/index.ts';
describe('quantidades', () => {
  it('frações e decimais', () => {
    expect(parseQty('1/2 unidade')).toEqual({ n: 0.5, unit: 'unidade' });
    expect(parseQty('250 g cru')).toEqual({ n: 250, unit: 'g cru' });
    expect(parseQty('a gosto')).toBeNull();
  });
  it('primeira fase parcial', () => {
    const s = summarizePhase({ dailyKcal: 2000, logs: [], pendingPlannedKcal: 4000, health: [], goals: DEFAULT_GOALS, aerobicGoal: 150, weightKg: 80, weighedIn: false, days: 2 });
    expect(s.budget).toBe(4000);
    expect(s.projected).toBe(4000);
  });
});

import { menuOptions, dailyMinutes, remainingPace } from '../src/index.ts';
describe('escolha de cardápio', () => {
  const prefs = { restrictions: [] as never[], dislikes: [], recentDishIds: [] };
  it('favoritos primeiro, bloqueados fora', () => {
    const o = menuOptions('main', DISHES, { ...prefs, favorites: ['moqueca-peixe'], blocked: ['arroz-feijao-frango'] }, { n: 5 });
    expect(o[0].id).toBe('moqueca-peixe');
    expect(o.map((d) => d.id)).not.toContain('arroz-feijao-frango');
  });
  it('planWeek respeita bloqueio e prioriza favorito', () => {
    const plan = planWeek('2026-11-23', DISHES, { ...prefs, favorites: ['dal-lentilha'], blocked: ['feijoada-leve'] }, 'x');
    expect(plan.some((m) => m.dishId === 'dal-lentilha')).toBe(true);
    expect(plan.some((m) => m.dishId === 'feijoada-leve')).toBe(false);
  });
  it('sementes diferentes geram semanas diferentes', () => {
    const a = planWeek('2026-11-23', DISHES, prefs, 'a').map((m) => m.dishId).join();
    const b = planWeek('2026-11-23', DISHES, prefs, 'b').map((m) => m.dishId).join();
    expect(a).not.toBe(b);
  });
});
describe('exercício diário', () => {
  it('minutos por dia e ritmo', () => {
    const d = dailyMinutes([
      { date: 'a', kind: 'exercise_minutes', value: 20, source: 'watch' },
      { date: 'a', kind: 'exercise_minutes', value: 35, source: 'watch' },
      { date: 'b', kind: 'workout', value: 15, source: 'manual', workoutKind: 'aerobic', intensity: 'vigorous' },
    ], ['a', 'b', 'c']);
    expect(d.map((x) => x.minutes)).toEqual([35, 30, 0]);
    expect(remainingPace(65, 150, 4)).toEqual({ left: 85, perDay: 22, pct: 65 / 150 });
  });
});

describe('soma das refeições', () => {
  it('fecha exatamente a meta do dia', () => {
    for (const k of [1930, 1987, 2153, 1200]) {
      const m = mealKcalForDay(k, 0);
      expect(m.breakfast + m.lunch + m.snack + m.dinner).toBe(k);
      const t = mealTargets(k);
      expect(t.breakfast + t.lunch + t.snack + t.dinner).toBe(k);
    }
  });
});
