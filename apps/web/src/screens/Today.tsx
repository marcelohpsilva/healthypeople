import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { DISHES, formatMeasure, swapOptions, THEMES, WEEKDAY_LONG, dayIndex, type Dish, type MealSlot } from '@hp/core';
import { useApp, SLOT_LABEL, type MealView } from '../state/app';
import { Avatar, type Mood } from '../components/Avatar';
import { Bar, Btn, Ring, Sheet, fmt } from '../components/ui';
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
  const left = s.budget - s.spent;
  const pendingNeed = s.projected - s.spent;
  const healthy = left >= pendingNeed;
  const ex = s.activity.aerobicMinutes / (s.aerobicGoal + s.bonusMinutes || 1);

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
      <section className="card relative overflow-hidden p-4">
        <div className="flex items-end gap-3">
          <div className="-mb-2 shrink-0">
            <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} equipped={p.equipped} mood={mood} size={96} enabled={p.avatarEnabled} />
          </div>
          <div className="flex-1 pb-2">
            <div className="text-xs capitalize text-mute">{WEEKDAY_LONG[dayIndex(app.today)]}</div>
            <div className="font-display mb-2 text-sm">
              {t.energy} da {t.phase.toLowerCase()}
            </div>
            <Bar value={left / s.budget} marker={pendingNeed / s.budget} color={healthy ? 'var(--good)' : 'var(--bad)'} height={18} label="Orçamento da semana" />
            <div className="mt-1 flex justify-between text-xs">
              <span>
                <b>{fmt(left)}</b> de {fmt(s.budget)} kcal
              </span>
              <span className={s.budget - s.projected >= 0 ? 'text-good' : 'text-bad'}>
                saldo previsto {s.budget - s.projected >= 0 ? '+' : ''}
                {fmt(s.budget - s.projected)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {meals.map((m) => (
        <MealCard key={m.slot} m={m} onMark={mark} onRecipe={() => setRecipe(m)} onSwap={() => setSwap(m)} onSlip={() => setSlip(m)} onUndo={() => app.undoMeal(m.date, m.slot)} />
      ))}

      <section className="card flex items-center gap-4 p-4">
        <Ring value={ex} size={72}>
          <div>
            <b>{s.activity.aerobicMinutes}</b>
            <div className="text-[10px] text-mute">/{s.aerobicGoal + s.bonusMinutes}</div>
          </div>
        </Ring>
        <div className="text-sm">
          <div className="font-semibold">Exercício da semana</div>
          <div className="text-mute">
            Força {s.activity.strengthSessions}/{p.activityGoals.strengthSessions}
            {s.bonusMinutes > 0 && ` · bônus +${s.bonusMinutes} min`}
          </div>
        </div>
      </section>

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

function MealCard({ m, onMark, onRecipe, onSwap, onSlip, onUndo }: {
  m: MealView; onMark: (m: MealView, s: 'followed', e: React.MouseEvent) => void; onRecipe: () => void; onSwap: () => void; onSlip: () => void; onUndo: () => void;
}) {
  const status = m.log?.status;
  const badge = status === 'followed' ? '✅ Segui' : status === 'swapped' ? '🔄 Troquei' : status === 'slipped' ? '🍕 Escapuli' : null;
  return (
    <motion.section layout className={`card p-4 ${status ? 'opacity-80' : ''}`}>
      <div className="mb-1 flex items-center justify-between text-xs text-mute">
        <span className="font-display">{SLOT_LABEL[m.slot]}</span>
        <span>{fmt(m.kcal)} kcal</span>
      </div>
      {m.isFree ? (
        <div className="mb-3">
          <div className="text-lg font-bold">Refeição livre 🎉</div>
          <div className="text-sm text-mute">Já está no orçamento e não conta como escapulida. Aproveite!</div>
        </div>
      ) : m.dish ? (
        <button className="mb-3 block w-full text-left" onClick={onRecipe}>
          <div className="text-lg font-bold leading-tight">{m.dish.name}</div>
          <div className="text-sm text-mute">
            {m.portion && `${formatMeasure(m.portion)} · ${m.portion.grams} g · ${m.portion.macros.protein} g proteína`}
            {m.leftover && ' · marmita'}
            {m.allergySwap && ' · troca para sua alergia'}
          </div>
          <div className="mt-0.5 text-xs text-accent">Ver receita ›</div>
        </button>
      ) : (
        <div className="mb-3 text-mute">Sem prato planejado.</div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {badge ? (
          <motion.div key="done" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center justify-between">
            <span className="font-semibold">
              {badge}
              {m.log?.status === 'slipped' && m.log.kcal ? ` · ${fmt(m.log.kcal)} kcal` : ''}
            </span>
            <button className="text-xs text-mute underline" onClick={() => (beep('tap'), onUndo())}>
              desfazer
            </button>
          </motion.div>
        ) : (
          <motion.div key="btns" className="grid grid-cols-3 gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Btn variant="soft" className="!px-1 text-sm" onClick={(e) => onMark(m, 'followed', e)}>
              ✅ Segui
            </Btn>
            <Btn variant="soft" className="!px-1 text-sm" onClick={onSwap} disabled={m.isFree || !m.dish}>
              🔄 Troquei
            </Btn>
            <Btn variant="soft" className="!px-1 text-sm" onClick={onSlip}>
              🍕 Escapuli
            </Btn>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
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
          <Btn key={d.id} variant="soft" className="text-left" onClick={(e) => onPick(d, e)}>
            {d.name}
          </Btn>
        ))}
      </div>
    </Sheet>
  );
}

export type { MealSlot };
