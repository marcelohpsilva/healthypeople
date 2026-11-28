import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { DISH_BY_ID, DISHES, mealTargets, shoppingList, swapOptions, THEMES, WEEKDAY_SHORT, type MealSlot, type Restriction } from '@hp/core';
import { store } from '../data';
import { useApp, SLOT_LABEL } from '../state/app';
import { Bar, Btn, Sheet, Stars, fmt } from '../components/ui';

export function Week() {
  const app = useApp();
  const w = app.week!;
  const t = THEMES[app.profile!.theme];
  const s = w.summary;
  const [tab, setTab] = useState<'map' | 'shop'>('map');
  const [change, setChange] = useState<{ date: string; slot: MealSlot } | null>(null);
  const [checks, setChecks] = useState<string[]>([]);

  useEffect(() => {
    store.shoppingChecks(w.start).then(setChecks);
  }, [w.start]);

  const dayStatus = (d: string) => {
    const logs = w.logs.filter((l) => l.date === d);
    if (d > app.today || d < w.phaseStart) return 'future';
    if (logs.length === 4) return logs.some((l) => l.status === 'slipped') ? 'slip' : 'done';
    return d === app.today ? 'today' : logs.length ? 'partial' : 'missed';
  };

  const list = useMemo(() => {
    const plan = w.plan.map((p) => ({ date: p.date, slot: p.slot, dishId: p.dishId, leftoverOf: p.leftoverOf ?? undefined, free: p.isFree }));
    const members = app.people.map((p) => ({ id: p.id, mealKcal: mealTargets(p.kcalPerDay ?? 2000) as Record<string, number> }));
    return shoppingList(plan, DISHES, members);
  }, [w.plan, app.people]);

  const restr = [...new Set(app.people.flatMap((p) => p.restrictions ?? []))] as Restriction[];

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="font-display">Mapa da {t.phase.toLowerCase()}</div>
          <Stars n={s.starsProjected} words={app.profile!.theme === 'games' ? t.star : undefined} />
        </div>
        <div className="relative flex items-center justify-between">
          <div className="track absolute left-4 right-4 top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-60" />
          {w.days.map((d, i) => {
            const st = dayStatus(d);
            const bg = { done: 'var(--good)', slip: 'var(--warn)', partial: 'var(--warn)', missed: 'var(--bad)', today: 'var(--accent)', future: 'var(--bg2)' }[st];
            return (
              <motion.div key={d} className="relative z-10 flex flex-col items-center gap-1" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05 }}>
                <motion.div
                  className={`grid place-items-center rounded-full border-2 border-line text-xs font-bold ${i === 6 ? 'h-11 w-11' : 'h-8 w-8'}`}
                  style={{ background: bg }}
                  animate={st === 'today' ? { scale: [1, 1.15, 1] } : {}}
                  transition={{ repeat: Infinity, duration: 1.4 }}
                >
                  {i === 6 ? (app.profile!.theme === 'arcade' ? '👾' : '🏆') : st === 'done' ? '✓' : ''}
                </motion.div>
                <span className="text-[10px] text-mute">{WEEKDAY_SHORT[i]}</span>
              </motion.div>
            );
          })}
        </div>
        <div className="mt-2 text-center text-xs text-mute">{t.phaseBoss}</div>
      </section>

      <section className="card p-4 text-sm">
        <div className="mb-2 flex justify-between">
          <span>Orçamento</span>
          <b>{fmt(s.budget)} kcal</b>
        </div>
        <Bar value={s.spent / s.budget} color={s.projected <= s.budget * 1.05 ? 'var(--good)' : 'var(--bad)'} />
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <Stat label="Consumido" value={fmt(s.spent)} />
          <Stat label="Previsto" value={fmt(s.projected)} />
          <Stat label="Saldo" value={`${s.budget - s.projected >= 0 ? '+' : ''}${fmt(s.budget - s.projected)}`} good={s.budget - s.projected >= 0} />
        </div>
        <p className="mt-2 text-xs text-mute">
          1 {t.starWord.slice(0, -1)} se fechar até 5% acima · 2 com a meta de exercício · 3 com força e sono.
        </p>
      </section>

      <div className="flex gap-2">
        <Btn variant={tab === 'map' ? 'primary' : 'soft'} className="flex-1" onClick={() => setTab('map')}>
          Cardápio
        </Btn>
        <Btn variant={tab === 'shop' ? 'primary' : 'soft'} className="flex-1" onClick={() => setTab('shop')}>
          Compras
        </Btn>
      </div>

      {tab === 'map' ? (
        w.days.map((d, i) => (
          <section key={d} className="card p-3 text-sm">
            <div className="font-display mb-2 text-xs text-accent">
              {WEEKDAY_SHORT[i]} {d.slice(8)}/{d.slice(5, 7)}
            </div>
            {(['lunch', 'dinner'] as MealSlot[]).map((slot) => {
              const p = w.plan.find((x) => x.date === d && x.slot === slot);
              const dish = p?.dishId ? DISH_BY_ID.get(p.dishId) : null;
              return (
                <div key={slot} className="flex items-center justify-between gap-2 py-1">
                  <div>
                    <span className="text-mute">{SLOT_LABEL[slot]}: </span>
                    {p?.isFree ? 'Refeição livre' : p?.leftoverOf ? `Marmita: ${dish?.name}` : dish?.name ?? '—'}
                  </div>
                  {!p?.leftoverOf && d >= app.today && (
                    <button className="shrink-0 text-xs text-accent" onClick={() => setChange({ date: d, slot })}>
                      trocar
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        ))
      ) : (
        <section className="card p-3 text-sm">
          <p className="mb-2 text-xs text-mute">Lista da casa para a semana, já com as porções de todos e as marmitas.</p>
          {list.map((it) => {
            const key = `${it.item}|${it.unit}`;
            const on = checks.includes(key);
            return (
              <label key={key} className="flex items-start gap-3 border-b border-line py-2 last:border-0">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 accent-[var(--accent)]"
                  checked={on}
                  onChange={async () => {
                    setChecks((c) => (on ? c.filter((x) => x !== key) : [...c, key]));
                    await store.setShoppingCheck(w.start, key, !on);
                  }}
                />
                <span className={on ? 'text-mute line-through' : ''}>
                  <b>{it.item}</b> — {it.qty ? `${it.qty.toLocaleString('pt-BR')} ${it.unit}` : it.unit}
                  {it.bc && <span className="block text-xs text-mute">em BC: {it.bc}</span>}
                </span>
              </label>
            );
          })}
        </section>
      )}

      <Sheet open={!!change} onClose={() => setChange(null)} title="Trocar prato">
        <div className="flex flex-col gap-2">
          {change &&
            (() => {
              const p = w.plan.find((x) => x.date === change.date && x.slot === change.slot);
              const base = p?.dishId ? DISH_BY_ID.get(p.dishId) : DISHES.find((d) => d.slot === 'main')!;
              const opts = [...swapOptions(base!, DISHES, restr), ...DISHES.filter((d) => d.slot === 'main' && !restr.some((r) => d.contains.includes(r)))].filter((d, i, a) => a.findIndex((x) => x.id === d.id) === i && d.id !== base?.id).slice(0, 12);
              return opts.map((d) => (
                <Btn key={d.id} variant="soft" className="text-left text-sm" onClick={async () => {
                  setChange(null);
                  await app.swapPlannedDish(change.date, change.slot, d.id);
                }}>
                  {d.name}
                  {d.hasLegumes && <span className="ml-1 text-xs text-good">· leguminosa</span>}
                </Btn>
              ));
            })()}
          <p className="text-xs text-mute">A troca vale para a casa inteira. Se o jantar rende marmita, ela acompanha.</p>
        </div>
      </Sheet>
    </div>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="rounded-[var(--radius)] bg-bg2 p-2">
      <div className={`font-bold ${good === undefined ? '' : good ? 'text-good' : 'text-bad'}`}>{value}</div>
      <div className="text-xs text-mute">{label}</div>
    </div>
  );
}
