// Modo prévia: tudo neste aparelho (localStorage), sem servidor.
// Serve para ver o app antes de criar o projeto no Supabase. Casa e liga funcionam só com você.
import { inviteCode } from '@hp/core';
import { AiUnavailable } from './types';
import type {
  Store, ProfileRow, MealLogRow, HealthRow, WeekRow, League, Season, Contest, AdjustmentRow, MealPlanRow, Household,
  WeighIn, TargetRow, ContestScore,
} from './types';

const KEY = 'hp-preview-db';
interface DB {
  user: { id: string; email: string } | null;
  profile: ProfileRow | null;
  weighIns: WeighIn[];
  targets: TargetRow[];
  household: Household | null;
  plans: Record<string, MealPlanRow[]>;
  checks: Record<string, string[]>;
  logs: MealLogRow[];
  adjustments: AdjustmentRow[];
  health: HealthRow[];
  weeks: WeekRow[];
  items: { id: string; price: number }[];
  leagues: (League & { share: boolean })[];
  seasons: Season[];
  contests: Contest[];
  entries: { contestId: string; profileId: string }[];
}

const empty = (): DB => ({
  user: null, profile: null, weighIns: [], targets: [], household: null, plans: {}, checks: {}, logs: [],
  adjustments: [], health: [], weeks: [], items: [], leagues: [], seasons: [], contests: [], entries: [],
});

function load(): DB {
  try {
    const d = { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as DB;
    if (d.profile) d.profile = { ...newProfile(d.profile.id, d.profile.displayName), ...d.profile };
    return d;
  } catch {
    return empty();
  }
}
let db = load();
const listeners = new Set<() => void>();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* sem armazenamento: segue em memória */
  }
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

// function (e não const): é usada por load() logo no carregamento do módulo.
export function newProfile(id: string, name: string): ProfileRow {
  return {
  id, displayName: name, sex: null, birthDate: null, heightCm: null, startWeightKg: null, targetWeightKg: null,
  activity: null, goal: null, pace: null, restrictions: [], allergies: [], dislikes: [], safetyFlags: {},
  activityGoals: { aerobicMinutes: 150, strengthSessions: 2, stepsPerDay: 7000, sleepHours: 7, sleepNights: 5 },
  rampStart: null, theme: 'arcade', bodyType: 'a', startStage: 3, stage: 3, avatarUrl: null, avatarEnabled: true,
  equipped: {}, progressPct: null, sounds: false, onboarded: false, favoriteDishes: [], blockedDishes: [],
  };
}

const between = (d: string, a: string, b: string) => d >= a && d <= b;

