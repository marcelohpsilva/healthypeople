import { weekBalance, compensationOptions, type MealLogLite } from './budget.ts';
import { summarizeWeek, type ActivityGoals, type HealthSample, type WeekActivity } from './exercise.ts';
import { COINS, phaseStars, workoutCoins } from './game.ts';
import { MEAL_SPLIT } from './energy.ts';
import type { MealSlot, MealStatus, SlipAction } from './types.ts';

export interface PhaseLog extends MealLogLite {
  status: MealStatus;
  coins: number;
  action?: SlipAction | null;
}

export interface PhaseSummary {
  budget: number;
  spent: number;
  balance: number;
  /** kcal previstas até o fim da fase (registradas + planejadas não registradas). */
  projected: number;
  projectedRatio: number;
  mealCoins: number;
  workoutCoins: number;
  coins: number;
  bonusMinutes: number;
  aerobicGoal: number;
  activity: WeekActivity;
  /** Estrelas contando refeições não registradas como planejadas. */
  stars: 0 | 1 | 2 | 3;
  starsProjected: 0 | 1 | 2 | 3;
}

/**
 * Minutos bônus da fase: para cada escapulida compensada, os minutos de caminhada rápida
 * que queimam o excesso (a referência mais leve).
 */
export function bonusMinutes(logs: PhaseLog[], weightKg: number): number {
  return logs
    .filter((l) => l.status === 'slipped' && l.action === 'compensate')
    .reduce((a, l) => a + compensationOptions(Math.max(0, (l.kcal ?? l.plannedKcal) - l.plannedKcal), weightKg)[0].minutes, 0);
}

export function summarizePhase(args: {
  dailyKcal: number;
  logs: PhaseLog[];
  /** kcal planejadas para refeições ainda não registradas da fase. */
  pendingPlannedKcal: number;
  health: HealthSample[];
  goals: ActivityGoals;
  aerobicGoal: number;
  weightKg: number;
  weighedIn: boolean;
  /** Dias da fase (a primeira pode ser parcial, se a pessoa entrou no meio da semana). */
  days?: number;
}): PhaseSummary {
  const bonus = bonusMinutes(args.logs, args.weightKg);
  const activity = summarizeWeek(args.health, args.goals);
  const bonusDone = Math.max(0, activity.aerobicMinutes - args.aerobicGoal);
  const bal = weekBalance({ dailyKcal: args.dailyKcal, logs: args.logs, bonusMinutesTarget: bonus, bonusMinutesDone: bonusDone, days: args.days });
  const mealCoins = args.logs.reduce((a, l) => a + l.coins, 0);
  const wCoins = args.health.filter((h) => h.kind === 'workout').reduce((a, h) => a + workoutCoins(h.value), 0);
  const projected = bal.spent + args.pendingPlannedKcal;
  const starArgs = { activity, goals: args.goals, aerobicGoal: args.aerobicGoal, bonusMinutes: bonus };
  return {
    budget: bal.budget,
    spent: bal.spent,
    balance: bal.balance,
    projected,
    projectedRatio: bal.budget ? projected / bal.budget : 0,
    mealCoins,
    workoutCoins: wCoins,
    coins: mealCoins + wCoins + (args.weighedIn ? COINS.weighIn : 0),
    bonusMinutes: bonus,
    aerobicGoal: args.aerobicGoal,
    activity,
    // Refeição não registrada conta como planejada (hipótese neutra): não registrar não dá estrela de graça.
    stars: phaseStars({ budgetRatio: bal.budget ? projected / bal.budget : 0, ...starArgs }),
    starsProjected: phaseStars({ budgetRatio: bal.budget ? projected / bal.budget : 0, ...starArgs }),
  };
}

/** Distribui a redução de um dia entre as 4 refeições, na mesma proporção da divisão diária. */
export function mealKcalForDay(dailyKcal: number, reduction: number): Record<MealSlot, number> {
  const day = Math.round(dailyKcal - reduction);
  const breakfast = Math.round(day * MEAL_SPLIT.breakfast);
  const lunch = Math.round(day * MEAL_SPLIT.lunch);
  const snack = Math.round(day * MEAL_SPLIT.snack);
  // o jantar fecha a conta, para as 4 refeições somarem exatamente a meta do dia
  return { breakfast, lunch, snack, dinner: day - breakfast - lunch - snack };
}
