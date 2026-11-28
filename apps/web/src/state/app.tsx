import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  addDays, aerobicGoalForWeek, avatarStage, computeTargets, daysBetween, DISH_BY_ID, DISHES, goalProgress,
  mealCoins, mealKcalForDay, personalSwap, planWeek, portionFor, rebalance, streak, summarizePhase, toISODate,
  weekDays, weekStart, KCAL_FLOOR, type Dish, type MealSlot, type PhaseSummary, type Profile, type Restriction,
  type Targets, type HealthSample, type SlipAction, type Portion,
} from '@hp/core';
import { store, type Household, type HealthRow, type MealLogRow, type MealPlanRow, type Person, type ProfileRow, type WeekRow, type AdjustmentRow, type WeighIn } from '../data';

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: 'Café da manhã', lunch: 'Almoço', snack: 'Lanche', dinner: 'Jantar' };

export interface MealView {
  date: string;
  slot: MealSlot;
  dish: Dish | null;
  isFree: boolean;
  leftover: boolean;
  /** Troca pessoal por alergia. */
  allergySwap: boolean;
  kcal: number;
  portion: Portion | null;
  log: MealLogRow | null;
}

export interface WeekData {
  start: string;
  /** Primeiro dia que conta na fase (a primeira fase começa no dia do cadastro). */
  phaseStart: string;
  /** Número da fase da pessoa (1 = semana do cadastro). */
  phaseNo: number;
  days: string[];
  plan: MealPlanRow[];
  logs: MealLogRow[];
  adjustments: AdjustmentRow[];
  health: HealthRow[];
  summary: PhaseSummary;
  row: WeekRow | null;
}

interface AppState {
  loading: boolean;
  error: string | null;
  userId: string | null;
  profile: ProfileRow | null;
  targets: Targets | null;
  household: Household | null;
  people: Person[];
  weighIns: WeighIn[];
  today: string;
  week: WeekData | null;
  streakDays: number;
  coinBalance: number;
  phaseEnd: { start: string; summary: PhaseSummary; streak: number } | null;
  reload: () => Promise<void>;
  meals: (date: string) => MealView[];
  markMeal: (date: string, slot: MealSlot, status: 'followed' | 'swapped', swapDishId?: string) => Promise<number>;
  logSlip: (args: {
    date: string; slot: MealSlot; low: number; high: number; kcal: number;
    macros: MealLogRow['macros']; description: string; action: SlipAction;
  }) => Promise<{ coins: number; leftover: number; perDay: number }>;
  undoMeal: (date: string, slot: MealSlot) => Promise<void>;
  addWorkout: (w: { date: string; minutes: number; kind: 'aerobic' | 'strength'; intensity: 'moderate' | 'vigorous'; name: string }) => Promise<number>;
  weighIn: (kg: number) => Promise<void>;
  saveProfile: (p: Partial<ProfileRow>) => Promise<void>;
  swapPlannedDish: (date: string, slot: MealSlot, dishId: string) => Promise<void>;
  /** Gera outra sugestão para os dias que ainda não passaram (mantém o que já foi comido). */
  regenerateWeek: () => Promise<void>;
  toggleFavorite: (dishId: string) => Promise<void>;
  blockDish: (dishId: string) => Promise<void>;
  dismissPhaseEnd: () => Promise<void>;
  setPhaseEnd: (v: AppState['phaseEnd']) => void;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fora do provider');
  return c;
};

export function toProfile(p: ProfileRow, weightKg: number): Profile {
  return {
    id: p.id, displayName: p.displayName, sex: p.sex ?? 'female', birthDate: p.birthDate ?? '1990-01-01',
    heightCm: p.heightCm ?? 165, weightKg, targetWeightKg: p.targetWeightKg, activity: p.activity ?? 'light',
    goal: p.goal ?? 'eat_better', pace: p.pace, restrictions: p.restrictions, allergies: p.allergies, dislikes: p.dislikes,
    theme: p.theme, bodyType: p.bodyType, startStage: p.startStage, avatarUrl: p.avatarUrl, avatarEnabled: p.avatarEnabled,
    safetyFlags: p.safetyFlags,
  };
}

