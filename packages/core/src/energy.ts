import type { ActivityLevel, Goal, Pace, Profile, Sex, Targets, MealSlot } from './types.ts';

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
};

export const PACE_DEFICIT: Record<Pace, number> = { light: 275, moderate: 550, firm: 825 };
export const GAIN_SURPLUS = 250;
export const KCAL_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
export const KCAL_PER_KG_FAT = 7700;
export const MEAL_SPLIT: Record<MealSlot, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };
export const FIBER_PER_1000 = 14;

export function ageOn(birthDate: string, on: Date = new Date()): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  let age = on.getFullYear() - y;
  const before = on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d);
  if (before) age -= 1;
  return age;
}

/** Gasto basal pela fórmula de Mifflin-St Jeor. */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiLabel(value: number): string {
  if (value < 18.5) return 'abaixo do peso';
  if (value < 25) return 'faixa adequada';
  if (value < 30) return 'sobrepeso';
  return 'obesidade';
}

export const BMI_NOTE =
  'O IMC é só uma referência: ele não separa músculo de gordura e não define o seu avatar nem as suas metas.';

/** Ritmos de perda permitidos para o perfil. "Firme" só com IMC acima de 27. */
export function allowedPaces(p: Pick<Profile, 'weightKg' | 'heightCm'>): Pace[] {
  return bmi(p.weightKg, p.heightCm) > 27 ? ['light', 'moderate', 'firm'] : ['light', 'moderate'];
}

export function isDeficitBlocked(p: Pick<Profile, 'birthDate' | 'safetyFlags'>, on = new Date()): boolean {
  return ageOn(p.birthDate, on) < 18 || !!p.safetyFlags?.pregnant || !!p.safetyFlags?.eatingDisorder;
}

const round = (n: number, step = 1) => Math.round(n / step) * step;

/**
 * Metas diárias. Todo o cálculo roda no aparelho, sem IA.
 * O fator de atividade não conta treinos do Watch (para não contar exercício duas vezes).
 */
export function computeTargets(p: Profile, on: Date = new Date()): Targets {
  const age = ageOn(p.birthDate, on);
  const base = bmr(p.sex, p.weightKg, p.heightCm, age);
  const tdee = base * ACTIVITY_FACTOR[p.activity];
  const notes: string[] = [];
  const blocked = isDeficitBlocked(p, on);
  let goal: Goal = p.goal;

  if (blocked && (goal === 'lose' || goal === 'gain')) {
    notes.push(
      'Para menores de 18 anos, gestantes ou quem tem histórico de transtorno alimentar, o app não aplica déficit nem superávit. Procure um profissional de saúde.',
    );
    goal = 'maintain';
  }

  let kcal = tdee;
  if (goal === 'lose') {
    let pace: Pace = p.pace ?? 'moderate';
    if (!allowedPaces(p).includes(pace)) {
      pace = 'moderate';
      notes.push('O ritmo firme só é usado com IMC acima de 27. Usando o ritmo moderado.');
    }
    let deficit = PACE_DEFICIT[pace];
    // Perda máxima de 1% do peso por semana.
    const maxDeficit = (p.weightKg * 0.01 * KCAL_PER_KG_FAT) / 7;
    if (deficit > maxDeficit) {
      deficit = maxDeficit;
      notes.push('Déficit limitado a 1% do peso por semana.');
    }
    kcal = tdee - deficit;
    const floor = KCAL_FLOOR[p.sex];
    if (kcal < floor) {
      kcal = floor;
      notes.push(`Meta ajustada ao piso de segurança de ${floor} kcal.`);
    }
  } else if (goal === 'gain') {
    let surplus = GAIN_SURPLUS;
    // Ganho máximo de 0,25% do peso por semana.
    const maxSurplus = (p.weightKg * 0.0025 * KCAL_PER_KG_FAT) / 7;
    if (surplus > maxSurplus) {
      surplus = maxSurplus;
      notes.push('Superávit limitado a 0,25% do peso por semana.');
    }
    kcal = tdee + surplus;
  }

  kcal = round(kcal, 10);
  const proteinBase = goal === 'lose' ? (p.targetWeightKg ?? p.weightKg) : p.weightKg;
  const proteinPerKg = goal === 'lose' || goal === 'gain' ? 1.6 : 1.2;

  return {
    kcalPerDay: kcal,
    proteinG: round(proteinBase * proteinPerKg),
    fiberG: round((kcal / 1000) * FIBER_PER_1000),
    bmr: round(base),
    tdee: round(tdee),
    deficitBlocked: blocked,
    notes,
  };
}

export function mealTargets(kcalPerDay: number): Record<MealSlot, number> {
  const breakfast = round(kcalPerDay * MEAL_SPLIT.breakfast);
  const lunch = round(kcalPerDay * MEAL_SPLIT.lunch);
  const snack = round(kcalPerDay * MEAL_SPLIT.snack);
  return { breakfast, lunch, snack, dinner: round(kcalPerDay) - breakfast - lunch - snack };
}

/** Progresso até a meta de peso, de 0 a 1. Sem meta ou objetivo de manter, retorna null. */
export function goalProgress(startKg: number, currentKg: number, targetKg?: number | null): number | null {
  if (targetKg == null || targetKg === startKg) return null;
  const p = (startKg - currentKg) / (startKg - targetKg);
  return Math.max(0, Math.min(1, p));
}
