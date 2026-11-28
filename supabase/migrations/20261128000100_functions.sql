-- Funções chamadas pelo app (RPC). Todas checam auth.uid() e rodam com privilégios do dono
-- só para o que a RLS sozinha não resolve (convites, compras e pontuação das disputas).

create or replace function public.random_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1), '')
  from generate_series(1, 6)
$$;

-- ───────────── Casa ─────────────
create or replace function public.create_household(p_name text) returns public.households
language plpgsql security definer set search_path = public as $$
declare h households;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if exists (select 1 from household_members where profile_id = auth.uid()) then
    raise exception 'Você já está em uma casa. Saia dela antes de criar outra.';
  end if;
  insert into households (name, invite_code, created_by)
  values (coalesce(nullif(trim(p_name), ''), 'Minha casa'), random_code(), auth.uid()) returning * into h;
  insert into household_members (household_id, profile_id, role) values (h.id, auth.uid(), 'owner');
  return h;
end $$;

create or replace function public.join_household(p_code text) returns public.households
language plpgsql security definer set search_path = public as $$
declare h households;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select * into h from households where invite_code = upper(trim(p_code));
  if h.id is null then raise exception 'Código de casa não encontrado.'; end if;
  if (select count(*) from household_members where household_id = h.id) >= 6 then
    raise exception 'A casa já tem 6 pessoas.';
  end if;
  delete from household_members where profile_id = auth.uid();
  insert into household_members (household_id, profile_id) values (h.id, auth.uid());
  return h;
end $$;

