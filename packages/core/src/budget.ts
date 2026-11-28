import { KCAL_PER_KG_FAT } from './energy.ts';
import type { MealSlot, MealStatus, Range, SlipAction } from './types.ts';

export const MAX_REBALANCE_PER_DAY = 200;

/** Atividades usadas para compensar, com o MET de cada uma. */
export const COMPENSATION_ACTIVITIES = [
  { id: 'walk', label: 'Caminhada rápida', met: 4.3 },
  { id: 'bike', label: 'Bicicleta', met: 7 },
  { id: 'run', label: 'Corrida', met: 9.8 },
] as const;

export type CompensationActivity = (typeof COMPENSATION_ACTIVITIES)[number]['id'];

/** kcal por minuto = MET × 3,5 × peso / 200. */
export function minutesToBurn(excessKcal: number, met: number, weightKg: number): number {
  if (excessKcal <= 0) return 0;
  return Math.ceil(excessKcal / ((met * 3.5 * weightKg) / 200));
}

export function compensationOptions(excessKcal: number, weightKg: number) {
  return COMPENSATION_ACTIVITIES.map((a) => ({ ...a, minutes: minutesToBurn(excessKcal, a.met, weightKg) }));
}

/** Curiosidade: gramas de gordura equivalentes ao excesso (aproximação de 7.700 kcal por kg). */
export function excessToGrams(excessKcal: number): number {
  return Math.round(excessKcal / (KCAL_PER_KG_FAT / 1000));
}

export const midpoint = (r: Range) => (r.low + r.high) / 2;

/** Excesso de uma escapulida: estimativa (pelo meio da faixa) menos a refeição planejada. */
export function slipExcess(estimate: Range, plannedKcal: number): number {
  return Math.round(midpoint(estimate) - plannedKcal);
}

export interface DayCapacity {
  date: string;
  /** Meta do dia antes de qualquer rebalanceamento. */
  targetKcal: number;
  /** Redução já aplicada por rebalanceamentos anteriores. */
  reduction: number;
}

export interface RebalanceResult {
  reductions: { date: string; kcal: number }[];
  /** Parte do excesso que não coube: fica como saldo negativo da fase. */
  leftover: number;
}

/**
 * Divide o excesso pelos dias restantes da fase, no máximo 200 kcal por dia
 * (somando rebalanceamentos anteriores) e nunca abaixo do piso.
 * O que não couber fica visível como saldo negativo e não passa para a semana seguinte.
 */
export function rebalance(excessKcal: number, remaining: DayCapacity[], floorKcal: number): RebalanceResult {
  let left = Math.max(0, Math.round(excessKcal));
  const caps = remaining.map((d) =>
    Math.max(0, Math.min(MAX_REBALANCE_PER_DAY - d.reduction, d.targetKcal - d.reduction - floorKcal)),
  );
  const add = remaining.map(() => 0);
  // Distribui de forma igual, redistribuindo o que sobra dos dias que bateram no teto.
  let open = caps.map((c, i) => (c > 0 ? i : -1)).filter((i) => i >= 0);
  while (left > 0 && open.length > 0) {
    const share = Math.max(1, Math.floor(left / open.length));
    const next: number[] = [];
    for (const i of open) {
      if (left <= 0) break;
      const room = caps[i] - add[i];
      const take = Math.min(room, share, left);
      add[i] += take;
      left -= take;
      if (caps[i] - add[i] > 0) next.push(i);
    }
    open = next;
  }
  return {
    reductions: remaining.map((d, i) => ({ date: d.date, kcal: add[i] })).filter((r) => r.kcal > 0),
    leftover: left,
  };
}

export interface MealLogLite {
  date: string;
  slot: MealSlot;
  status: MealStatus;
  plannedKcal: number;
  /** kcal consideradas para a escapulida (ajustadas pela pessoa ou o meio da faixa). */
  kcal?: number | null;
  action?: SlipAction | null;
}

/** kcal que uma refeição registrada consome do orçamento. */
export function loggedKcal(log: MealLogLite): number {
  if (log.status === 'slipped') return Math.round(log.kcal ?? log.plannedKcal);
  return log.plannedKcal; // seguiu ou trocou por equivalente: conta o planejado
}

export interface WeekBalance {
  budget: number;
  /** kcal consumidas, já descontado o que foi queimado como bônus de compensação. */
  spent: number;
  /** Positivo: sobra. Negativo: estourou (inclui o que não coube no rebalanceamento). */
  balance: number;
  /** Excesso das escapulidas marcadas como "compensar". */
  compensatedKcal: number;
  /** Parte do excesso compensado já queimada com os minutos bônus. */
  burnedKcal: number;
  ratio: number;
}

/**
 * Saldo da fase. O orçamento é 7 × meta diária. O rebalanceamento reduz o planejado
 * dos dias seguintes, então ele já aparece no planejado das refeições desses dias.
 * O excesso compensado só sai da conta na proporção dos minutos bônus cumpridos.
 */
export function weekBalance(args: {
  dailyKcal: number;
  logs: MealLogLite[];
  bonusMinutesTarget?: number;
  bonusMinutesDone?: number;
  days?: number;
}): WeekBalance {
  const days = args.days ?? 7;
  const budget = args.dailyKcal * days;
  const eaten = args.logs.reduce((s, l) => s + loggedKcal(l), 0);
  const compensatedKcal = args.logs
    .filter((l) => l.status === 'slipped' && l.action === 'compensate')
    .reduce((s, l) => s + Math.max(0, loggedKcal(l) - l.plannedKcal), 0);
  const target = args.bonusMinutesTarget ?? 0;
  const done = args.bonusMinutesDone ?? 0;
  const share = target > 0 ? Math.min(1, done / target) : 0;
  const burnedKcal = Math.round(compensatedKcal * share);
  const spent = eaten - burnedKcal;
  return {
    budget,
    spent,
    balance: budget - spent,
    compensatedKcal,
    burnedKcal,
    ratio: budget > 0 ? spent / budget : 0,
  };
}
