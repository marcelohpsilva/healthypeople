import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dailyMinutes, dayIndex, remainingPace, syncIsStale, WEEKDAY_SHORT, type HealthSample } from '@hp/core';
import { store, type WeekRow } from '../data';
import { useApp } from '../state/app';
import { Bar, Btn, Choice, Field, Ring, Sheet, inputCls, fmt } from '../components/ui';
import { BarChart, LineChart } from '../components/charts';
import { flyCoins } from '../lib/fx';

export function Exercise() {
  const app = useApp();
  const w = app.week!;
  const s = w.summary;
  const g = app.profile!.activityGoals;
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [weeks, setWeeks] = useState<WeekRow[]>([]);
  const nav = useNavigate();
  const goal = s.aerobicGoal + s.bonusMinutes;
  const done = s.activity.aerobicMinutes;
  const daysLeft = 7 - dayIndex(app.today);
  const pace = remainingPace(done, goal, daysLeft);

  useEffect(() => {
    store.ingestStatus().then(setLastSync).catch(() => setLastSync(null));
    store.listWeeks().then(setWeeks);
  }, [w.row]);

  const samples: HealthSample[] = w.health.map((h) => ({ date: h.date, kind: h.kind, value: h.value, source: h.source, workoutKind: h.workoutKind ?? undefined, intensity: h.intensity ?? undefined }));
  const daily = dailyMinutes(samples, w.days);
  const stale = syncIsStale(lastSync);
  const workouts = w.health.filter((h) => h.kind === 'workout').sort((a, b) => b.date.localeCompare(a.date));
  const history = weeks.slice(-8);
  const hit = history.filter((x) => x.aerobicMinutes >= x.aerobicGoal + x.bonusMinutes).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Destaque: feito x meta */}
      <section className="card flex flex-col items-center gap-3 p-5">
        <div className="font-display text-xs text-mute">Exercício da semana</div>
        <Ring value={pace.pct} size={180} stroke={16}>
          <div>
            <motion.div key={done} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="text-5xl font-extrabold leading-none">
              {done}
            </motion.div>
            <div className="mt-1 text-sm text-mute">de {goal} min</div>
            <div className="text-lg font-bold">{Math.round(pace.pct * 100)}%</div>
          </div>
        </Ring>
        <div className="text-center text-sm">
          {pace.left === 0 ? (
            <span className="font-semibold text-good">✓ Meta da semana batida{done > goal ? ` (+${done - goal} min)` : ''}!</span>
          ) : (
            <>
              Faltam <b>{pace.left} min</b> · cerca de <b>{pace.perDay} min por dia</b> até domingo
            </>
          )}
          <div className="text-xs text-mute">
            Meta {s.aerobicGoal} min{s.aerobicGoal < g.aerobicMinutes ? ' (rampa de início)' : ''}
            {s.bonusMinutes > 0 && ` + ${s.bonusMinutes} min bônus das escapulidas`}
          </div>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 text-center">
          <Tile label="Força" value={`${s.activity.strengthSessions}/${g.strengthSessions}`} ok={s.activity.strengthSessions >= g.strengthSessions} />
          <Tile label="Dias 7 mil passos" value={`${s.activity.daysAboveSteps}`} ok={s.activity.daysAboveSteps >= 5} />
          <Tile label={`Noites ${g.sleepHours} h+`} value={`${s.activity.sleepNightsOk}/${g.sleepNights}`} ok={s.activity.sleepNightsOk >= g.sleepNights} />
        </div>
        <Btn className="w-full" onClick={() => setOpen(true)}>+ Lançar treino à mão</Btn>
      </section>

      <section className="card p-4">
        <div className="mb-1 font-semibold">Dia a dia</div>
        <BarChart
          ariaLabel="Minutos de exercício por dia da semana"
          unit="min"
          targetLine={Math.round(goal / 7)}
          targetLabel="ritmo"
          selectedKey={app.today}
          data={daily.map((d, i) => ({ key: d.date, label: WEEKDAY_SHORT[i], value: d.minutes, muted: d.date > app.today }))}
        />
        <p className="mt-1 text-xs text-mute">A linha tracejada é o ritmo que fecha a meta ({Math.round(goal / 7)} min por dia). A meta é semanal: um dia fraco não quebra nada.</p>
      </section>

      <section className="card p-4">
        <div className="mb-1 flex items-baseline justify-between">
          <div className="font-semibold">Evolução</div>
          {history.length > 0 && (
            <div className="text-xs text-mute">
              meta batida em <b className="text-ink">{hit} de {history.length}</b> semanas
            </div>
          )}
        </div>
        {history.length < 2 ? (
          <p className="text-sm text-mute">A evolução aparece a partir da 2ª semana. Cada barra vai ser uma semana, com a meta dela marcada.</p>
        ) : (
          <BarChart
            ariaLabel="Minutos de exercício por semana comparados com a meta"
            unit="min"
            selectedKey={history.at(-1)!.weekStart}
            data={history.map((x) => ({
              key: x.weekStart,
              label: `${x.weekStart.slice(8)}/${x.weekStart.slice(5, 7)}`,
              value: x.aerobicMinutes,
              target: x.aerobicGoal + x.bonusMinutes,
              note: `${x.strengthSessions} treino${x.strengthSessions === 1 ? '' : 's'} de força · ${x.stars}★`,
            }))}
          />
        )}
        <div className="mt-4 mb-1 flex items-baseline justify-between">
          <div className="font-semibold">Peso</div>
          {app.profile!.progressPct != null && <div className="text-xs text-mute"><b className="text-ink">{app.profile!.progressPct.toLocaleString('pt-BR')}%</b> do caminho até a meta</div>}
        </div>
        {app.profile!.progressPct != null && <Bar value={app.profile!.progressPct / 100} height={10} color="var(--chart)" label="Progresso até a meta de peso" />}
        <div className="mt-2">
          <LineChart
            ariaLabel="Peso ao longo do tempo"
            unit="kg"
            target={app.profile!.targetWeightKg}
            data={app.weighIns.slice(-16).map((x) => ({ key: x.date, label: `${x.date.slice(8)}/${x.date.slice(5, 7)}`, value: x.weightKg }))}
          />
        </div>
        <p className="text-xs text-mute">Só você vê seu peso. Toque ou arraste no gráfico para ver cada pesagem.</p>
      </section>

      <section className={`card p-4 text-sm ${stale ? 'ring-2 ring-[var(--warn)]' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold">Apple Watch</div>
            {store.mode === 'local' ? (
              <div className="text-mute">A ponte do Watch liga quando o servidor (Supabase) estiver configurado. Até lá, lance os treinos à mão.</div>
            ) : lastSync ? (
              <div className="text-mute">Última sincronização: {new Date(lastSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>
            ) : (
              <div className="text-mute">Ainda não configurado. Leva uns 5 minutos.</div>
            )}
            {stale && lastSync && <div className="text-warn">Mais de 2 dias sem dados. Abra o atalho para sincronizar.</div>}
          </div>
          {/* Só chama o atalho depois que ele já mandou dados uma vez: antes disso o iPhone diria que ele não existe. */}
          {store.mode === 'supabase' &&
            (lastSync ? (
              <a href="shortcuts://run-shortcut?name=Sincronizar%20Sa%C3%BAde" className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius)] border-2 border-line bg-bg2 px-3 font-semibold">
                Sincronizar
              </a>
            ) : (
              <button onClick={() => nav('/perfil?watch=1')} className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius)] bg-accent px-3 font-bold text-on-accent">
                Configurar
              </button>
            ))}
        </div>
      </section>

      {workouts.length > 0 && (
        <section className="card p-4 text-sm">
          <div className="mb-2 font-semibold">Treinos da semana</div>
          {workouts.map((x, i) => (
            <div key={i} className="flex justify-between border-b border-line py-1.5 last:border-0">
              <span>
                {x.workoutName ?? (x.workoutKind === 'strength' ? 'Força' : 'Aeróbico')} · {x.source === 'watch' ? 'Watch' : 'à mão'}
              </span>
              <span className="text-mute">
                {x.date.slice(8)}/{x.date.slice(5, 7)} · {x.value} min
              </span>
            </div>
          ))}
        </section>
      )}

      <WorkoutSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function Tile({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="rounded-[var(--radius)] bg-bg2 p-2">
      <div className="text-lg font-extrabold">
        {value} {ok && <span className="text-sm text-good" aria-label="meta cumprida">✓</span>}
      </div>
      <div className="text-xs leading-tight text-mute">{label}</div>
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
          Salvar treino ({fmt(Math.floor(Number(minutes || 0) / 15) * 5)} moedas)
        </Btn>
      </div>
    </Sheet>
  );
}
