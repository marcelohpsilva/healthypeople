-- Schema do App de Nutrição em Jogo.
-- Três círculos: a pessoa, a casa e a liga. Cada tabela com dados pessoais tem RLS:
-- a pessoa lê o que é dela, a casa lê o que é da casa e a liga lê só a pontuação das disputas.

create extension if not exists pgcrypto;

-- ───────────────────────── Pessoa ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '',
  sex text check (sex in ('male','female')),
  birth_date date,
  height_cm numeric(5,1),
  start_weight_kg numeric(5,1),
  target_weight_kg numeric(5,1),
  activity text check (activity in ('sedentary','light','moderate','high')),
  goal text check (goal in ('lose','maintain','gain','eat_better')),
  pace text check (pace in ('light','moderate','firm')),
  restrictions text[] not null default '{}',
  allergies text[] not null default '{}',
  dislikes text[] not null default '{}',
  safety_flags jsonb not null default '{}',
  activity_goals jsonb not null default '{"aerobicMinutes":150,"strengthSessions":2,"stepsPerDay":7000,"sleepHours":7,"sleepNights":5}',
  ramp_start date,
  theme text not null default 'arcade' check (theme in ('arcade','games')),
  body_type text not null default 'a' check (body_type in ('a','b')),
  start_stage int not null default 3 check (start_stage between 1 and 5),
  stage int not null default 3 check (stage between 1 and 5),
  avatar_url text,
  avatar_enabled boolean not null default true,
  equipped jsonb not null default '{}',
  progress_pct numeric(5,1),
  sounds boolean not null default false,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  date date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 25 and 400),
  created_at timestamptz not null default now(),
  unique (profile_id, date)
);

create table public.targets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  since date not null,
  kcal_per_day int not null,
  protein_g int not null,
  fiber_g int not null,
  unique (profile_id, since)
);

-- ───────────────────────── Casa ─────────────────────────
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  free_meal jsonb default '{"day":5,"slot":"dinner"}',
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, profile_id)
);
-- Cada pessoa está em no máximo uma casa.
create unique index household_members_one_house on public.household_members (profile_id);

-- ───────────────────────── Cardápio ─────────────────────────
create table public.dishes (
  id text primary key,
  name text not null,
  slot text not null check (slot in ('main','breakfast','snack')),
  per100g jsonb not null,
  yield_g int not null,
  measure jsonb not null,
  ingredients jsonb not null,
  steps jsonb not null,
  contains text[] not null default '{}',
  has_legumes boolean not null default false,
  added_sugar_g numeric not null default 0,
  swaps text[] not null default '{}',
  tags text[] not null default '{}'
);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  week_start date not null,
  date date not null,
  slot text not null check (slot in ('breakfast','lunch','snack','dinner')),
  dish_id text references public.dishes,
  leftover_of text,
  is_free boolean not null default false,
  unique (household_id, date, slot)
);

create table public.shopping_checks (
  household_id uuid not null references public.households on delete cascade,
  week_start date not null,
  item text not null,
  checked_by uuid references public.profiles on delete set null,
  checked_at timestamptz not null default now(),
  primary key (household_id, week_start, item)
);

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  date date not null,
  slot text not null check (slot in ('breakfast','lunch','snack','dinner')),
  status text not null check (status in ('followed','swapped','slipped')),
  dish_id text references public.dishes,
  swap_dish_id text references public.dishes,
  planned_kcal int not null,
  kcal int,
  kcal_low int,
  kcal_high int,
  macros jsonb,
  description text,
  action text check (action in ('rebalance','compensate')),
  coins int not null default 0,
  created_at timestamptz not null default now(),
  unique (profile_id, date, slot)
);

-- Reduções dos dias seguintes geradas pelo "rebalancear".
create table public.budget_adjustments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  date date not null,
  kcal int not null check (kcal > 0),
  source_log uuid references public.meal_logs on delete cascade
);
create index on public.budget_adjustments (profile_id, date);

