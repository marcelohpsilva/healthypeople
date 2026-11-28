// Metas de exercício e sono. Padrões da OMS e de estudos recentes, todas ajustáveis no Perfil.

export interface ActivityGoals {
  aerobicMinutes: number; // por semana
  strengthSessions: number; // por semana
  stepsPerDay: number;
  sleepHours: number;
  sleepNights: number; // noites por semana
}

export const DEFAULT_GOALS: ActivityGoals = {
  aerobicMinutes: 150,
  strengthSessions: 2,
  stepsPerDay: 7000,
  sleepHours: 7,
  sleepNights: 5,
};

/** Rampa para quem está começando: 90, 120 e 150 minutos em 3 semanas. */
export const RAMP = [90, 120, 150];

export function aerobicGoalForWeek(goals: ActivityGoals, rampWeek: number | null): number {
  if (rampWeek == null || rampWeek >= RAMP.length) return goals.aerobicMinutes;
  return Math.min(goals.aerobicMinutes, RAMP[Math.max(0, rampWeek)]);
}

export type HealthKind = 'exercise_minutes' | 'steps' | 'active_energy' | 'sleep_hours' | 'workout';
export type WorkoutKind = 'aerobic' | 'strength';
export type Intensity = 'moderate' | 'vigorous';

export interface HealthSample {
  date: string;
  kind: HealthKind;
  value: number;
  source: 'watch' | 'manual';
  /** Para treinos: tipo, duração (value = minutos) e intensidade. */
  workoutKind?: WorkoutKind;
  intensity?: Intensity;
}

/** Tipos de treino do Saúde que contam como força. */
const STRENGTH_PATTERNS = [/strength/i, /força/i, /functional/i, /funcional/i, /core/i, /pilates/i, /cross/i];
export function isStrengthWorkout(name: string): boolean {
  return STRENGTH_PATTERNS.some((r) => r.test(name));
}

export interface WeekActivity {
  aerobicMinutes: number;
  strengthSessions: number;
  avgSteps: number;
  daysAboveSteps: number;
  sleepNightsOk: number;
  activeEnergy: number;
}

/**
 * Resumo da semana. Minutos de exercício do Watch (anel verde) + treinos à mão.
 * Treino vigoroso conta em dobro (75 min vigorosos equivalem a 150 moderados).
 * Treinos do Watch já estão no anel verde, então só os manuais somam minutos.
 */
export function summarizeWeek(samples: HealthSample[], goals: ActivityGoals = DEFAULT_GOALS): WeekActivity {
  const byDay = (kind: HealthKind) => {
    const m = new Map<string, number>();
    for (const s of samples.filter((x) => x.kind === kind)) {
      // Do Watch vale o maior valor do dia (o atalho reenvia o total), manual soma.
      const prev = m.get(s.date) ?? 0;
      m.set(s.date, s.source === 'watch' ? Math.max(prev, s.value) : prev + s.value);
    }
    return m;
  };
  const watchMinutes = [...byDay('exercise_minutes').values()].reduce((a, b) => a + b, 0);
  const workouts = samples.filter((s) => s.kind === 'workout');
  const manualMinutes = workouts
    .filter((w) => w.source === 'manual' && w.workoutKind !== 'strength')
    .reduce((a, w) => a + w.value * (w.intensity === 'vigorous' ? 2 : 1), 0);
  const manualStrengthMinutes = workouts
    .filter((w) => w.source === 'manual' && w.workoutKind === 'strength')
    .reduce((a, w) => a + w.value, 0);
  const steps = [...byDay('steps').values()];
  const sleep = [...byDay('sleep_hours').values()];
  return {
    aerobicMinutes: Math.round(watchMinutes + manualMinutes + manualStrengthMinutes),
    strengthSessions: workouts.filter((w) => w.workoutKind === 'strength').length,
    avgSteps: steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : 0,
    daysAboveSteps: steps.filter((v) => v >= goals.stepsPerDay).length,
    sleepNightsOk: sleep.filter((h) => h >= goals.sleepHours).length,
    activeEnergy: Math.round([...byDay('active_energy').values()].reduce((a, b) => a + b, 0)),
  };
}

export function syncIsStale(lastSync: string | null, now = new Date()): boolean {
  if (!lastSync) return true;
  return now.getTime() - new Date(lastSync).getTime() > 2 * 86400000;
}

/** Minutos de exercício por dia (Watch: maior total do dia; à mão: soma, vigoroso em dobro). */
export function dailyMinutes(samples: HealthSample[], days: string[]): { date: string; minutes: number }[] {
  return days.map((date) => {
    const watch = Math.max(0, ...samples.filter((s) => s.date === date && s.kind === 'exercise_minutes' && s.source === 'watch').map((s) => s.value));
    const manual = samples
      .filter((s) => s.date === date && s.kind === 'workout' && s.source === 'manual')
      .reduce((a, w) => a + w.value * (w.workoutKind !== 'strength' && w.intensity === 'vigorous' ? 2 : 1), 0);
    return { date, minutes: Math.round(watch + manual) };
  });
}

/** Quanto falta e o ritmo por dia até domingo (hoje incluso). */
export function remainingPace(done: number, goal: number, daysLeft: number) {
  const left = Math.max(0, goal - done);
  return { left, perDay: daysLeft > 0 ? Math.ceil(left / daysLeft) : left, pct: goal > 0 ? done / goal : 0 };
}