-- ───────────── Liga ─────────────
create or replace function public.create_league(p_name text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare l leagues; s seasons;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  insert into leagues (name, code, organizer) values (coalesce(nullif(trim(p_name), ''), 'Liga'), random_code(), auth.uid())
  returning * into l;
  insert into league_members (league_id, profile_id) values (l.id, auth.uid());
  -- Primeira temporada mensal começando na próxima segunda.
  insert into seasons (league_id, name, starts_on, ends_on)
  values (l.id, 'Temporada 1', date_trunc('week', current_date)::date, (date_trunc('week', current_date) + interval '4 weeks')::date - 1)
  returning * into s;
  return l;
end $$;

create or replace function public.join_league(p_code text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare l leagues;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select * into l from leagues where code = upper(trim(p_code));
  if l.id is null then raise exception 'Código de liga não encontrado.'; end if;
  if (select count(*) from league_members where league_id = l.id) >= 30 then
    raise exception 'A liga já tem 30 pessoas.';
  end if;
  insert into league_members (league_id, profile_id) values (l.id, auth.uid()) on conflict do nothing;
  return l;
end $$;

create or replace function public.create_season(p_league uuid, p_name text, p_weeks int) returns public.seasons
language plpgsql security definer set search_path = public as $$
declare s seasons; start date;
begin
  if not exists (select 1 from leagues where id = p_league and organizer = auth.uid()) then
    raise exception 'Só o organizador cria temporadas.';
  end if;
  if p_weeks not in (2, 4, 8) then raise exception 'Temporada de 2, 4 ou 8 semanas.'; end if;
  start := (date_trunc('week', current_date) + interval '1 week')::date;
  update seasons set closed = true where league_id = p_league and not closed and ends_on < start;
  insert into seasons (league_id, name, starts_on, ends_on)
  values (p_league, coalesce(nullif(trim(p_name), ''), 'Temporada'), start, start + p_weeks * 7 - 1)
  returning * into s;
  return s;
end $$;

create or replace function public.create_contest(p_season uuid, p_metric text) returns public.contests
language plpgsql security definer set search_path = public as $$
declare c contests;
begin
  if not exists (select 1 from seasons s where s.id = p_season and public.in_league(s.league_id)) then
    raise exception 'Você não está nessa liga.';
  end if;
  insert into contests (season_id, metric_id, created_by) values (p_season, p_metric, auth.uid()) returning * into c;
  insert into contest_entries (contest_id, profile_id) values (c.id, auth.uid());
  return c;
end $$;

-- ───────────── Pontuação das disputas ─────────────
-- Calcula a partir das tabelas de origem; a liga só enxerga contest_scores.
create or replace function public.compute_contest_scores(p_contest uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c record; all_share boolean;
begin
  select ct.id, ct.metric_id, s.starts_on, s.ends_on, s.league_id into c
  from contests ct join seasons s on s.id = ct.season_id where ct.id = p_contest;
  if c.id is null then return; end if;

  if c.metric_id = 'goal_progress' then
    select bool_and(lm.share_progress) into all_share
    from contest_entries e join league_members lm on lm.profile_id = e.profile_id and lm.league_id = c.league_id
    where e.contest_id = p_contest;
  end if;

  insert into contest_scores (contest_id, profile_id, points, updated_at)
  select p_contest, e.profile_id,
    coalesce(case c.metric_id
      when 'diet_adherence' then (select sum(coins) from meal_logs m where m.profile_id = e.profile_id and m.date between c.starts_on and c.ends_on)
      when 'stars' then (select sum(stars) from weeks w where w.profile_id = e.profile_id and w.week_start between c.starts_on and c.ends_on)
      when 'exercise_minutes' then (select round(sum(least(1.5, w.aerobic_minutes::numeric / nullif(w.aerobic_goal, 0)) * 100))
                                    from weeks w where w.profile_id = e.profile_id and w.week_start between c.starts_on and c.ends_on)
      when 'strength_sessions' then (select count(*) from health_samples h where h.profile_id = e.profile_id and h.kind = 'workout'
                                     and h.workout_kind = 'strength' and h.date between c.starts_on and c.ends_on)
      when 'steps' then (select count(*) from (select h.date, max(h.value) v from health_samples h where h.profile_id = e.profile_id
                         and h.kind = 'steps' and h.date between c.starts_on and c.ends_on group by h.date) d
                         where d.v >= coalesce((select (activity_goals->>'stepsPerDay')::numeric from profiles where id = e.profile_id), 7000))
      when 'sleep' then (select count(*) from (select h.date, max(h.value) v from health_samples h where h.profile_id = e.profile_id
                         and h.kind = 'sleep_hours' and h.date between c.starts_on and c.ends_on group by h.date) d where d.v >= 7)
      when 'active_energy' then (select round(avg(least(1.5, d.v / nullif(coalesce((select (activity_goals->>'moveKcal')::numeric from profiles where id = e.profile_id), 500), 0))) * 100)
                                 from (select h.date, max(h.value) v from health_samples h where h.profile_id = e.profile_id
                                 and h.kind = 'active_energy' and h.date between c.starts_on and c.ends_on group by h.date) d)
      when 'streak' then (select max(streak) from weeks w where w.profile_id = e.profile_id and w.week_start between c.starts_on and c.ends_on)
      when 'goal_progress' then case when all_share then (select progress_pct from profiles where id = e.profile_id) else 0 end
    end, 0), now()
  from contest_entries e where e.contest_id = p_contest
  on conflict (contest_id, profile_id) do update set points = excluded.points, updated_at = now();

  delete from contest_scores cs where cs.contest_id = p_contest
    and not exists (select 1 from contest_entries e where e.contest_id = p_contest and e.profile_id = cs.profile_id);
end $$;

create or replace function public.refresh_contests_for(p_profile uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select e.contest_id from contest_entries e join contests c on c.id = e.contest_id
           join seasons s on s.id = c.season_id
           where e.profile_id = p_profile and current_date between s.starts_on and s.ends_on + 7
  loop
    perform compute_contest_scores(r.contest_id);
  end loop;
end $$;
revoke execute on function public.refresh_contests_for(uuid) from public, anon, authenticated;

create or replace function public.refresh_my_contests() returns void
language sql security definer set search_path = public as $$
  select public.refresh_contests_for(auth.uid())
$$;

-- ───────────── Loja do avatar ─────────────
create or replace function public.coin_balance() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(coins) from weeks where profile_id = auth.uid()), 0)
       - coalesce((select sum(price) from avatar_items where profile_id = auth.uid()), 0)
$$;

create or replace function public.buy_item(p_item text, p_price int) returns int
language plpgsql security definer set search_path = public as $$
begin
  if p_price <= 0 then raise exception 'preço inválido'; end if;
  if public.coin_balance() < p_price then raise exception 'Moedas insuficientes.'; end if;
  insert into avatar_items (profile_id, item_id, price) values (auth.uid(), p_item, p_price);
  return public.coin_balance();
end $$;

-- ───────────── Token do atalho ─────────────
-- Gera um token novo (o anterior deixa de valer) e devolve o texto só uma vez.
create or replace function public.rotate_ingest_token() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into ingest_tokens (profile_id, token_hash) values (auth.uid(), encode(digest(t, 'sha256'), 'hex'))
  on conflict (profile_id) do update set token_hash = excluded.token_hash, created_at = now(), last_used = null;
  return t;
end $$;

create or replace function public.revoke_ingest_token() returns void
language sql security definer set search_path = public as $$
  delete from ingest_tokens where profile_id = auth.uid()
$$;

create or replace function public.ingest_status() returns timestamptz
language sql stable security definer set search_path = public as $$
  select last_used from ingest_tokens where profile_id = auth.uid()
$$;

-- Mantém o Supabase grátis acordado (chamado pelo GitHub Actions uma vez por dia).
create or replace function public.ping() returns text language sql stable as $$ select 'ok' $$;
grant execute on function public.ping() to anon;
