import { useEffect, useState } from 'react';
import { syncIsStale } from '@hp/core';
import { store } from '../data';
import { useApp } from '../state/app';
import { Bar, Btn, Choice, Field, Ring, Sheet, inputCls, fmt } from '../components/ui';
import { flyCoins } from '../lib/fx';

export function Exercise() {
  const app = useApp();
  const s = app.week!.summary;
  const g = app.profile!.activityGoals;
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const goal = s.aerobicGoal + s.bonusMinutes;

  useEffect(() => {
    store.ingestStatus().then(setLastSync).catch(() => setLastSync(null));
  }, []);

  const stale = syncIsStale(lastSync);
  const workouts = app.week!.health.filter((h) => h.kind === 'workout').sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col items-center gap-2 p-5">
        <Ring value={s.activity.aerobicMinutes / goal} size={150} stroke={14}>
          <div>
            <div className="text-3xl font-extrabold">{s.activity.aerobicMinutes}</div>
            <div className="text-xs text-mute">de {goal} min</div>
          </div>
        </Ring>
        <div className="text-sm text-mute">
          Meta {s.aerobicGoal} min{s.aerobicGoal < g.aerobicMinutes ? ' (rampa de início)' : ''}
          {s.bonusMinutes > 0 && ` + ${s.bonusMinutes} min bônus das escapulidas`}
        </div>
      </section>

      <section className="card grid grid-cols-1 gap-3 p-4 text-sm">
        <Row label="Treinos de força" value={`${s.activity.strengthSessions}/${g.strengthSessions}`} v={s.activity.strengthSessions / g.strengthSessions} />
        <Row label={`Dias com ${fmt(g.stepsPerDay)}+ passos`} value={`${s.activity.daysAboveSteps}/7 · média ${fmt(s.activity.avgSteps)}`} v={s.activity.daysAboveSteps / 7} />
        <Row label={`Noites com ${g.sleepHours} h+ de sono`} value={`${s.activity.sleepNightsOk}/${g.sleepNights}`} v={s.activity.sleepNightsOk / g.sleepNights} />
      </section>

      <section className={`card p-4 text-sm ${stale ? 'ring-2 ring-[var(--warn)]' : ''}`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold">Apple Watch</div>
            <div className="text-mute">{lastSync ? `Última sincronização: ${new Date(lastSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Ainda não sincronizado'}</div>
            {stale && lastSync && <div className="text-warn">Mais de 2 dias sem dados. Abra o atalho para sincronizar.</div>}
          </div>
          <a href="shortcuts://run-shortcut?name=Sincronizar%20Sa%C3%BAde" className="rounded-[var(--radius)] bg-bg2 px-3 py-2 font-semibold">
            Sincronizar agora
          </a>
        </div>
      </section>

      <Btn onClick={() => setOpen(true)}>+ Lançar treino à mão</Btn>

      {workouts.length > 0 && (
        <section className="card p-4 text-sm">
          <div className="mb-2 font-semibold">Treinos da semana</div>
          {workouts.map((w, i) => (
            <div key={i} className="flex justify-between border-b border-line py-1.5 last:border-0">
              <span>
                {w.workoutName ?? (w.workoutKind === 'strength' ? 'Força' : 'Aeróbico')} · {w.source === 'watch' ? '⌚' : '✍️'}
              </span>
              <span className="text-mute">
                {w.date.slice(8)}/{w.date.slice(5, 7)} · {w.value} min
              </span>
            </div>
          ))}
        </section>
      )}

      <WorkoutSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function Row({ label, value, v }: { label: string; value: string; v: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between">
        <span>{label}</span>
        <b>{value}</b>
      </div>
      <Bar value={v} height={10} />
    </div>
  );
}

function WorkoutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [kind, setKind] = useState<'aerobic' | 'strength'>('aerobic');
  const [intensity, setIntensity] = useState<'moderate' | 'vigorous'>('moderate');
  const [minutes, setMinutes] = useState('30');
  const [name, setName] = useState('');
  const [date, setDate] = useState(app.today);
  return (
    <Sheet open={open} onClose={onClose} title="Lançar treino">
      <div className="flex flex-col gap-3">
        <Field label="Tipo">
          <Choice value={kind} onChange={setKind} options={[{ value: 'aerobic', label: 'Aeróbico', hint: 'Caminhada, corrida, bike' }, { value: 'strength', label: 'Força', hint: 'Musculação, funcional' }]} />
        </Field>
        <Field label="Intensidade" hint="Vigoroso conta em dobro (75 min vigorosos = 150 moderados).">
          <Choice value={intensity} onChange={setIntensity} options={[{ value: 'moderate', label: 'Moderada' }, { value: 'vigorous', label: 'Vigorosa' }]} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duração (min)">
            <input className={inputCls} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Dia">
            <input type="date" className={inputCls} value={date} min={app.week!.start} max={app.today} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Nome (opcional)">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Academia" />
        </Field>
        <Btn
          disabled={!Number(minutes)}
          onClick={async () => {
            const coins = await app.addWorkout({ date, minutes: Number(minutes), kind, intensity, name: name || (kind === 'strength' ? 'Força' : 'Aeróbico') });
            flyCoins(coins);
            onClose();
          }}
        >
          Salvar treino
        </Btn>
      </div>
    </Sheet>
  );
}