/** Favoritos e bloqueados somados de todos da casa. */
export function houseChoices(people: Person[]) {
  return {
    favorites: [...new Set(people.flatMap((p) => p.favoriteDishes ?? []))],
    blocked: [...new Set(people.flatMap((p) => p.blockedDishes ?? []))],
  };
}

const toRow = (m: { date: string; slot: MealSlot; dishId: string | null; leftoverOf?: string; free?: boolean }): MealPlanRow => ({
  date: m.date, slot: m.slot, dishId: m.dishId, leftoverOf: m.leftoverOf ?? null, isFree: !!m.free,
});

const toSamples = (h: HealthRow[]): HealthSample[] =>
  h.map((x) => ({ date: x.date, kind: x.kind, value: x.value, source: x.source, workoutKind: x.workoutKind ?? undefined, intensity: x.intensity ?? undefined }));

export function currentWeight(p: ProfileRow | null, w: WeighIn[]): number {
  return w.at(-1)?.weightKg ?? p?.startWeightKg ?? 70;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<AppState, 'reload' | 'meals' | 'markMeal' | 'logSlip' | 'undoMeal' | 'addWorkout' | 'weighIn' | 'saveProfile' | 'swapPlannedDish' | 'dismissPhaseEnd' | 'setPhaseEnd' | 'regenerateWeek' | 'toggleFavorite' | 'blockDish'>>({
    loading: true, error: null, userId: null, profile: null, targets: null, household: null, people: [], weighIns: [],
    today: toISODate(new Date()), week: null, streakDays: 0, coinBalance: 0, phaseEnd: null,
  });
  const ref = useRef(state);
  ref.current = state;

  const buildWeek = useCallback(
    async (start: string, profile: ProfileRow, targets: Targets, household: Household | null, people: Person[], weighIns: WeighIn[], generate: boolean): Promise<WeekData> => {
      const days = weekDays(start);
      const end = days[6];
      let plan = household ? await store.getPlan(start) : [];
      if (generate && household && plan.length === 0) {
        const restrictions = [...new Set(people.flatMap((p) => p.restrictions ?? []))] as Restriction[];
        const dislikes = [...new Set(people.flatMap((p) => p.dislikes ?? []))];
        const recent = await store.recentDishIds(start);
        plan = planWeek(start, DISHES, { ...houseChoices(people), restrictions, dislikes, recentDishIds: recent, freeMeal: household.freeMeal }, household.id).map(toRow);
        await store.savePlan(start, plan);
      }
      const [logs, adjustments, health, row] = await Promise.all([
        store.listLogs(start, end), store.listAdjustments(start, end), store.listHealth(start, end), store.getWeek(start),
      ]);
      const weight = currentWeight(profile, weighIns);
      const rampWeek = profile.rampStart ? Math.floor(daysBetween(profile.rampStart, start) / 7) : null;
      const aerobicGoal = aerobicGoalForWeek(profile.activityGoals, rampWeek);
      const first = weighIns[0]?.date ?? start;
      const phaseStart = first > start ? first : start;
      const phaseNo = Math.max(1, Math.floor(daysBetween(weekStart(first), start) / 7) + 1);
      const active = days.filter((d) => d >= phaseStart);
      const logged = new Set(logs.map((l) => `${l.date}|${l.slot}`));
      let pending = 0;
      for (const d of active) {
        const red = adjustments.filter((a) => a.date === d).reduce((a, b) => a + b.kcal, 0);
        const mk = mealKcalForDay(targets.kcalPerDay, red);
        for (const s of SLOTS) if (!logged.has(`${d}|${s}`)) pending += mk[s];
      }
      const summary = summarizePhase({
        dailyKcal: targets.kcalPerDay, logs: logs.map((l) => ({ ...l, action: l.action })), pendingPlannedKcal: pending,
        health: toSamples(health), goals: profile.activityGoals, aerobicGoal, weightKg: weight,
        weighedIn: weighIns.some((w) => w.date >= start && w.date <= end),
        days: active.length,
      });
      return { start, phaseStart, phaseNo, days, plan, logs, adjustments, health, summary, row };
    },
    [],
  );

  const computeStreak = useCallback(async (today: string) => {
    const from = addDays(today, -60);
    const logs = await store.listLogs(from, today);
    const byDay = new Map<string, number>();
    for (const l of logs) byDay.set(l.date, (byDay.get(l.date) ?? 0) + 1);
    const days = Array.from({ length: 61 }, (_, i) => addDays(from, i)).map((d) => ({ date: d, complete: (byDay.get(d) ?? 0) >= 4 }));
    return streak(days, today);
  }, []);

  const persistWeek = useCallback(async (w: WeekData, streakDays: number, closed = false) => {
    const s = w.summary;
    const row: WeekRow = {
      weekStart: w.start, budget: s.budget, spent: s.spent, coins: s.coins, mealCoins: s.mealCoins, stars: s.stars,
      streak: Math.max(streakDays, w.row?.streak ?? 0), bonusMinutes: s.bonusMinutes, aerobicMinutes: s.activity.aerobicMinutes,
      aerobicGoal: s.aerobicGoal, strengthSessions: s.activity.strengthSessions, sleepNights: s.activity.sleepNightsOk,
      stepsDays: s.activity.daysAboveSteps, activeEnergy: s.activity.activeEnergy, closed: closed || !!w.row?.closed,
    };
    await store.saveWeek(row);
    return row;
  }, []);

  const reload = useCallback(async () => {
    try {
      const userId = await store.currentUserId();
      if (!userId) {
        setState((s) => ({ ...s, loading: false, userId: null, profile: null }));
        return;
      }
      const profile = await store.getProfile();
      if (!profile.onboarded) {
        setState((s) => ({ ...s, loading: false, userId, profile }));
        return;
      }
      const today = toISODate(new Date());
      const [weighIns, household] = await Promise.all([store.listWeighIns(), store.getHousehold()]);
      const weight = currentWeight(profile, weighIns);
      const targets = computeTargets(toProfile(profile, weight));
      const saved = await store.latestTarget();
      if (!saved || saved.kcalPerDay !== targets.kcalPerDay || saved.proteinG !== targets.proteinG)
        await store.saveTarget({ since: today, kcalPerDay: targets.kcalPerDay, proteinG: targets.proteinG, fiberG: targets.fiberG });
      const people = await store.householdPeople();
      const start = weekStart(today);
      const week = await buildWeek(start, profile, targets, household, people, weighIns, true);
      const streakDays = await computeStreak(today);
      week.row = await persistWeek(week, streakDays);

      // Fim de fase: domingo depois das 20h, ou uma fase anterior ainda aberta.
      let phaseEnd: AppState['phaseEnd'] = null;
      const prevStart = addDays(start, -7);
      const prev = await store.getWeek(prevStart);
      if (prev && !prev.closed) {
        const pw = await buildWeek(prevStart, profile, targets, household, people, weighIns, false);
        phaseEnd = { start: prevStart, summary: pw.summary, streak: prev.streak };
      } else if (new Date().getDay() === 0 && new Date().getHours() >= 20 && !week.row?.closed) {
        phaseEnd = { start, summary: week.summary, streak: streakDays };
      }
      const coinBalance = await store.coinBalance();
      setState({ loading: false, error: null, userId, profile, targets, household, people, weighIns, today, week, streakDays, coinBalance, phaseEnd });
      store.refreshContests().catch(() => undefined);
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message }));
    }
  }, [buildWeek, computeStreak, persistWeek]);

  useEffect(() => {
    reload();
    const off = store.onAuthChange(() => reload());
    const onVis = () => {
      if (document.visibilityState === 'visible' && ref.current.today !== toISODate(new Date())) reload();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      off();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reload]);

  /** Recalcula a semana atual depois de uma ação, sem recarregar tudo. */
  const refreshWeek = useCallback(async () => {
    const s = ref.current;
    if (!s.profile || !s.targets || !s.week) return;
    const week = await buildWeek(s.week.start, s.profile, s.targets, s.household, s.people, s.weighIns, false);
    const streakDays = await computeStreak(s.today);
    week.row = await persistWeek(week, streakDays);
    const coinBalance = await store.coinBalance();
    setState((x) => ({ ...x, week, streakDays, coinBalance }));
    store.refreshContests().catch(() => undefined);
  }, [buildWeek, computeStreak, persistWeek]);

  const meals = useCallback((date: string): MealView[] => {
    const s = ref.current;
    if (!s.week || !s.targets || !s.profile) return [];
    const red = s.week.adjustments.filter((a) => a.date === date).reduce((a, b) => a + b.kcal, 0);
    const mk = mealKcalForDay(s.targets.kcalPerDay, red);
    return SLOTS.map((slot) => {
      const p = s.week!.plan.find((m) => m.date === date && m.slot === slot);
      let dish = p?.dishId ? DISH_BY_ID.get(p.dishId) ?? null : null;
      let allergySwap = false;
      if (dish && s.profile!.allergies.length) {
        const swap = personalSwap(dish, DISHES, s.profile!.allergies, s.profile!.restrictions);
        if (swap) {
          dish = swap;
          allergySwap = true;
        }
      }
      const log = s.week!.logs.find((l) => l.date === date && l.slot === slot) ?? null;
      return {
        date, slot, dish, isFree: !!p?.isFree, leftover: !!p?.leftoverOf, allergySwap, kcal: mk[slot],
        portion: dish ? portionFor(dish, mk[slot]) : null, log,
      };
    });
  }, []);

  const markMeal: AppState['markMeal'] = async (date, slot, status, swapDishId) => {
    const m = meals(date).find((x) => x.slot === slot)!;
    const coins = mealCoins(status);
    await store.upsertLog({
      date, slot, status, dishId: m.dish?.id ?? null, swapDishId: swapDishId ?? null, plannedKcal: m.kcal, kcal: null,
      kcalLow: null, kcalHigh: null, macros: null, description: m.isFree ? 'Refeição livre' : null, action: null, coins,
    });
    await refreshWeek();
    return coins;
  };

  const logSlip: AppState['logSlip'] = async (a) => {
    const s = ref.current;
    const m = meals(a.date).find((x) => x.slot === a.slot)!;
    const coins = mealCoins('slipped', true);
    const log = await store.upsertLog({
      date: a.date, slot: a.slot, status: 'slipped', dishId: m.dish?.id ?? null, swapDishId: null, plannedKcal: m.kcal,
      kcal: Math.round(a.kcal), kcalLow: a.low, kcalHigh: a.high, macros: a.macros, description: a.description, action: a.action, coins,
    });
    let leftover = 0;
    let perDay = 0;
    const excess = Math.max(0, Math.round(a.kcal) - m.kcal);
    if (a.action === 'rebalance' && excess > 0 && s.week && s.targets && s.profile) {
      const remaining = s.week.days.filter((d) => d > a.date).map((d) => ({
        date: d, targetKcal: s.targets!.kcalPerDay,
        reduction: s.week!.adjustments.filter((x) => x.date === d).reduce((x, y) => x + y.kcal, 0),
      }));
      const r = rebalance(excess, remaining, KCAL_FLOOR[s.profile.sex ?? 'female']);
      await store.addAdjustments(r.reductions.map((x) => ({ date: x.date, kcal: x.kcal, sourceLog: log.id ?? null })));
      leftover = r.leftover;
      perDay = r.reductions.length ? Math.round(r.reductions.reduce((x, y) => x + y.kcal, 0) / r.reductions.length) : 0;
    }
    await refreshWeek();
    return { coins, leftover, perDay };
  };

  const undoMeal: AppState['undoMeal'] = async (date, slot) => {
    await store.deleteLog(date, slot);
    await refreshWeek();
  };

  const addWorkout: AppState['addWorkout'] = async (w) => {
    await store.addHealth({ date: w.date, kind: 'workout', value: w.minutes, source: 'manual', workoutKind: w.kind, intensity: w.intensity, workoutName: w.name });
    await refreshWeek();
    return Math.floor(w.minutes / 15) * 5;
  };

  const weighIn: AppState['weighIn'] = async (kg) => {
    const s = ref.current;
    if (!s.profile) return;
    await store.addWeighIn({ date: s.today, weightKg: kg });
    const start = s.profile.startWeightKg ?? kg;
    const progress = goalProgress(start, kg, s.profile.targetWeightKg);
    const weeks = await store.listWeeks();
    const stage = avatarStage({
      startStage: s.profile.startStage, goal: s.profile.goal ?? 'eat_better', progress,
      lastStars: weeks.filter((w) => w.closed).map((w) => w.stars),
    });
    await store.saveProfile({ progressPct: progress == null ? null : Math.round(progress * 1000) / 10, stage });
    await reload();
  };

  const saveProfile: AppState['saveProfile'] = async (p) => {
    await store.saveProfile(p);
    await reload();
  };

  const swapPlannedDish: AppState['swapPlannedDish'] = async (date, slot, dishId) => {
    const s = ref.current;
    if (!s.week) return;
    const plan = s.week.plan.map((m) => (m.date === date && m.slot === slot ? { ...m, dishId, isFree: false } : m));
    // Se for um jantar que rende marmita, a marmita acompanha.
    const key = `${date}|${slot}`;
    const final = plan.map((m) => (m.leftoverOf === key ? { ...m, dishId } : m));
    await store.savePlan(s.week.start, final);
    await refreshWeek();
  };

  const regenerateWeek: AppState['regenerateWeek'] = async () => {
    const s = ref.current;
    if (!s.week || !s.household) return;
    const restrictions = [...new Set(s.people.flatMap((p) => p.restrictions ?? []))] as Restriction[];
    const dislikes = [...new Set(s.people.flatMap((p) => p.dislikes ?? []))];
    const recent = await store.recentDishIds(s.week.start);
    const fresh = planWeek(s.week.start, DISHES, {
      ...houseChoices(s.people), restrictions, dislikes, freeMeal: s.household.freeMeal,
      // evita repetir os pratos da sugestão atual
      recentDishIds: [...recent, ...s.week.plan.map((m) => m.dishId).filter((x): x is string => !!x)],
    }, `${s.household.id}-${Date.now()}`).map(toRow);
    const logged = new Set(s.week.logs.map((l) => `${l.date}|${l.slot}`));
    const keep = (m: MealPlanRow) => m.date < s.today || logged.has(`${m.date}|${m.slot}`);
    const old = new Map(s.week.plan.map((m) => [`${m.date}|${m.slot}`, m]));
    const merged = fresh.map((m) => {
      const prev = old.get(`${m.date}|${m.slot}`);
      if (prev && keep(prev)) return prev;
      // marmita de um prato que já foi cozinhado (dia que passou): acompanha o prato antigo
      if (m.leftoverOf) {
        const src = old.get(m.leftoverOf);
        if (src && keep(src)) return { ...m, dishId: src.dishId };
      }
      return m;
    });
    await store.savePlan(s.week.start, merged);
    await refreshWeek();
  };

  const toggleFavorite: AppState['toggleFavorite'] = async (id) => {
    const p = ref.current.profile!;
    const has = p.favoriteDishes.includes(id);
    await store.saveProfile({ favoriteDishes: has ? p.favoriteDishes.filter((x) => x !== id) : [...p.favoriteDishes, id] });
    await reload();
  };

  const blockDish: AppState['blockDish'] = async (id) => {
    const p = ref.current.profile!;
    await store.saveProfile({
      blockedDishes: [...new Set([...p.blockedDishes, id])],
      favoriteDishes: p.favoriteDishes.filter((x) => x !== id),
    });
    await reload();
  };

  const dismissPhaseEnd = async () => {
    const s = ref.current;
    if (s.phaseEnd) {
      const row = await store.getWeek(s.phaseEnd.start);
      const weeks = await store.listWeeks();
      if (row) await store.saveWeek({ ...row, stars: s.phaseEnd.summary.stars, coins: s.phaseEnd.summary.coins, closed: true });
      // Manter/comer melhor: estágio sobe com a média das estrelas.
      if (s.profile && (s.profile.goal === 'maintain' || s.profile.goal === 'eat_better')) {
        const stars = [...weeks.filter((w) => w.closed && w.weekStart !== s.phaseEnd!.start).map((w) => w.stars), s.phaseEnd.summary.stars];
        const stage = avatarStage({ startStage: s.profile.startStage, goal: s.profile.goal, progress: null, lastStars: stars });
        if (stage !== s.profile.stage) await store.saveProfile({ stage });
      }
    }
    setState((x) => ({ ...x, phaseEnd: null }));
    await reload();
  };

  const value = useMemo<AppState>(
    () => ({
      ...state, reload, meals, markMeal, logSlip, undoMeal, addWorkout, weighIn, saveProfile, swapPlannedDish, dismissPhaseEnd,
      regenerateWeek, toggleFavorite, blockDish,
      setPhaseEnd: (v) => setState((x) => ({ ...x, phaseEnd: v })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