-- ───────────────────────── Saúde e semana ─────────────────────────
create table public.health_samples (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  date date not null,
  kind text not null check (kind in ('exercise_minutes','steps','active_energy','sleep_hours','workout')),
  value numeric not null,
  source text not null check (source in ('watch','manual')),
  ext_key text not null default '',
  workout_kind text check (workout_kind in ('aerobic','strength')),
  workout_name text,
  intensity text check (intensity in ('moderate','vigorous')),
  created_at timestamptz not null default now(),
  -- sem duplicar: pessoa, dia, tipo e origem (+ início do treino para treinos)
  unique (profile_id, date, kind, source, ext_key)
);

create table public.weeks (
  profile_id uuid not null references public.profiles on delete cascade,
  week_start date not null,
  budget int not null default 0,
  spent int not null default 0,
  coins int not null default 0,
  meal_coins int not null default 0,
  stars int not null default 0 check (stars between 0 and 3),
  streak int not null default 0,
  bonus_minutes int not null default 0,
  aerobic_minutes int not null default 0,
  aerobic_goal int not null default 150,
  strength_sessions int not null default 0,
  sleep_nights int not null default 0,
  steps_days int not null default 0,
  active_energy int not null default 0,
  closed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (profile_id, week_start)
);

create table public.avatar_items (
  profile_id uuid not null references public.profiles on delete cascade,
  item_id text not null,
  price int not null,
  bought_at timestamptz not null default now(),
  primary key (profile_id, item_id)
);

-- ───────────────────────── Liga ─────────────────────────
create table public.metrics (
  id text primary key,
  label text not null,
  scores_as text not null,
  source text not null,
  requires_consent boolean not null default false,
  shortcut_field text
);

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  organizer uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.league_members (
  league_id uuid not null references public.leagues on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  share_progress boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (league_id, profile_id)
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues on delete cascade,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  closed boolean not null default false,
  check (ends_on > starts_on)
);

create table public.contests (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons on delete cascade,
  metric_id text not null references public.metrics,
  rule text not null default 'sum',
  created_by uuid references public.profiles on delete set null
);

create table public.contest_entries (
  contest_id uuid not null references public.contests on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  primary key (contest_id, profile_id)
);

create table public.contest_scores (
  contest_id uuid not null references public.contests on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  points numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (contest_id, profile_id)
);

create table public.ingest_tokens (
  profile_id uuid primary key references public.profiles on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used timestamptz
);

-- ───────────────────────── Funções de acesso ─────────────────────────
create or replace function public.my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from household_members where profile_id = auth.uid()
$$;

create or replace function public.same_household(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from household_members a join household_members b using (household_id)
    where a.profile_id = auth.uid() and b.profile_id = other
  )
$$;

create or replace function public.in_league(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members where league_id = l and profile_id = auth.uid())
$$;

create or replace function public.shares_league(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from league_members a join league_members b using (league_id)
    where a.profile_id = auth.uid() and b.profile_id = other
  )
$$;

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles enable row level security;
alter table public.weigh_ins enable row level security;
alter table public.targets enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.dishes enable row level security;
alter table public.meal_plans enable row level security;
alter table public.shopping_checks enable row level security;
alter table public.meal_logs enable row level security;
alter table public.budget_adjustments enable row level security;
alter table public.health_samples enable row level security;
alter table public.weeks enable row level security;
alter table public.avatar_items enable row level security;
alter table public.metrics enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.seasons enable row level security;
alter table public.contests enable row level security;
alter table public.contest_entries enable row level security;
alter table public.contest_scores enable row level security;
alter table public.ingest_tokens enable row level security;

-- Perfil completo: só a própria pessoa. Nome e avatar para casa e ligas saem pela view "people".
create policy own_profile on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- Peso e metas: só a pessoa.
create policy own_weigh_ins on public.weigh_ins for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy own_targets on public.targets for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Casa
create policy read_household on public.households for select using (id = public.my_household());
create policy update_household on public.households for update using (id = public.my_household());
create policy read_members on public.household_members for select using (household_id = public.my_household());
create policy leave_household on public.household_members for delete using (profile_id = auth.uid());

