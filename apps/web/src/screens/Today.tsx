import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { DISHES, formatMeasure, swapOptions, THEMES, WEEKDAY_LONG, dayIndex, dailyMinutes, remainingPace, type Dish, type MealSlot } from '@hp/core';
import { useNavigate } from 'react-router-dom';
import { useApp, SLOT_LABEL, type MealView } from '../state/app';
import { Avatar, type Mood } from '../components/Avatar';
import { Btn, Ring, Sheet, Stars, fmt } from '../components/ui';
import { Icon, type IconName } from '../components/icons';
import { flyCoins, beep } from '../lib/fx';
import { SlipSheet } from './SlipSheet';
import { RecipeSheet } from './RecipeSheet';

export function Today() {
  const app = useApp();
  const p = app.profile!;
  const t = THEMES[p.theme];
  const [mood, setMood] = useState<Mood>('idle');
  const [recipe, setRecipe] = useState<MealView | null>(null);
  const [swap, setSwap] = useState<MealView | null>(null);
  const [slip, setSlip] = useState<MealView | null>(null);
  const meals = app.meals(app.today);
  const s = app.week!.summary;
  const saldo = s.budget - s.projected;
  const exGoal = s.aerobicGoal + s.bonusMinutes;
  const ex = s.activity.aerobicMinutes / (exGoal || 1);
  const pace = remainingPace(s.activity.aerobicMinutes, exGoal, 7 - dayIndex(app.today));
  const todayMin = dailyMinutes(app.week!.health.map((h) => ({ date: h.date, kind: h.kind, value: h.value, source: h.source, workoutKind: h.workoutKind ?? undefined, intensity: h.intensity ?? undefined })), [app.today])[0].minutes;
  const nav = useNavigate();
  const done = meals.filter((m) => m.log).length;

  const react = (m: Mood) => {
    setMood(m);
    setTimeout(() => setMood('idle'), 1600);
  };

  const mark = async (m: MealView, status: 'followed' | 'swapped', e: React.MouseEvent, swapId?: string) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const coins = await app.markMeal(m.date, m.slot, status, swapId);
    flyCoins(coins, { x: r.left + r.width / 2, y: r.top });
    react('cheer');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Palco: o avatar em cena, o dia e o placar previsto da fase */}
      <section className="card relative overflow-hidden">
        <div className="flex items-end gap-2 px-4 pt-3">
          <div className="relative z-10 -mb-1 shrink-0">
            <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} equipped={p.equipped} mood={mood} size={104} enabled={p.avatarEnabled} />
          </div>
          <div className="min-w-0 flex-1 pb-4">
            <div className="eyebrow">{WEEKDAY_LONG[dayIndex(app.today)]}</div>
            <div className="font-display text-xl leading-tight">
              {done === 4 ? 'Dia completo!' : `Missões ${done}/4`}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Stars n={s.starsProjected} size={18} words={p.theme === 'games' ? t.star : undefined} />
              <span className="text-xs text-mute">previsto no domingo</span>
            </div>
            <div className={`mt-1 text-sm font-semibold ${saldo >= 0 ? 'text-good' : 'text-bad'}`}>
              {saldo === 0 ? `${t.phase} no planejado` : saldo > 0 ? `Sobram ${fmt(saldo)} kcal na ${t.phase.toLowerCase()}` : `${fmt(-saldo)} kcal acima na ${t.phase.toLowerCase()}`}
            </div>
          </div>
        </div>
        {/* chão do palco: pista (jogos) ou grade neon (fliperama) */}
        <div className="track h-2.5 w-full opacity-90" aria-hidden />
      </section>

      <motion.button whileTap={{ scale: 0.98 }} onClick={() => nav('/exercicio')} className="card flex items-center gap-4 p-4 text-left" aria-label="Ver exercício da semana">
        <Ring value={ex} size={84} stroke={10}>
          <div>
            <div className="tabular text-xl font-extrabold leading-none">{s.activity.aerobicMinutes}</div>
            <div className="text-xs text-mute">/{exGoal}</div>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Exercício da semana</div>
          {pace.left === 0 ? (
            <div className="text-lg font-bold text-good">Meta batida!</div>
          ) : (
            <div className="text-lg font-bold leading-tight">
              Faltam {pace.left} min
              <div className="text-sm font-normal text-mute">≈ {pace.perDay} min por dia até domingo</div>
            </div>
          )}
          <div className="mt-1.5 flex items-center gap-1.5 text-sm">
            <span className="text-mute">Força</span>
            {Array.from({ length: p.activityGoals.strengthSessions }, (_, i) => (
              <span key={i} className={`grid h-5 w-5 place-items-center rounded-[4px] border-2 ${i < s.activity.strengthSessions ? 'border-good bg-good text-bg' : 'border-field'}`}>
                {i < s.activity.strengthSessions && <Icon name="check" size={12} strokeWidth={3.5} />}
              </span>
            ))}
            {todayMin > 0 && <span className="text-mute">· hoje {todayMin} min</span>}
          </div>
        </div>
        <Icon name="chevron" className="text-mute" />
      </motion.button>

      <div className="flex items-baseline justify-between px-1">
        <h2 className="font-display text-base">Missões do dia</h2>
        <span className="tabular text-sm text-mute">{done}/4</span>
      </div>
      {meals.map((m) => (
        <MealCard key={m.slot} m={m} onMark={mark} onRecipe={() => setRecipe(m)} onSwap={() => setSwap(m)} onSlip={() => setSlip(m)} onUndo={() => app.undoMeal(m.date, m.slot)} />
      ))}

      <RecipeSheet meal={recipe} onClose={() => setRecipe(null)} />
      <SwapSheet
        meal={swap}
        onClose={() => setSwap(null)}
        onPick={async (d, e) => {
          const m = swap!;
          setSwap(null);
          await mark(m, 'swapped', e, d.id);
        }}
      />
      <SlipSheet
        meal={slip}
        onClose={() => setSlip(null)}
        onDone={(coins) => {
          flyCoins(coins);
          react('scared');
        }}
      />
    </div>
  );
}

