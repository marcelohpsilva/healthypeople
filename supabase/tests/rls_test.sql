-- Teste de privacidade: A e B na mesma casa; C só na liga com A.
-- Rodar depois de auth_stub.sql, migrations e seed.sql.
\set ON_ERROR_STOP 1
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','a@x'),
 ('00000000-0000-0000-0000-00000000000b','b@x'),
 ('00000000-0000-0000-0000-00000000000c','c@x');
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.refresh_contests_for(uuid) from authenticated;

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update profiles set progress_pct = 30, favorite_dishes = '{moqueca-peixe}' where id = auth.uid();
insert into weigh_ins (profile_id, date, weight_kg) values (auth.uid(), '2026-11-28', 90);
insert into targets (profile_id, since, kcal_per_day, protein_g, fiber_g) values (auth.uid(), '2026-11-28', 2000, 128, 28);
select invite_code as hcode from create_household('Casa A') \gset
select code as lcode from create_league('Liga') \gset
insert into meal_logs (profile_id, date, slot, status, planned_kcal, coins) values (auth.uid(), current_date, 'lunch', 'followed', 700, 10);
insert into weeks (profile_id, week_start, stars, coins) values (auth.uid(), date_trunc('week', current_date)::date, 2, 50);

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select join_household(:'hcode');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select join_league(:'lcode');

-- B (casa) vê refeições de A, não vê peso de A; vê kcal e % na view.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from weigh_ins) = 0, 'B não pode ver peso de A';
  assert (select count(*) from meal_logs) = 1, 'B deve ver refeições de A';
  assert (select count(*) from profiles) = 1, 'B só vê o próprio perfil completo';
  assert (select kcal_per_day from people where display_name = 'a') = 2000, 'casa vê kcal para porções';
  assert (select progress_pct from people where display_name = 'a') = 30, 'casa vê % de progresso';
  assert (select count(*) from leagues) = 0, 'B não está na liga';
  assert (select favorite_dishes from people where display_name = 'a') = '{moqueca-peixe}', 'casa vê favoritos';
end $$;

-- C (liga) não vê refeições nem semanas de A; vê nome mas não % (padrão: não compartilha).
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from meal_logs) = 0, 'liga não vê refeições';
  assert (select count(*) from weeks) = 0, 'liga não vê semanas';
  assert (select count(*) from weigh_ins) = 0, 'liga não vê peso';
  assert (select count(*) from people where display_name = 'a') = 1, 'liga vê nome e avatar';
  assert (select progress_pct from people where display_name = 'a') is null, 'liga não vê % sem consentimento';
  assert (select kcal_per_day from people where display_name = 'a') is null, 'liga não vê kcal';
  assert (select favorite_dishes from people where display_name = 'a') is null, 'liga não vê favoritos';
  assert (select count(*) from people where display_name = 'b') = 0, 'C não vê B';
  assert (select count(*) from ingest_tokens) = 0;
end $$;

-- Disputa de estrelas e de adesão: A e C entram; C vê só a pontuação.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select id as season from seasons limit 1 \gset
select id as contest from create_contest(:'season', 'stars') \gset
select id as contest2 from create_contest(:'season', 'diet_adherence') \gset
select refresh_my_contests();
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into contest_entries values (:'contest', auth.uid());
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select refresh_my_contests();
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from contest_scores) = 3, 'C vê pontuações da liga';
  assert (select points from contest_scores cs join contests c on c.id = cs.contest_id
          where c.metric_id = 'stars' and cs.profile_id = '00000000-0000-0000-0000-00000000000a') = 2, 'estrelas de A = 2';
  assert (select points from contest_scores cs join contests c on c.id = cs.contest_id
          where c.metric_id = 'diet_adherence') = 10, 'adesão de A = 10 moedas';
end $$;

-- Token do atalho e loja
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare t text; begin
  t := rotate_ingest_token();
  assert length(t) = 48;
  assert coin_balance() = 50;
  perform buy_item('cap-red', 30);
  assert coin_balance() = 20;
  begin perform buy_item('crown', 300); assert false, 'deveria faltar moeda'; exception when raise_exception then null; end;
end $$;
-- Casa limita 6 e uma casa por pessoa
do $$ begin
  begin perform create_household('Outra'); assert false; exception when raise_exception then null; end;
end $$;
reset role;
select 'RLS OK' as result;
