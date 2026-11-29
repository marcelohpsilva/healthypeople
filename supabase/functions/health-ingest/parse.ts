// Converte o que o atalho "Sincronizar Saúde" envia em linhas de health_samples.
// O Atalhos manda listas como texto separado por quebra de linha; aceitamos isso e arrays JSON.
// Sem dependências: testado pelo vitest em packages/core/test/ingest.test.ts.

export interface IngestRow {
  date: string;
  kind: 'exercise_minutes' | 'steps' | 'active_energy' | 'sleep_hours' | 'workout';
  value: number;
  ext_key: string;
  workout_kind?: 'aerobic' | 'strength';
  workout_name?: string;
}

type ListLike = string | number | (string | number)[] | null | undefined;

export function toList(v: ListLike): string[] {
  if (v == null) return [];
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return String(v).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

/** Aceita "1.234,5", "1234.5", "34 min", "7 h 30 min", "7 hr 30 min", "7:30" e "1,234 steps". */
export function toNumber(s: string, opts: { integer?: boolean } = {}): number {
  let t = s.trim();
  // Passos e kcal não têm decimais: "8,123" ou "8.123" é separador de milhar (iPhone em inglês ou português).
  if (opts.integer) t = t.replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1');
  const clock = t.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60 + Number(clock[3] ?? 0) / 3600;
  // durações por extenso (pt e en): horas e minutos somados, em horas
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hora|horas|hour|hours)\b/i);
  const m = t.match(/(\d+)\s*(?:min|mins|minuto|minutos|minute|minutes)\b/i);
  if (h) return Number(h[1].replace(',', '.')) + (m ? Number(m[1]) / 60 : 0);
  let n = t.replace(/[^\d.,-]/g, '');
  if (n.includes(',') && n.includes('.')) n = n.lastIndexOf(',') > n.lastIndexOf('.') ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '');
  else if (n.includes(',')) n = n.replace(',', '.');
  const v = Number(n);
  return Number.isFinite(v) ? v : NaN;
}

/** Datas do Atalhos: ISO ("2026-11-27T23:00:00-08:00") ou "2026-11-27". Usa a data local do texto. */
export function toDate(s: string): string | null {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const STRENGTH = [/strength/i, /força/i, /functional/i, /funcional/i, /core/i, /pilates/i, /cross/i, /hiit/i];

const DAILY: Record<string, IngestRow['kind']> = {
  exercise_minutes: 'exercise_minutes',
  steps: 'steps',
  active_energy: 'active_energy',
};

/**
 * Duração em horas. O Atalhos (iOS atual) escreve como cronômetro:
 * "1:04:32" = h:mm:ss, "3:00" = m:ss, "30" = segundos. Também aceita "7 hr 20 min" e "20 min".
 */
export function durationHours(raw: string): number {
  const t = raw.trim();
  const parts = t.split(':');
  if (parts.length >= 2 && parts.every((x) => /^\d+(?:[.,]\d+)?$/.test(x))) {
    const n = parts.map((x) => Number(x.replace(',', '.')));
    const [h, m, sec] = n.length === 3 ? n : [0, n[0], n[1]];
    return h + m / 60 + sec / 3600;
  }
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(',', '.')) / 3600; // só número: segundos
  if (/\b(h|hr|hrs|hora|horas|hour|hours)\b/i.test(t)) return toNumber(t);
  if (/min/i.test(t)) return toNumber(t) / 60;
  if (/\b(s|sec|secs|seg|second|seconds)\b/i.test(t)) return toNumber(t) / 3600;
  return NaN;
}

/** Linha "data;valor" (ou com | ou tab). */
function splitLine(line: string): string[] {
  return line.split(/[;|\t]/).map((x) => x.trim());
}

