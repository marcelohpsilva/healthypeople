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
