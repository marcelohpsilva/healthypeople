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

/** Aceita "1.234,5", "1234.5", "34 min", "7 h 30 min" e "7:30". */
export function toNumber(s: string): number {
  const t = s.trim();
  const hm = t.match(/^(\d+)\s*h(?:\s*(\d+)\s*min)?/i) ?? t.match(/^(\d+):(\d{2})$/);
  if (hm) return Number(hm[1]) + Number(hm[2] ?? 0) / 60;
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
