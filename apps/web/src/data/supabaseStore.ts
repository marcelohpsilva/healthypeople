import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AiUnavailable } from './types';
import type {
  Store, ProfileRow, Person, Household, MealPlanRow, MealLogRow, HealthRow, WeekRow, League, Season, Contest,
  ContestScore, AdjustmentRow, LeagueMember,
} from './types';

const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toCamel = <T,>(o: any): T => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [camel(k), v])) as T;
};
// Só as chaves de primeiro nível (jsonb fica como está).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toSnake = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [snake(k), v]));
const num = (v: unknown) => (v == null ? null : Number(v));

// Sem erro, listas vêm como [] e maybeSingle pode vir null (tratado onde é usado).
function check<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

export function createSupabaseStore(url: string, anonKey: string): Store {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'hp-auth' },
  });
  let uid: string | null = null;
  const me = async () => {
    if (uid) return uid;
    const { data } = await sb.auth.getSession();
    uid = data.session?.user.id ?? null;
    if (!uid) throw new Error('Sessão expirada. Entre de novo.');
    return uid;
  };
  sb.auth.onAuthStateChange((_e, s) => (uid = s?.user.id ?? null));

  const mapProfile = (r: Record<string, unknown>): ProfileRow => {
    const p = toCamel<ProfileRow>(r);
    return {
      ...p,
      heightCm: num(p.heightCm), startWeightKg: num(p.startWeightKg), targetWeightKg: num(p.targetWeightKg),
      progressPct: num(p.progressPct),
    };
  };
  const mapPerson = (r: Record<string, unknown>): Person => {
    const p = toCamel<Person>(r);
    return { ...p, progressPct: num(p.progressPct), kcalPerDay: num(p.kcalPerDay) };
  };

  async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await sb.functions.invoke(fn, { body });
    if (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const status = (error as any).context?.status;
      if (status === 503 || status === 404) throw new AiUnavailable(error.message);
      throw new Error(error.message);
    }
    return data as T;
  }

  return {
    mode: 'supabase',
    async currentUserId() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user.id ?? null;
      return uid;
    },
    async sendCode(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw new Error(error.message);
    },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
      if (error) throw new Error('Código inválido ou expirado.');
    },
    async signOut() {
      await sb.auth.signOut();
      uid = null;
    },
    onAuthChange(cb) {
      // Nunca chamar o Supabase dentro do aviso de login: a biblioteca espera o aviso terminar
      // para concluir o login, e o app ficava preso em "Entrando…". Adia para depois.
      const { data } = sb.auth.onAuthStateChange(() => {
        setTimeout(cb, 0);
      });
      return () => data.subscription.unsubscribe();
    },

    async getProfile() {
      return mapProfile(check(await sb.from('profiles').select('*').eq('id', await me()).single()));
    },
    async saveProfile(p) {
      const row = toSnake({ ...p, id: undefined });
      return mapProfile(check(await sb.from('profiles').update(row).eq('id', await me()).select('*').single()));
    },
    async listWeighIns() {
      const rows = check(await sb.from('weigh_ins').select('date, weight_kg').order('date'));
      return rows.map((r) => ({ date: r.date, weightKg: Number(r.weight_kg) }));
    },
    async addWeighIn(w) {
      check(await sb.from('weigh_ins').upsert({ profile_id: await me(), date: w.date, weight_kg: w.weightKg }, { onConflict: 'profile_id,date' }));
    },
    async latestTarget() {
      const r = check(await sb.from('targets').select('*').order('since', { ascending: false }).limit(1).maybeSingle());
      return r ? { since: r.since, kcalPerDay: r.kcal_per_day, proteinG: r.protein_g, fiberG: r.fiber_g } : null;
    },
    async saveTarget(t) {
      check(await sb.from('targets').upsert({ profile_id: await me(), since: t.since, kcal_per_day: t.kcalPerDay, protein_g: t.proteinG, fiber_g: t.fiberG }, { onConflict: 'profile_id,since' }));
    },
    async uploadAvatar(png) {
      const path = `${await me()}/head-${Date.now()}.png`;
      check(await sb.storage.from('avatars').upload(path, png, { contentType: 'image/png', upsert: true }));
      return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    },

    async getHousehold() {
      const r = check(await sb.from('households').select('*').maybeSingle());
      return r ? { id: r.id, name: r.name, inviteCode: r.invite_code, freeMeal: r.free_meal } : null;
    },
    async createHousehold(name) {
      const r = check(await sb.rpc('create_household', { p_name: name }));
      return { id: r.id, name: r.name, inviteCode: r.invite_code, freeMeal: r.free_meal };
    },
    async joinHousehold(code) {
      const r = check(await sb.rpc('join_household', { p_code: code }));
      return { id: r.id, name: r.name, inviteCode: r.invite_code, freeMeal: r.free_meal };
    },
    async leaveHousehold() {
      check(await sb.from('household_members').delete().eq('profile_id', await me()));
    },
    async householdPeople() {
      const h = check(await sb.from('household_members').select('profile_id'));
      const ids = h.map((x) => x.profile_id);
      if (!ids.length) ids.push(await me());
      return check(await sb.from('people').select('*').in('id', ids)).map(mapPerson);
    },
    async getPlan(weekStart) {
      const rows = check(await sb.from('meal_plans').select('date, slot, dish_id, leftover_of, is_free').eq('week_start', weekStart).order('date'));
      return rows.map((r) => toCamel<MealPlanRow>(r));
    },
    async savePlan(weekStart, rows) {
      const h = await this.getHousehold();
      if (!h) throw new Error('Sem casa');
      check(await sb.from('meal_plans').upsert(
        rows.map((r) => ({ household_id: h.id, week_start: weekStart, date: r.date, slot: r.slot, dish_id: r.dishId, leftover_of: r.leftoverOf, is_free: r.isFree })),
        { onConflict: 'household_id,date,slot' },
      ));
    },
    async recentDishIds(beforeWeek) {
      const d = new Date(beforeWeek);
      d.setDate(d.getDate() - 14);
      const rows = check(await sb.from('meal_plans').select('dish_id').gte('week_start', d.toISOString().slice(0, 10)).lt('week_start', beforeWeek));
      return [...new Set(rows.map((r) => r.dish_id).filter(Boolean))];
    },
    async shoppingChecks(weekStart) {
      return check(await sb.from('shopping_checks').select('item').eq('week_start', weekStart)).map((r) => r.item);
    },
    async setShoppingCheck(weekStart, item, checked) {
      const h = await this.getHousehold();
      if (!h) return;
      if (checked) check(await sb.from('shopping_checks').upsert({ household_id: h.id, week_start: weekStart, item, checked_by: await me() }));
      else check(await sb.from('shopping_checks').delete().match({ household_id: h.id, week_start: weekStart, item }));
    },
    async householdLogs(from, to) {
      const rows = check(await sb.from('meal_logs').select('*').gte('date', from).lte('date', to));
      return rows.map((r) => ({ ...toCamel<MealLogRow>(r), profileId: r.profile_id }));
    },

    async listLogs(from, to) {
      const rows = check(await sb.from('meal_logs').select('*').eq('profile_id', await me()).gte('date', from).lte('date', to));
      return rows.map((r) => toCamel<MealLogRow>(r));
    },
    async upsertLog(l) {
      const row = toSnake({ ...l, id: undefined, profileId: await me() });
      return toCamel<MealLogRow>(check(await sb.from('meal_logs').upsert(row, { onConflict: 'profile_id,date,slot' }).select('*').single()));
    },
    async deleteLog(date, slot) {
      check(await sb.from('meal_logs').delete().match({ profile_id: await me(), date, slot }));
    },
    async listAdjustments(from, to) {
      return check(await sb.from('budget_adjustments').select('*').gte('date', from).lte('date', to)).map((r) => toCamel<AdjustmentRow>(r));
    },
    async addAdjustments(rows) {
      const id = await me();
      if (rows.length) check(await sb.from('budget_adjustments').insert(rows.map((r) => ({ profile_id: id, date: r.date, kcal: r.kcal, source_log: r.sourceLog ?? null }))));
    },
    async listHealth(from, to) {
      const rows = check(await sb.from('health_samples').select('*').eq('profile_id', await me()).gte('date', from).lte('date', to));
      return rows.map((r) => ({ ...toCamel<HealthRow>(r), value: Number(r.value) }));
    },
    async addHealth(r) {
      check(await sb.from('health_samples').insert({ ...toSnake(r as never), ext_key: r.extKey ?? crypto.randomUUID(), profile_id: await me() }));
    },
    async getWeek(weekStart) {
      const r = check(await sb.from('weeks').select('*').eq('profile_id', await me()).eq('week_start', weekStart).maybeSingle());
      return r ? toCamel<WeekRow>(r) : null;
    },
    async listWeeks() {
      return check(await sb.from('weeks').select('*').eq('profile_id', await me()).order('week_start')).map((r) => toCamel<WeekRow>(r));
    },
    async saveWeek(w) {
      check(await sb.from('weeks').upsert({ ...toSnake(w as never), profile_id: await me(), updated_at: new Date().toISOString() }));
    },

    async coinBalance() {
      return check(await sb.rpc('coin_balance')) as number;
    },
    async ownedItems() {
      return check(await sb.from('avatar_items').select('item_id')).map((r) => r.item_id);
    },
    async buyItem(id, price) {
      return check(await sb.rpc('buy_item', { p_item: id, p_price: price })) as number;
    },

    async myLeagues() {
      return check(await sb.from('leagues').select('*').order('created_at')).map((r) => toCamel<League>(r));
    },
    async createLeague(name) {
      return toCamel<League>(check(await sb.rpc('create_league', { p_name: name })));
    },
    async joinLeague(code) {
      return toCamel<League>(check(await sb.rpc('join_league', { p_code: code })));
    },
    async leaveLeague(id) {
      check(await sb.from('league_members').delete().match({ league_id: id, profile_id: await me() }));
    },
    async removeFromLeague(leagueId, profileId) {
      check(await sb.from('league_members').delete().match({ league_id: leagueId, profile_id: profileId }));
    },
    async leagueMembers(id) {
      return check(await sb.from('league_members').select('*').eq('league_id', id)).map((r) => toCamel<LeagueMember>(r));
    },
    async setShareProgress(leagueId, share) {
      check(await sb.from('league_members').update({ share_progress: share }).match({ league_id: leagueId, profile_id: await me() }));
    },
    async leaguePeople() {
      return check(await sb.from('people').select('*')).map(mapPerson);
    },
    async seasons(leagueId) {
      return check(await sb.from('seasons').select('*').eq('league_id', leagueId).order('starts_on', { ascending: false })).map((r) => toCamel<Season>(r));
    },
    async createSeason(leagueId, name, weeks) {
      return toCamel<Season>(check(await sb.rpc('create_season', { p_league: leagueId, p_name: name, p_weeks: weeks })));
    },
    async contests(seasonIds) {
      if (!seasonIds.length) return [];
      return check(await sb.from('contests').select('*').in('season_id', seasonIds)).map((r) => toCamel<Contest>(r));
    },
    async createContest(seasonId, metricId) {
      return toCamel<Contest>(check(await sb.rpc('create_contest', { p_season: seasonId, p_metric: metricId })));
    },
    async entries(contestIds) {
      if (!contestIds.length) return [];
      return check(await sb.from('contest_entries').select('*').in('contest_id', contestIds)).map((r) => toCamel<{ contestId: string; profileId: string }>(r));
    },
    async enterContest(contestId, join) {
      const id = await me();
      if (join) check(await sb.from('contest_entries').insert({ contest_id: contestId, profile_id: id }));
      else check(await sb.from('contest_entries').delete().match({ contest_id: contestId, profile_id: id }));
      await this.refreshContests();
    },
    async scores(contestIds) {
      if (!contestIds.length) return [];
      return check(await sb.from('contest_scores').select('*').in('contest_id', contestIds)).map((r) => ({ ...toCamel<ContestScore>(r), points: Number(r.points) }));
    },
    async refreshContests() {
      await sb.rpc('refresh_my_contests');
    },

    async rotateIngestToken() {
      return check(await sb.rpc('rotate_ingest_token')) as string;
    },
    async revokeIngestToken() {
      check(await sb.rpc('revoke_ingest_token'));
    },
    async ingestStatus() {
      return check(await sb.rpc('ingest_status')) as string | null;
    },
    ingestUrl() {
      return `${url}/functions/v1/health-ingest`;
    },

    async estimateDish(input) {
      return invoke('estimate-dish', input);
    },
    async rebalanceTip(perDay, dishes) {
      try {
        const r = await invoke<{ tip: string }>('rebalance-tip', { perDay, dishes });
        return r.tip;
      } catch {
        return null;
      }
    },
  };
}
