import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { THEMES } from '@hp/core';
import { Icon } from '../components/icons';
import { useApp } from '../state/app';
import { Avatar } from '../components/Avatar';
import { Btn, Stars, fmt } from '../components/ui';
import { Confetti, beep } from '../lib/fx';

/** Placar animado do fim de fase: estrelas, moedas, sequência e avatar. Depois, pesagem e próxima fase. */
export function PhaseEnd() {
  const app = useApp();
  const pe = app.phaseEnd!;
  const p = app.profile!;
  const t = THEMES[p.theme];
  const s = pe.summary;
  const [step, setStep] = useState<'score' | 'weigh'>('score');
  const [kg, setKg] = useState('');
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    beep('win');
    let n = 0;
    const id = setInterval(() => {
      n += Math.max(1, Math.round(s.coins / 30));
      setCoins(Math.min(n, s.coins));
      if (n >= s.coins) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [s.coins]);

  const finish = async () => {
    const v = Number(kg.replace(',', '.'));
    if (v > 30) await app.weighIn(v);
    await app.dismissPhaseEnd();
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-bg p-6 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {s.stars > 0 && <Confetti />}
      {step === 'score' ? (
        <>
          <motion.h1 className="font-display glow text-2xl text-accent" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }}>
            {t.endTitle}
          </motion.h1>
          <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} equipped={p.equipped} mood={s.stars > 0 ? 'cheer' : 'idle'} size={130} enabled={p.avatarEnabled} />
          <Stars n={s.stars} size={44} words={p.theme === 'games' ? t.star : undefined} />
          <div className="grid w-full max-w-xs grid-cols-3 gap-2">
            <div className="card p-2"><div className="text-xl font-extrabold text-coin">+{coins}</div><div className="text-xs text-mute">moedas</div></div>
            <div className="card p-2"><div className="flex items-center justify-center gap-1 text-xl font-extrabold"><Icon name="flame" size={20} className="text-warn" />{pe.streak}</div><div className="text-xs text-mute">sequência</div></div>
            <div className="card p-2"><div className={`text-xl font-extrabold ${s.budget - s.projected >= 0 ? 'text-good' : 'text-bad'}`}>{s.budget - s.projected >= 0 ? '+' : ''}{fmt(s.budget - s.projected)}</div><div className="text-xs text-mute">saldo kcal</div></div>
          </div>
          <div className="text-sm text-mute">
            Exercício {s.activity.aerobicMinutes}/{s.aerobicGoal + s.bonusMinutes} min · Força {s.activity.strengthSessions} · Sono {s.activity.sleepNightsOk} noites
          </div>
          <Btn className="w-full max-w-xs" onClick={() => setStep('weigh')}>Continuar</Btn>
        </>
      ) : (
        <>
          <h2 className="font-display text-xl">Pesagem da semana</h2>
          <p className="max-w-xs text-sm text-mute">No mesmo dia e horário de sempre. Só você vê. As metas são recalculadas.</p>
          <input className="w-40 rounded-[var(--radius)] border-2 border-line bg-bg2 p-3 text-center text-3xl" inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} />
          <Btn className="w-full max-w-xs" onClick={finish}>{kg ? 'Salvar e começar a próxima' : 'Pular e começar a próxima'}</Btn>
        </>
      )}
    </motion.div>
  );
}
