// Linhas como o app usa (camelCase). As duas implementações (Supabase e prévia local) devolvem isso.
import type {
  ActivityGoals, ActivityLevel, BodyType, Goal, MealSlot, MealStatus, Pace, Restriction, SlipAction, ThemeId, Sex,
} from '@hp/core';

export interface ProfileRow {
  id: string;
  displayName: string;
  sex: Sex | null;
  birthDate: string | null;
  heightCm: number | null;
  startWeightKg: number | null;
  targetWeightKg: number | null;
  activity: ActivityLevel | null;
  goal: Goal | null;
  pace: Pace | null;
  restrictions: Restriction[];
  allergies: Restriction[];
  dislikes: string[];
  safetyFlags: { pregnant?: boolean; eatingDisorder?: boolean };
  activityGoals: ActivityGoals & { moveKcal?: number };
  rampStart: string | null;
  theme: ThemeId;
  bodyType: BodyType;
  startStage: number;
  stage: number;
  avatarUrl: string | null;
  avatarEnabled: boolean;
  equipped: Partial<Record<'hat' | 'band' | 'medal' | 'glasses', string>>;
  progressPct: number | null;
  sounds: boolean;
  onboarded: boolean;
  favoriteDishes: string[];
  blockedDishes: string[];
}

export interface Person {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  stage: number;
  bodyType: BodyType;
  theme: ThemeId;
  equipped: ProfileRow['equipped'];
  avatarEnabled: boolean;
  progressPct: number | null;
  kcalPerDay: number | null;
  allergies: Restriction[] | null;
  restrictions: Restriction[] | null;
  dislikes: string[] | null;
  favoriteDishes: string[] | null;
  blockedDishes: string[] | null;
}

export interface WeighIn { date: string; weightKg: number }
export interface TargetRow { since: string; kcalPerDay: number; proteinG: number; fiberG: number }

export interface Household { id: string; name: string; inviteCode: string; freeMeal: { day: number; slot: MealSlot } | null }

export interface MealPlanRow { date: string; slot: MealSlot; dishId: string | null; leftoverOf: string | null; isFree: boolean }

export interface MealLogRow {
  id?: string;
  date: string;
  slot: MealSlot;
  status: MealStatus;
  dishId: string | null;
  swapDishId: string | null;
  plannedKcal: number;
  kcal: number | null;
  kcalLow: number | null;
  kcalHigh: number | null;
  macros: { protein: number; carbs: number; fat: number; fiber?: number } | null;
  description: string | null;
  action: SlipAction | null;
  coins: number;
}

export interface AdjustmentRow { id?: string; date: string; kcal: number; sourceLog?: string | null }

export interface HealthRow {
  date: string;
  kind: 'exercise_minutes' | 'steps' | 'active_energy' | 'sleep_hours' | 'workout';
  value: number;
  source: 'watch' | 'manual';
  extKey?: string;
  workoutKind?: 'aerobic' | 'strength' | null;
  workoutName?: string | null;
  intensity?: 'moderate' | 'vigorous' | null;
}

export interface WeekRow {
  weekStart: string;
  budget: number;
  spent: number;
  coins: number;
  mealCoins: number;
  stars: number;
  streak: number;
  bonusMinutes: number;
  aerobicMinutes: number;
  aerobicGoal: number;
  strengthSessions: number;
  sleepNights: number;
  stepsDays: number;
  activeEnergy: number;
  closed: boolean;
}

export interface League { id: string; name: string; code: string; organizer: string | null }
export interface LeagueMember { leagueId: string; profileId: string; shareProgress: boolean }
export interface Season { id: string; leagueId: string; name: string; startsOn: string; endsOn: string; closed: boolean }
export interface Contest { id: string; seasonId: string; metricId: string; rule: string; createdBy: string | null }
export interface ContestScore { contestId: string; profileId: string; points: number }

export interface DishEstimate {
  name: string;
  kcal_low: number;
  kcal_high: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
  confidence: string;
  notes?: string;
}

export interface Store {
  mode: 'supabase' | 'local';
  // sessão
  currentUserId(): Promise<string | null>;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  onAuthChange(cb: () => void): () => void;
  // pessoa
  getProfile(): Promise<ProfileRow>;
  saveProfile(p: Partial<ProfileRow>): Promise<ProfileRow>;
  listWeighIns(): Promise<WeighIn[]>;
  addWeighIn(w: WeighIn): Promise<void>;
  latestTarget(): Promise<TargetRow | null>;
  saveTarget(t: TargetRow): Promise<void>;
  uploadAvatar(png: Blob): Promise<string>;
  // casa
  getHousehold(): Promise<Household | null>;
  createHousehold(name: string): Promise<Household>;
  joinHousehold(code: string): Promise<Household>;
  leaveHousehold(): Promise<void>;
  householdPeople(): Promise<Person[]>;
  getPlan(weekStart: string): Promise<MealPlanRow[]>;
  savePlan(weekStart: string, rows: MealPlanRow[]): Promise<void>;
  recentDishIds(beforeWeek: string): Promise<string[]>;
  shoppingChecks(weekStart: string): Promise<string[]>;
  setShoppingCheck(weekStart: string, item: string, checked: boolean): Promise<void>;
  householdLogs(from: string, to: string): Promise<(MealLogRow & { profileId: string })[]>;
  // registros
  listLogs(from: string, to: string): Promise<MealLogRow[]>;
  upsertLog(l: MealLogRow): Promise<MealLogRow>;
  deleteLog(date: string, slot: MealSlot): Promise<void>;
  listAdjustments(from: string, to: string): Promise<AdjustmentRow[]>;
  addAdjustments(rows: AdjustmentRow[]): Promise<void>;
  listHealth(from: string, to: string): Promise<HealthRow[]>;
  addHealth(r: HealthRow): Promise<void>;
  getWeek(weekStart: string): Promise<WeekRow | null>;
  listWeeks(): Promise<WeekRow[]>;
  saveWeek(w: WeekRow): Promise<void>;
  // loja
  coinBalance(): Promise<number>;
  ownedItems(): Promise<string[]>;
  buyItem(id: string, price: number): Promise<number>;
  // liga
  myLeagues(): Promise<League[]>;
  createLeague(name: string): Promise<League>;
  joinLeague(code: string): Promise<League>;
  leaveLeague(id: string): Promise<void>;
  removeFromLeague(leagueId: string, profileId: string): Promise<void>;
  leagueMembers(id: string): Promise<LeagueMember[]>;
  setShareProgress(leagueId: string, share: boolean): Promise<void>;
  leaguePeople(): Promise<Person[]>;
  seasons(leagueId: string): Promise<Season[]>;
  createSeason(leagueId: string, name: string, weeks: number): Promise<Season>;
  contests(seasonIds: string[]): Promise<Contest[]>;
  createContest(seasonId: string, metricId: string): Promise<Contest>;
  entries(contestIds: string[]): Promise<{ contestId: string; profileId: string }[]>;
  enterContest(contestId: string, join: boolean): Promise<void>;
  scores(contestIds: string[]): Promise<ContestScore[]>;
  refreshContests(): Promise<void>;
  // Watch
  rotateIngestToken(): Promise<string>;
  revokeIngestToken(): Promise<void>;
  ingestStatus(): Promise<string | null>;
  ingestUrl(): string;
  // IA
  estimateDish(input: { image?: string; mime?: string; text?: string }): Promise<DishEstimate>;
  rebalanceTip(perDay: number, dishes: string[]): Promise<string | null>;
}

export class AiUnavailable extends Error {}
