import { describe, expect, it } from 'vitest';
import { parsePayload, toNumber } from '../../../supabase/functions/health-ingest/parse.ts';

describe('ponte do Atalhos', () => {
  it('números em formatos do iPhone', () => {
    expect(toNumber('1.234')).toBe(1.234);
    expect(toNumber('1.234,5')).toBe(1234.5);
    expect(toNumber('34 min')).toBe(34);
    expect(toNumber('7 h 30 min')).toBe(7.5);
    expect(toNumber('7:30')).toBe(7.5);
  });
  it('listas em texto, sono somado e treinos classificados', () => {
    const { rows, errors } = parsePayload({
      exercise_minutes_values: '34\n12',
      exercise_minutes_dates: '2026-11-27T00:00:00-08:00\n2026-11-28T00:00:00-08:00',
      steps_values: ['8123', '4000'],
      steps_dates: ['2026-11-27', '2026-11-28'],
      sleep_hours_values: '3.5\n3.8',
      sleep_hours_dates: '2026-11-28T03:00:00-08:00\n2026-11-28T07:00:00-08:00',
      workout_types: 'Traditional Strength Training\nOutdoor Walk',
      workout_minutes: '45\n1800',
      workout_starts: '2026-11-27T18:00:00-08:00\n2026-11-28T08:00:00-08:00',
    });
    expect(errors).toEqual([]);
    expect(rows.find((r) => r.kind === 'sleep_hours')!.value).toBeCloseTo(7.3);
    expect(rows.filter((r) => r.kind === 'steps')).toHaveLength(2);
    const w = rows.filter((r) => r.kind === 'workout');
    expect(w[0].workout_kind).toBe('strength');
    expect(w[1].workout_kind).toBe('aerobic');
    expect(w[1].value).toBe(30);
  });
  it('avisa listas desencontradas', () => {
    expect(parsePayload({ steps_values: '1\n2', steps_dates: '2026-11-27' }).errors).toHaveLength(1);
  });
});

describe('formato simples do atalho (data;valor)', () => {
  it('uma linha por dia, com unidades em inglês', () => {
    const { rows, errors } = parsePayload({
      exercise_minutes: '2026-11-26;11 min\n2026-11-27;12 min\n2026-11-28;66 min',
      steps: '2026-11-27;8,123 steps\n2026-11-28;4000',
      active_energy: '2026-11-28;512 kcal',
      sleep_hours: '2026-11-28;7 hr 20 min',
      workouts: '2026-11-28T06:10:00-08:00;Traditional Strength Training;45 min',
    });
    expect(errors).toEqual([]);
    expect(rows.filter((r) => r.kind === 'exercise_minutes').map((r) => r.value)).toEqual([11, 12, 66]);
    expect(rows.find((r) => r.kind === 'steps' && r.date === '2026-11-27')!.value).toBe(8123);
    expect(rows.find((r) => r.kind === 'sleep_hours')!.value).toBeCloseTo(7.33, 1);
    const w = rows.find((r) => r.kind === 'workout')!;
    expect(w.workout_kind).toBe('strength');
    expect(w.value).toBe(45);
  });
});

describe('sono com estágio', () => {
  it('soma só os trechos dormindo', () => {
    const { rows } = parsePayload({
      sleep_hours: '2026-11-28; 8 hr; In Bed\n2026-11-28; 3 hr 30 min; Core\n2026-11-28; 1 hr; Deep\n2026-11-28; 1 hr 10 min; REM\n2026-11-28; 20 min; REM\n2026-11-28; 15 min; Awake',
    });
    expect(rows.find((r) => r.kind === 'sleep_hours')!.value).toBe(6);
  });
});

import { readFileSync } from 'node:fs';
import { durationHours } from '../../../supabase/functions/health-ingest/parse.ts';
describe('sono real do Atalhos (iOS atual, duração em cronômetro)', () => {
  it('durações', () => {
    expect(durationHours('3:00')).toBeCloseTo(3 / 60);
    expect(durationHours('1:04:32')).toBeCloseTo(1 + 4 / 60 + 32 / 3600);
    expect(durationHours('30')).toBeCloseTo(30 / 3600);
    expect(durationHours('7 hr 20 min')).toBeCloseTo(7 + 1 / 3);
    expect(durationHours('20 min')).toBeCloseTo(1 / 3);
  });
  it('noites com horas plausíveis', () => {
    const txt = readFileSync(new URL('./fixtures/sono-atalho.txt', import.meta.url), 'utf8');
    const { rows, errors } = parsePayload({ sleep_hours: txt });
    expect(errors).toEqual([]);
    const byDay = Object.fromEntries(rows.map((r) => [r.date, r.value]));
    console.log('horas de sono por noite:', byDay);
    for (const h of Object.values(byDay)) expect(h).toBeGreaterThan(3), expect(h).toBeLessThan(11);
  });
});