export function createLocalStore(): Store {
  const me = () => {
    if (!db.user) throw new Error('Sem sessão');
    return db.user.id;
  };
  const person = () => {
    const p = db.profile!;
    return {
      id: p.id, displayName: p.displayName, avatarUrl: p.avatarUrl, stage: p.stage, bodyType: p.bodyType, theme: p.theme,
      equipped: p.equipped, avatarEnabled: p.avatarEnabled, progressPct: p.progressPct,
      kcalPerDay: db.targets.at(-1)?.kcalPerDay ?? null, allergies: p.allergies, restrictions: p.restrictions, dislikes: p.dislikes,
      favoriteDishes: p.favoriteDishes ?? [], blockedDishes: p.blockedDishes ?? [],
    };
  };

  return {
    mode: 'local',
    async currentUserId() {
      return db.user?.id ?? null;
    },
    async sendCode() {
      /* prévia: qualquer código serve */
    },
    async verifyCode(email) {
      const id = uid();
      db.user = { id, email };
      db.profile = newProfile(id, email.split('@')[0]);
      save();
      listeners.forEach((l) => l());
    },
    async signOut() {
      db = empty();
      save();
      listeners.forEach((l) => l());
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async getProfile() {
      me();
      return db.profile!;
    },
    async saveProfile(p) {
      db.profile = { ...db.profile!, ...p };
      save();
      return db.profile;
    },
    async listWeighIns() {
      return [...db.weighIns].sort((a, b) => a.date.localeCompare(b.date));
    },
    async addWeighIn(w) {
      db.weighIns = [...db.weighIns.filter((x) => x.date !== w.date), w];
      save();
    },
    async latestTarget() {
      return [...db.targets].sort((a, b) => a.since.localeCompare(b.since)).at(-1) ?? null;
    },
    async saveTarget(t) {
      db.targets = [...db.targets.filter((x) => x.since !== t.since), t];
      save();
    },
    async uploadAvatar(png) {
      return await new Promise<string>((res) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.readAsDataURL(png);
      });
    },
    async getHousehold() {
      return db.household;
    },
    async createHousehold(name) {
      db.household = { id: uid(), name: name || 'Minha casa', inviteCode: inviteCode(), freeMeal: { day: 5, slot: 'dinner' } };
      save();
      return db.household;
    },
    async joinHousehold() {
      throw new Error('No modo prévia não dá para entrar na casa de outra pessoa. Crie uma casa só sua.');
    },
    async leaveHousehold() {
      db.household = null;
      save();
    },
    async householdPeople() {
      return [person()];
    },
    async getPlan(w) {
      return db.plans[w] ?? [];
    },
    async savePlan(w, rows) {
      db.plans[w] = rows;
      save();
    },
    async recentDishIds(before) {
      return Object.entries(db.plans)
        .filter(([w]) => w < before)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 2)
        .flatMap(([, rows]) => rows.map((r) => r.dishId))
        .filter((x): x is string => !!x);
    },
    async shoppingChecks(w) {
      return db.checks[w] ?? [];
    },
    async setShoppingCheck(w, item, checked) {
      const s = new Set(db.checks[w] ?? []);
      if (checked) s.add(item);
      else s.delete(item);
      db.checks[w] = [...s];
      save();
    },
    async householdLogs(from, to) {
      return db.logs.filter((l) => between(l.date, from, to)).map((l) => ({ ...l, profileId: me() }));
    },
    async listLogs(from, to) {
      return db.logs.filter((l) => between(l.date, from, to));
    },
    async upsertLog(l) {
      const row = { ...l, id: l.id ?? uid() };
      db.logs = [...db.logs.filter((x) => !(x.date === l.date && x.slot === l.slot)), row];
      save();
      return row;
    },
    async deleteLog(date, slot) {
      const log = db.logs.find((x) => x.date === date && x.slot === slot);
      db.logs = db.logs.filter((x) => x !== log);
      if (log?.id) db.adjustments = db.adjustments.filter((a) => a.sourceLog !== log.id);
      save();
    },
    async listAdjustments(from, to) {
      return db.adjustments.filter((a) => between(a.date, from, to));
    },
    async addAdjustments(rows) {
      db.adjustments.push(...rows.map((r) => ({ ...r, id: uid() })));
      save();
    },
    async listHealth(from, to) {
      return db.health.filter((h) => between(h.date, from, to));
    },
    async addHealth(r) {
      db.health.push({ ...r, extKey: r.extKey ?? uid() });
      save();
    },
    async getWeek(w) {
      return db.weeks.find((x) => x.weekStart === w) ?? null;
    },
    async listWeeks() {
      return [...db.weeks].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
    },
    async saveWeek(w) {
      db.weeks = [...db.weeks.filter((x) => x.weekStart !== w.weekStart), w];
      save();
    },
    async coinBalance() {
      return db.weeks.reduce((a, w) => a + w.coins, 0) - db.items.reduce((a, i) => a + i.price, 0);
    },
    async ownedItems() {
      return db.items.map((i) => i.id);
    },
    async buyItem(id, price) {
      const bal = await this.coinBalance();
      if (bal < price) throw new Error('Moedas insuficientes.');
      db.items.push({ id, price });
      save();
      return bal - price;
    },
    async myLeagues() {
      return db.leagues;
    },
    async createLeague(name) {
      const l = { id: uid(), name: name || 'Liga', code: inviteCode(), organizer: me(), share: false };
      db.leagues.push(l);
      const start = new Date();
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const end = new Date(start);
      end.setDate(end.getDate() + 27);
      db.seasons.push({ id: uid(), leagueId: l.id, name: 'Temporada 1', startsOn: start.toISOString().slice(0, 10), endsOn: end.toISOString().slice(0, 10), closed: false });
      save();
      return l;
    },
    async joinLeague() {
      throw new Error('No modo prévia as ligas são só locais. Conecte o Supabase para jogar com amigos.');
    },
    async leaveLeague(id) {
      db.leagues = db.leagues.filter((l) => l.id !== id);
      save();
    },
    async removeFromLeague() {},
    async leagueMembers(id) {
      const l = db.leagues.find((x) => x.id === id);
      return l ? [{ leagueId: id, profileId: me(), shareProgress: l.share }] : [];
    },
    async setShareProgress(id, share) {
      db.leagues = db.leagues.map((l) => (l.id === id ? { ...l, share } : l));
      save();
    },
    async leaguePeople() {
      return [person()];
    },
    async seasons(leagueId) {
      return db.seasons.filter((s) => s.leagueId === leagueId).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
    },
    async createSeason(leagueId, name, weeks) {
      const start = new Date();
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + 7);
      const end = new Date(start);
      end.setDate(end.getDate() + weeks * 7 - 1);
      const s = { id: uid(), leagueId, name, startsOn: start.toISOString().slice(0, 10), endsOn: end.toISOString().slice(0, 10), closed: false };
      db.seasons.push(s);
      save();
      return s;
    },
    async contests(ids) {
      return db.contests.filter((c) => ids.includes(c.seasonId));
    },
    async createContest(seasonId, metricId) {
      const c = { id: uid(), seasonId, metricId, rule: 'sum', createdBy: me() };
      db.contests.push(c);
      db.entries.push({ contestId: c.id, profileId: me() });
      save();
      return c;
    },
    async entries(ids) {
      return db.entries.filter((e) => ids.includes(e.contestId));
    },
    async enterContest(contestId, join) {
      db.entries = db.entries.filter((e) => !(e.contestId === contestId && e.profileId === me()));
      if (join) db.entries.push({ contestId, profileId: me() });
      save();
    },
    async scores(ids) {
      // Prévia: calcula só as métricas do próprio app.
      const out: ContestScore[] = [];
      for (const c of db.contests.filter((x) => ids.includes(x.id))) {
        const s = db.seasons.find((x) => x.id === c.seasonId)!;
        if (!db.entries.some((e) => e.contestId === c.id)) continue;
        const inS = (d: string) => between(d, s.startsOn, s.endsOn);
        let points = 0;
        if (c.metricId === 'diet_adherence') points = db.logs.filter((l) => inS(l.date)).reduce((a, l) => a + l.coins, 0);
        else if (c.metricId === 'stars') points = db.weeks.filter((w) => inS(w.weekStart)).reduce((a, w) => a + w.stars, 0);
        else if (c.metricId === 'streak') points = Math.max(0, ...db.weeks.filter((w) => inS(w.weekStart)).map((w) => w.streak));
        else if (c.metricId === 'exercise_minutes')
          points = Math.round(db.weeks.filter((w) => inS(w.weekStart)).reduce((a, w) => a + Math.min(1.5, w.aerobicMinutes / (w.aerobicGoal || 150)) * 100, 0));
        else if (c.metricId === 'strength_sessions') points = db.health.filter((h) => h.kind === 'workout' && h.workoutKind === 'strength' && inS(h.date)).length;
        else if (c.metricId === 'goal_progress') points = db.profile?.progressPct ?? 0;
        out.push({ contestId: c.id, profileId: me(), points });
      }
      return out;
    },
    async refreshContests() {},
    async rotateIngestToken() {
      throw new Error('A ponte do Watch precisa do servidor (Supabase).');
    },
    async revokeIngestToken() {},
    async ingestStatus() {
      return null;
    },
    ingestUrl() {
      return '';
    },
    async estimateDish() {
      throw new AiUnavailable('No modo prévia não há IA. Digite as kcal ou busque na biblioteca.');
    },
    async rebalanceTip() {
      return null;
    },
  };
}
