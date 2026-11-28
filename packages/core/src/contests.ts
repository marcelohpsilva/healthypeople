// Catálogo de métricas dos campeonatos. A pontuação oficial é calculada no banco
// (função compute_contest_scores); esta versão em TS serve para prévia e testes.

export type MetricId =
  | 'diet_adherence'
  | 'stars'
  | 'exercise_minutes'
  | 'strength_sessions'
  | 'steps'
  | 'sleep'
  | 'active_energy'
  | 'streak'
  | 'goal_progress';

export interface MetricDef {
  id: MetricId;
  label: string;
  scoresAs: string;
  source: string;
  /** Exige que todos os participantes aceitem mostrar o dado. */
  requiresConsent?: boolean;
}

export const METRICS: MetricDef[] = [
  { id: 'diet_adherence', label: 'Adesão à dieta', scoresAs: 'Moedas de refeição da temporada', source: 'App' },
  { id: 'stars', label: 'Estrelas', scoresAs: 'Soma de estrelas das fases', source: 'App' },
  { id: 'exercise_minutes', label: 'Minutos de exercício', scoresAs: '% da meta semanal (limitado a 150%)', source: 'Watch e lançamentos à mão' },
  { id: 'strength_sessions', label: 'Treinos de força', scoresAs: 'Número de treinos', source: 'Watch e lançamentos à mão' },
  { id: 'steps', label: 'Passos', scoresAs: 'Dias acima de 7.000', source: 'iPhone e Watch' },
  { id: 'sleep', label: 'Sono', scoresAs: 'Noites com 7 h ou mais', source: 'Watch' },
  { id: 'active_energy', label: 'Calorias ativas', scoresAs: '% da meta de movimento', source: 'Watch' },
  { id: 'streak', label: 'Sequência', scoresAs: 'Maior sequência da temporada', source: 'App' },
  { id: 'goal_progress', label: 'Progresso até a meta', scoresAs: '% do caminho, só se todos aceitarem', source: 'App', requiresConsent: true },
];

export const EXERCISE_CAP = 1.5;

/** % da meta semanal de minutos, limitado a 150% por semana para ninguém vencer só por treinar demais. */
export function exerciseScore(weeks: { minutes: number; goal: number }[]): number {
  return Math.round(weeks.reduce((s, w) => s + Math.min(EXERCISE_CAP, w.goal > 0 ? w.minutes / w.goal : 0) * 100, 0));
}

export const SEASON_LENGTHS = [
  { id: 'month', label: 'Mensal', weeks: 4 },
  { id: '2w', label: '2 semanas', weeks: 2 },
  { id: '4w', label: '4 semanas', weeks: 4 },
  { id: '8w', label: '8 semanas', weeks: 8 },
] as const;

/** Código de convite de 6 letras, sem letras ambíguas. */
export function inviteCode(rnd: () => number = Math.random): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length: 6 }, () => A[Math.floor(rnd() * A.length)]).join('');
}

export function rankScores<T extends { points: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.points - a.points);
  let rank = 0;
  let prev = Number.NaN;
  return sorted.map((r, i) => {
    if (r.points !== prev) rank = i + 1;
    prev = r.points;
    return { ...r, rank };
  });
}