const STATUS: Record<'followed' | 'swapped' | 'slipped', { icon: IconName; label: string; color: string }> = {
  followed: { icon: 'check', label: 'Segui', color: 'var(--good)' },
  swapped: { icon: 'swap', label: 'Troquei', color: 'var(--accent2)' },
  slipped: { icon: 'slip', label: 'Escapuli', color: 'var(--warn)' },
};

function MealCard({ m, onMark, onRecipe, onSwap, onSlip, onUndo }: {
  m: MealView; onMark: (m: MealView, s: 'followed', e: React.MouseEvent) => void; onRecipe: () => void; onSwap: () => void; onSlip: () => void; onUndo: () => void;
}) {
  const st = m.log ? STATUS[m.log.status] : null;
  return (
    <motion.section layout className="card overflow-hidden">
      <div className="flex gap-3 p-4 pb-3">
        {/* caixa da missão: vazia, ou carimbada com o resultado (ícone + texto, não só cor) */}
        <div
          className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius)] border-2"
          style={st ? { borderColor: st.color, background: `color-mix(in srgb, ${st.color} 18%, transparent)`, color: st.color } : { borderColor: 'var(--field)', borderStyle: 'dashed' }}
        >
          {st ? (
            <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
              <Icon name={st.icon} size={24} strokeWidth={2.75} />
            </motion.span>
          ) : (
            <span className="text-xs font-bold text-mute">{m.kcal}</span>
          )}
        </div>
        <button className="min-w-0 flex-1 text-left" onClick={onRecipe} disabled={m.isFree || !m.dish}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="eyebrow">{SLOT_LABEL[m.slot]}</span>
            <span className="tabular text-xs text-mute">{fmt(m.kcal)} kcal</span>
          </div>
          {m.isFree ? (
            <>
              <div className="text-lg font-bold leading-snug">Refeição livre</div>
              <div className="text-sm text-mute">Já está no orçamento. Não conta como escapulida.</div>
            </>
          ) : m.dish ? (
            <>
              <div className="text-lg font-bold leading-snug">{m.dish.name}</div>
              <div className="text-sm text-mute">
                {m.portion && `${formatMeasure(m.portion)} · ${m.portion.grams} g · ${m.portion.macros.protein} g proteína`}
                {m.leftover && ' · marmita'}
                {m.allergySwap && ' · troca para sua alergia'}
              </div>
              <div className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                Ver receita <Icon name="chevron" size={14} />
              </div>
            </>
          ) : (
            <div className="text-mute">Sem prato planejado.</div>
          )}
        </button>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {st ? (
          <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-between border-t-2 border-line px-4 py-1">
            <span className="text-sm font-semibold" style={{ color: st.color }}>
              {st.label}
              {m.log?.status === 'slipped' && m.log.kcal ? ` · ${fmt(m.log.kcal)} kcal` : ''}
              <span className="ml-2 text-coin">+{m.log!.coins}</span>
            </span>
            <button className="inline-flex min-h-11 items-center gap-1 px-2 text-sm text-mute" onClick={() => (beep('tap'), onUndo())} aria-label={`Desfazer registro do ${SLOT_LABEL[m.slot].toLowerCase()}`}>
              <Icon name="undo" size={16} /> Desfazer
            </button>
          </motion.div>
        ) : (
          <motion.div key="btns" className="grid grid-cols-3 border-t-2 border-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <ActionBtn icon="check" label="Segui" primary onClick={(e) => onMark(m, 'followed', e)} />
            <ActionBtn icon="swap" label="Troquei" onClick={onSwap} disabled={m.isFree || !m.dish} />
            <ActionBtn icon="slip" label="Escapuli" onClick={onSlip} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function ActionBtn({ icon, label, onClick, primary, disabled }: { icon: IconName; label: string; onClick: (e: React.MouseEvent) => void; primary?: boolean; disabled?: boolean }) {
  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      disabled={disabled}
      onClick={(e) => (beep('tap'), onClick(e))}
      className={`flex min-h-12 items-center justify-center gap-1.5 border-l-2 border-line text-sm font-semibold first:border-l-0 disabled:opacity-35 ${primary ? 'text-good' : 'text-ink'}`}
    >
      <Icon name={icon} size={20} strokeWidth={2.5} />
      {label}
    </motion.button>
  );
}

function SwapSheet({ meal, onClose, onPick }: { meal: MealView | null; onClose: () => void; onPick: (d: Dish, e: React.MouseEvent) => void }) {
  const app = useApp();
  const restr = [...(app.profile?.restrictions ?? []), ...(app.profile?.allergies ?? [])];
  const opts = meal?.dish ? swapOptions(meal.dish, DISHES, restr) : [];
  return (
    <Sheet open={!!meal} onClose={onClose} title="Troquei por…">
      <p className="mb-3 text-sm text-mute">Escolha uma troca equivalente. A porção é ajustada para a mesma meta de kcal.</p>
      <div className="flex flex-col gap-2">
        {opts.map((d) => (
          <Btn key={d.id} variant="soft" className="!justify-start text-left" onClick={(e) => onPick(d, e)}>
            {d.name}
          </Btn>
        ))}
      </div>
    </Sheet>
  );
}

export type { MealSlot };
