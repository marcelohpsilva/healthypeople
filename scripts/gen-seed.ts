// Gera supabase/seed.sql a partir da biblioteca de pratos e do catálogo de métricas do pacote core.
// Uso: npm run seed:sql
import { writeFileSync } from 'node:fs';
import { DISHES } from '../packages/core/src/dishes.ts';
import { METRICS } from '../packages/core/src/contests.ts';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const j = (v: unknown) => `${q(JSON.stringify(v))}::jsonb`;
const arr = (a: string[]) => `array[${a.map(q).join(',')}]::text[]`;

const SHORTCUT_FIELD: Record<string, string | null> = {
  exercise_minutes: 'exercise_minutes', strength_sessions: 'workouts', steps: 'steps',
  sleep: 'sleep_hours', active_energy: 'active_energy',
};

let sql = '-- Gerado por scripts/gen-seed.ts. Não editar à mão.\n\n';
sql += 'insert into public.metrics (id, label, scores_as, source, requires_consent, shortcut_field) values\n';
sql += METRICS.map((m) => `(${q(m.id)}, ${q(m.label)}, ${q(m.scoresAs)}, ${q(m.source)}, ${!!m.requiresConsent}, ${SHORTCUT_FIELD[m.id] ? q(SHORTCUT_FIELD[m.id]!) : 'null'})`).join(',\n');
sql += '\non conflict (id) do update set label = excluded.label, scores_as = excluded.scores_as, source = excluded.source, requires_consent = excluded.requires_consent, shortcut_field = excluded.shortcut_field;\n\n';
sql += 'insert into public.dishes (id, name, slot, per100g, yield_g, measure, ingredients, steps, contains, has_legumes, added_sugar_g, swaps, tags) values\n';
sql += DISHES.map((d) => `(${q(d.id)}, ${q(d.name)}, ${q(d.slot)}, ${j(d.per100g)}, ${d.yieldG}, ${j(d.measure)}, ${j(d.ingredients)}, ${j(d.steps)}, ${arr(d.contains)}, ${d.hasLegumes}, ${d.addedSugarG}, ${arr(d.swaps)}, ${arr(d.tags)})`).join(',\n');
sql += '\non conflict (id) do update set name = excluded.name, slot = excluded.slot, per100g = excluded.per100g, yield_g = excluded.yield_g, measure = excluded.measure, ingredients = excluded.ingredients, steps = excluded.steps, contains = excluded.contains, has_legumes = excluded.has_legumes, added_sugar_g = excluded.added_sugar_g, swaps = excluded.swaps, tags = excluded.tags;\n';
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), sql);
console.log(`seed.sql: ${METRICS.length} métricas, ${DISHES.length} pratos`);
