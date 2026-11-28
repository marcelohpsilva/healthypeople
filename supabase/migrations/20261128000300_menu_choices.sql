-- Escolha de cardápio: favoritos (♥) e pratos que a pessoa não quer mais ver sugeridos.
-- A casa enxerga os dois, porque o cardápio da semana é conjunto.
alter table public.profiles
  add column if not exists favorite_dishes text[] not null default '{}',
  add column if not exists blocked_dishes text[] not null default '{}';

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
  case when p.id = auth.uid() or public.same_household(p.id) then p.dislikes end as dislikes,
  case when p.id = auth.uid() or public.same_household(p.id) then p.favorite_dishes end as favorite_dishes,
  case when p.id = auth.uid() or public.same_household(p.id) then p.blocked_dishes end as blocked_dishes
from public.profiles p
where p.id = auth.uid() or public.same_household(p.id) or public.shares_league(p.id);
