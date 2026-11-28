import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { compensationOptions, DISHES, excessToGrams, KCAL_FLOOR, MAX_REBALANCE_PER_DAY, macrosFor, rebalance, type SlipAction } from '@hp/core';
import { store, AiUnavailable, type DishEstimate } from '../data';
import { dishPhotoBase64 } from '../avatar/face';
import { Btn, Sheet, inputCls, fmt } from '../components/ui';
import { useApp, currentWeight, type MealView } from '../state/app';

type Est = { name: string; low: number; high: number; protein: number; carbs: number; fat: number; notes?: string };

export function SlipSheet({ meal, onClose, onDone }: { meal: MealView | null; onClose: () => void; onDone: (coins: number) => void }) {
  const app = useApp();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ url: string; data: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [est, setEst] = useState<Est | null>(null);
  const [kcal, setKcal] = useState(0);
  const [manual, setManual] = useState(false);
  const [query, setQuery] = useState('');
  const [tip, setTip] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const reset = () => {
    setText(''); setPhoto(null); setEst(null); setErr(null); setManual(false); setQuery(''); setTip(null); setResult(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const ask = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r: DishEstimate = await store.estimateDish({ image: photo?.data, mime: photo?.mime, text });
      const e = { name: r.name, low: r.kcal_low, high: r.kcal_high, protein: r.protein_g, carbs: r.carbs_g, fat: r.fat_g, notes: r.notes };
      setEst(e);
      setKcal(Math.round((e.low + e.high) / 2));
    } catch (e) {
      setErr(e instanceof AiUnavailable ? 'A IA não está disponível agora. Busque um prato parecido ou digite as kcal.' : (e as Error).message);
      setManual(true);
    } finally {
      setBusy(false);
    }
  };

  const weight = currentWeight(app.profile, app.weighIns);
  const excess = meal ? Math.max(0, kcal - meal.kcal) : 0;
  const remaining = useMemo(() => {
    if (!meal || !app.week || !app.targets) return null;
    const days = app.week.days.filter((d) => d > meal.date).map((d) => ({
      date: d, targetKcal: app.targets!.kcalPerDay,
      reduction: app.week!.adjustments.filter((a) => a.date === d).reduce((a, b) => a + b.kcal, 0),
    }));
    return rebalance(excess, days, KCAL_FLOOR[app.profile?.sex ?? 'female']);
  }, [meal, app.week, app.targets, app.profile, excess]);
  const perDay = remaining?.reductions.length ? Math.round(remaining.reductions.reduce((a, b) => a + b.kcal, 0) / remaining.reductions.length) : 0;

  const save = async (action: SlipAction) => {
    if (!meal || !est) return;
    setBusy(true);
    const f = kcal / ((est.low + est.high) / 2 || 1);
    const r = await app.logSlip({
      date: meal.date, slot: meal.slot, low: est.low, high: est.high, kcal,
      macros: { protein: Math.round(est.protein * f), carbs: Math.round(est.carbs * f), fat: Math.round(est.fat * f) },
      description: [est.name, text].filter(Boolean).join(' · ').slice(0, 200), action,
    });
    onDone(r.coins);
    setBusy(false);
    if (action === 'rebalance' && r.perDay > 0) {
      const dishes = app.week!.plan.filter((p) => p.date > meal.date && p.dishId).map((p) => DISHES.find((d) => d.id === p.dishId)?.name ?? '');
      store.rebalanceTip(r.perDay, [...new Set(dishes)]).then(setTip);
    }
    setResult(
      action === 'rebalance'
        ? r.perDay > 0
          ? `Pronto! Os próximos dias ficam cerca de ${fmt(r.perDay)} kcal mais leves.${r.leftover > 0 ? ` ${fmt(r.leftover)} kcal não couberam e ficam como saldo negativo da fase.` : ''}`
          : excess > 0
            ? `Não há mais dias nesta fase para rebalancear. ${fmt(excess)} kcal ficam como saldo negativo.`
            : 'Registrado! Ficou dentro do planejado.'
        : `Registrado! Os minutos bônus entraram na meta de exercício da semana.`,
    );
  };

  const matches = query.length >= 2 ? DISHES.filter((d) => d.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : [];

  return (
    <Sheet open={!!meal} onClose={close} title="Escapuli 🍕">
      {result ? (
        <div className="flex flex-col gap-3 text-sm">
          <p>{result}</p>
          {tip && <p className="rounded-[var(--radius)] bg-bg2 p-3">💡 {tip}</p>}
          <p className="text-xs text-mute">Registrar com honestidade também vale moedas. Bora seguir!</p>
          <Btn onClick={close}>Fechar</Btn>
        </div>
      ) : !est ? (
        <div className="flex flex-col gap-3">
          <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const b = await dishPhotoBase64(f);
            setPhoto({ ...b, url: `data:${b.mime};base64,${b.data}` });
          }} />
          <button onClick={() => file.current?.click()} className="grid h-40 place-items-center overflow-hidden rounded-[var(--radius)] border-2 border-dashed border-line bg-bg2">
            {photo ? <img src={photo.url} alt="Foto do prato" className="h-full w-full object-cover" /> : <span className="text-mute">📷 Tirar foto do prato</span>}
          </button>
          <input className={inputCls} placeholder="Uma linha: ex. 2 fatias de pizza de calabresa" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
          <Btn onClick={ask} disabled={busy || (!photo && !text.trim())}>{busy ? 'Estimando…' : 'Estimar com IA'}</Btn>
          <button className="text-sm text-accent underline" onClick={() => setManual(!manual)}>Sem IA: buscar na biblioteca ou digitar</button>
          {err && <p className="text-sm text-warn">{err}</p>}
          {manual && (
            <div className="flex flex-col gap-2 rounded-[var(--radius)] bg-bg2 p-3">
              <input className={inputCls} placeholder="Buscar prato parecido" value={query} onChange={(e) => setQuery(e.target.value)} />
              {matches.map((d) => {
                const g = meal ? Math.round(((meal.kcal * 1.5) / d.per100g.kcal) * 100) : 300;
                const m = macrosFor(d, g);
                return (
                  <Btn key={d.id} variant="soft" className="text-left text-sm" onClick={() => {
                    setEst({ name: d.name, low: Math.round(m.kcal * 0.85), high: Math.round(m.kcal * 1.15), protein: m.protein, carbs: m.carbs, fat: m.fat });
                    setKcal(m.kcal);
                  }}>
                    {d.name} <span className="text-mute">≈ {m.kcal} kcal (porção grande)</span>
                  </Btn>
                );
              })}
              <div className="flex gap-2">
                <input className={inputCls} inputMode="numeric" placeholder="ou digite as kcal" id="manual-kcal" />
                <Btn variant="soft" onClick={() => {
                  const v = Number((document.getElementById('manual-kcal') as HTMLInputElement).value);
                  if (v > 0) {
                    setEst({ name: text || 'Refeição fora', low: Math.round(v * 0.85), high: Math.round(v * 1.15), protein: Math.round((v * 0.18) / 4), carbs: Math.round((v * 0.45) / 4), fat: Math.round((v * 0.37) / 9) });
                    setKcal(v);
                  }
                }}>OK</Btn>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4 text-sm">
          <div>
            <div className="text-lg font-bold">{est.name}</div>
            <div className="text-mute">
              Estimativa: {fmt(est.low)} a {fmt(est.high)} kcal · P {est.protein} g · C {est.carbs} g · G {est.fat} g
            </div>
            {est.notes && <div className="mt-1 text-xs text-mute">{est.notes}</div>}
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <span>Ajuste a porção</span>
              <b>{fmt(kcal)} kcal</b>
            </div>
            <input type="range" className="w-full accent-[var(--accent)]" min={Math.round(est.low * 0.5)} max={Math.round(est.high * 1.5)} step={10} value={kcal} onChange={(e) => setKcal(Number(e.target.value))} />
          </div>
          <motion.div key={excess} initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="rounded-[var(--radius)] bg-bg2 p-3">
            {excess > 0 ? (
              <>
                Passou <b>{fmt(excess)} kcal</b> do planejado ({fmt(meal!.kcal)}).
                <div className="text-xs text-mute">Curiosidade: ≈ {excessToGrams(excess)} g de gordura (aproximação de 7.700 kcal por kg).</div>
              </>
            ) : (
              <>Ficou dentro do planejado. 👏</>
            )}
          </motion.div>
          <div className="grid gap-2">
            <Btn onClick={() => save('rebalance')} disabled={busy} className="!flex-col !items-start !gap-0.5 py-3 text-left">
              Rebalancear
              <div className="text-xs font-normal opacity-90">
                {excess > 0 ? (remaining?.reductions.length ? `−${fmt(perDay)} kcal/dia ${remaining.reductions.length === 1 ? 'amanhã' : `nos próximos ${remaining.reductions.length} dias`} (máx. ${MAX_REBALANCE_PER_DAY})${remaining.leftover ? `; ${fmt(remaining.leftover)} ficam de saldo` : ''}` : 'Fim da fase: o excesso fica de saldo negativo') : 'Nada a ajustar'}
              </div>
            </Btn>
            <Btn variant="soft" onClick={() => save('compensate')} disabled={busy || excess === 0} className="!flex-col !items-start !gap-0.5 py-3 text-left">
              Compensar
              <div className="text-xs font-normal text-mute">
                {compensationOptions(excess, weight).map((o) => `${o.label}: ${o.minutes} min`).join(' · ')}
              </div>
            </Btn>
          </div>
          <button className="text-xs text-mute underline" onClick={() => setEst(null)}>voltar</button>
        </div>
      )}
    </Sheet>
  );
}
