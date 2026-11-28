import type { MealStatus } from './types.ts';
import type { ActivityGoals, WeekActivity } from './exercise.ts';

/** O jogo premia registrar com honestidade, e não só acertar. */
export const COINS = {
  followed: 10,
  swapped: 7,
  slipped: 3,
  slipHandled: 2, // rebalancear ou compensar
  per15MinWorkout: 5,
  weighIn: 5,
} as const;

export function mealCoins(status: MealStatus, handled = false): number {
  return COINS[status] + (status === 'slipped' && handled ? COINS.slipHandled : 0);
}

export function workoutCoins(minutes: number): number {
  return Math.floor(minutes / 15) * COINS.per15MinWorkout;
}

/**
 * Estrelas da fase (domingo):
 * 1 se o orçamento fechar até 5% acima; 2 se também cumprir a meta de exercício
 * (incluindo o bônus de compensação); 3 se também vierem os treinos de força e as noites de sono.
 */
export function phaseStars(args: {
  budgetRatio: number;
  activity: WeekActivity;
  goals: ActivityGoals;
  aerobicGoal: number;
  bonusMinutes: number;
}): 0 | 1 | 2 | 3 {
  if (args.budgetRatio > 1.05) return 0;
  if (args.activity.aerobicMinutes < args.aerobicGoal + args.bonusMinutes) return 1;
  if (
    args.activity.strengthSessions < args.goals.strengthSessions ||
    args.activity.sleepNightsOk < args.goals.sleepNights
  )
    return 2;
  return 3;
}

/**
 * Sequência: dias seguidos, até hoje, com todas as refeições marcadas (qualquer botão).
 * `complete` diz, para cada dia, se as 4 refeições foram marcadas. Hoje incompleto não quebra.
 */
export function streak(daysAsc: { date: string; complete: boolean }[], today: string): number {
  let n = 0;
  for (let i = daysAsc.length - 1; i >= 0; i--) {
    const d = daysAsc[i];
    if (d.date > today) continue;
    if (d.complete) n++;
    else if (d.date === today) continue;
    else break;
  }
  return n;
}

export const STAGES = 5;

/**
 * Estágio do corpo do avatar (1 = "bem gordinho" ... 5 = "atlético").
 * Perder ou ganhar: sobe a cada 25% do caminho até a meta.
 * Manter ou comer melhor: sobe com a média de estrelas das últimas 4 fases
 * (média 1 = +1 estágio, média 2 = +2, média 3 = +3).
 */
export function avatarStage(args: {
  startStage: number;
  goal: 'lose' | 'maintain' | 'gain' | 'eat_better';
  progress: number | null;
  lastStars: number[];
}): number {
  const start = Math.max(1, Math.min(STAGES, args.startStage));
  let up = 0;
  if ((args.goal === 'lose' || args.goal === 'gain') && args.progress != null) {
    up = Math.floor(args.progress / 0.25 + 1e-9);
  } else {
    const last = args.lastStars.slice(-4);
    const avg = last.length ? last.reduce((a, b) => a + b, 0) / last.length : 0;
    up = Math.floor(avg + 1e-9);
  }
  return Math.min(STAGES, start + up);
}

/** Sugere um estágio inicial pelo IMC. A pessoa sempre decide. */
export function suggestStage(bmiValue: number): number {
  if (bmiValue >= 35) return 1;
  if (bmiValue >= 30) return 2;
  if (bmiValue >= 25) return 3;
  if (bmiValue >= 21) return 4;
  return 4;
}

export interface ShopItem {
  id: string;
  name: string;
  slot: 'hat' | 'band' | 'medal' | 'glasses';
  price: number;
}

/** Acessórios da loja. Puramente visuais, sem vantagem no ranking. */
export const SHOP: ShopItem[] = [
  { id: 'cap-red', name: 'Boné vermelho', slot: 'hat', price: 60 },
  { id: 'cap-blue', name: 'Boné azul', slot: 'hat', price: 60 },
  { id: 'crown', name: 'Coroa de feijão', slot: 'hat', price: 300 },
  { id: 'band-sweat', name: 'Faixa de suor', slot: 'band', price: 40 },
  { id: 'band-champion', name: 'Faixa de campeão', slot: 'band', price: 200 },
  { id: 'medal-bronze', name: 'Medalha de bronze', slot: 'medal', price: 80 },
  { id: 'medal-silver', name: 'Medalha de prata', slot: 'medal', price: 150 },
  { id: 'medal-gold', name: 'Medalha de ouro', slot: 'medal', price: 250 },
  { id: 'glasses-pixel', name: 'Óculos pixelados', slot: 'glasses', price: 120 },
  { id: 'glasses-sport', name: 'Óculos esportivos', slot: 'glasses', price: 90 },
];