-- Biblioteca: todos os logados leem.
create policy read_dishes on public.dishes for select to authenticated using (true);
create policy read_metrics on public.metrics for select to authenticated using (true);

create policy house_plans on public.meal_plans for all
  using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy house_shopping on public.shopping_checks for all
  using (household_id = public.my_household()) with check (household_id = public.my_household());

-- Refeições, saúde e semana: a pessoa escreve; a casa lê.
create policy own_meal_logs on public.meal_logs for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy house_meal_logs on public.meal_logs for select using (public.same_household(profile_id));
create policy own_adjustments on public.budget_adjustments for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy own_health on public.health_samples for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy house_health on public.health_samples for select using (public.same_household(profile_id));
create policy own_weeks on public.weeks for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy house_weeks on public.weeks for select using (public.same_household(profile_id));
create policy own_items on public.avatar_items for select using (profile_id = auth.uid());

-- Liga: só membros veem a liga, temporadas, disputas e a pontuação. Nunca as tabelas de origem.
create policy read_leagues on public.leagues for select using (public.in_league(id));
create policy update_leagues on public.leagues for update using (organizer = auth.uid());
create policy read_league_members on public.league_members for select using (public.in_league(league_id));
create policy update_own_membership on public.league_members for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy leave_or_remove on public.league_members for delete using (
  profile_id = auth.uid() or exists (select 1 from leagues l where l.id = league_id and l.organizer = auth.uid())
);
create policy read_seasons on public.seasons for select using (public.in_league(league_id));
create policy read_contests on public.contests for select using (
  exists (select 1 from seasons s where s.id = season_id and public.in_league(s.league_id))
);
create policy read_entries on public.contest_entries for select using (
  exists (select 1 from contests c join seasons s on s.id = c.season_id where c.id = contest_id and public.in_league(s.league_id))
);
create policy own_entries on public.contest_entries for insert with check (
  profile_id = auth.uid() and exists (select 1 from contests c join seasons s on s.id = c.season_id where c.id = contest_id and public.in_league(s.league_id))
);
create policy leave_entries on public.contest_entries for delete using (profile_id = auth.uid());
create policy read_scores on public.contest_scores for select using (
  exists (select 1 from contests c join seasons s on s.id = c.season_id where c.id = contest_id and public.in_league(s.league_id))
);
-- ingest_tokens: nenhuma policy. Só o servidor (service role) lê.

-- ───────────────────────── View pública de pessoas ─────────────────────────
-- Casa vê nome, avatar, % de progresso e a meta de kcal (para dividir as porções).
-- Liga vê nome e avatar; % de progresso só se a pessoa aceitou.
create or replace view public.people with (security_barrier) as
select p.id, p.display_name, p.avatar_url, p.stage, p.body_type, p.theme, p.equipped, p.avatar_enabled,
  case when p.id = auth.uid() or public.same_household(p.id)
         or exists (select 1 from league_members a join league_members b using (league_id)
                    where a.profile_id = auth.uid() and b.profile_id = p.id and b.share_progress)
       then p.progress_pct end as progress_pct,
  case when p.id = auth.uid() or public.same_household(p.id)
       then (select t.kcal_per_day from targets t where t.profile_id = p.id order by since desc limit 1) end as kcal_per_day,
  case when p.id = auth.uid() or public.same_household(p.id) then p.allergies end as allergies,
  case when p.id = auth.uid() or public.same_household(p.id) then p.restrictions end as restrictions,
  case when p.id = auth.uid() or public.same_household(p.id) then p.dislikes end as dislikes
from public.profiles p
where p.id = auth.uid() or public.same_household(p.id) or public.shares_league(p.id);
revoke all on public.people from anon;
grant select on public.people to authenticated;

-- ───────────────────────── Gatilhos ─────────────────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name) values (new.id, split_part(coalesce(new.email, ''), '@', 1))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