export function parsePayload(body: Record<string, ListLike>): { rows: IngestRow[]; errors: string[] } {
  const errors: string[] = [];
  const sums = new Map<string, IngestRow>();
  const add = (date: string, kind: IngestRow['kind'], value: number) => {
    const k = `${date}|${kind}`;
    const cur = sums.get(k) ?? { date, kind, value: 0, ext_key: '' };
    cur.value += value;
    sums.set(k, cur);
  };

  for (const [field, kind] of Object.entries(DAILY)) {
    const values = toList(body[`${field}_values`]);
    const dates = toList(body[`${field}_dates`]);
    if (values.length !== dates.length) errors.push(`${field}: ${values.length} valores e ${dates.length} datas`);
    values.forEach((v, i) => {
      const d = toDate(dates[i] ?? '');
      const n = toNumber(v);
      if (d && Number.isFinite(n)) add(d, kind, n);
    });
  }

  // Formato simples do atalho: um campo por métrica, uma linha "AAAA-MM-DD;valor" por dia.
  for (const [field, kind] of Object.entries(DAILY)) {
    for (const line of toList(body[field])) {
      const [d0, v0] = splitLine(line);
      const d = toDate(d0 ?? '');
      const n = toNumber(v0 ?? '', { integer: kind !== 'exercise_minutes' });
      if (d && Number.isFinite(n)) add(d, kind, n);
      else errors.push(`${field}: linha ignorada "${line.slice(0, 40)}"`);
    }
  }
  // Sono: "data de término;duração;estágio". O estágio é opcional; "In Bed" e "Awake" não contam como sono.
  for (const line of toList(body.sleep_hours)) {
    const [d0, v0, stage = ''] = splitLine(line);
    if (/in bed|awake|na cama|acordad/i.test(stage)) continue;
    const d = toDate(d0 ?? '');
    const n = durationHours(v0 ?? '');
    if (d && Number.isFinite(n)) add(d, 'sleep_hours', n);
    else errors.push(`sleep_hours: linha ignorada "${line.slice(0, 40)}"`);
  }

  // Sono: durações (em horas) somadas na data em que a pessoa acordou.
  const sleepH = toList(body.sleep_hours_values);
  const sleepEnd = toList(body.sleep_hours_dates);
  sleepH.forEach((v, i) => {
    const d = toDate(sleepEnd[i] ?? '');
    let n = toNumber(v);
    if (n > 24) n = n / 60; // veio em minutos
    if (d && Number.isFinite(n)) add(d, 'sleep_hours', n);
  });

  const rows = [...sums.values()].map((r) => ({ ...r, value: Math.round(r.value * 100) / 100 }));

  // Treinos no formato simples: "início;tipo;duração"
  for (const line of toList(body.workouts)) {
    const [start, name = 'Treino', dur = ''] = splitLine(line);
    const d = toDate(start ?? '');
    const minutes = durationHours(dur) * 60;
    if (!d || !Number.isFinite(minutes)) {
      errors.push(`workouts: linha ignorada "${line.slice(0, 40)}"`);
      continue;
    }
    rows.push({
      date: d, kind: 'workout', value: Math.round(minutes), ext_key: start.trim(),
      workout_kind: STRENGTH.some((r) => r.test(name)) ? 'strength' : 'aerobic', workout_name: name.slice(0, 60),
    });
  }

  const wTypes = toList(body.workout_types);
  const wMinutes = toList(body.workout_minutes);
  const wStarts = toList(body.workout_starts);
  wStarts.forEach((start, i) => {
    const d = toDate(start);
    let minutes = toNumber(wMinutes[i] ?? '');
    if (minutes > 600) minutes = minutes / 60; // veio em segundos
    if (!d || !Number.isFinite(minutes)) return;
    const name = wTypes[i] ?? 'Treino';
    rows.push({
      date: d, kind: 'workout', value: Math.round(minutes), ext_key: start.trim(),
      workout_kind: STRENGTH.some((r) => r.test(name)) ? 'strength' : 'aerobic', workout_name: name.slice(0, 60),
    });
  });

  return { rows, errors };
}
