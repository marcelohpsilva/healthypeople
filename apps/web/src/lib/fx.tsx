// Efeitos: moedas voando até o contador, confete e sons opcionais (começam desligados).
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

type Burst = { id: number; n: number; x: number; y: number };
let push: ((b: Burst) => void) | null = null;
let seq = 0;
let soundOn = false;

export function setSounds(on: boolean) {
  soundOn = on;
}

let ctx: AudioContext | null = null;
export function beep(kind: 'coin' | 'tap' | 'win' | 'oops') {
  if (!soundOn) return;
  try {
    ctx ??= new AudioContext();
    const notes = { coin: [988, 1319], tap: [440], win: [523, 659, 784, 1047], oops: [330, 247] }[kind];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.06, ctx!.currentTime + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx!.currentTime + i * 0.08 + 0.12);
      o.connect(g).connect(ctx!.destination);
      o.start(ctx!.currentTime + i * 0.08);
      o.stop(ctx!.currentTime + i * 0.08 + 0.13);
    });
  } catch {
    /* sem áudio */
  }
}

/** Faz moedas voarem do elemento clicado até o contador (elemento com id="coin-counter"). */
export function flyCoins(n: number, from?: { x: number; y: number }) {
  if (n <= 0) return;
  const p = from ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  push?.({ id: ++seq, n, x: p.x, y: p.y });
  beep('coin');
}

export function CoinLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  useEffect(() => {
    push = (b) => {
      setBursts((x) => [...x, b]);
      setTimeout(() => setBursts((x) => x.filter((y) => y.id !== b.id)), 1200);
    };
    return () => {
      push = null;
    };
  }, []);
  const target = () => {
    const el = document.getElementById('coin-counter');
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth - 40, y: 30 };
  };
  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      <AnimatePresence>
        {bursts.flatMap((b) =>
          Array.from({ length: Math.min(8, Math.max(3, Math.ceil(b.n / 2))) }, (_, i) => {
            const t = target();
            return (
              <motion.div
                key={`${b.id}-${i}`}
                className="absolute h-5 w-5 rounded-full border-2 border-black/20 bg-coin shadow"
                initial={{ x: b.x - 10, y: b.y - 10, scale: 0.4, opacity: 1 }}
                animate={{
                  x: [b.x - 10, b.x - 10 + (i - 3) * 14, t.x - 10],
                  y: [b.y - 10, b.y - 60 - (i % 3) * 18, t.y - 10],
                  scale: [0.4, 1.1, 0.6],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, delay: i * 0.04, ease: 'easeInOut' }}
              />
            );
          }),
        )}
        {bursts.map((b) => (
          <motion.div
            key={`t${b.id}`}
            className="absolute font-display text-coin glow"
            style={{ left: b.x - 20, top: b.y - 30 }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -50, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.1 }}
          >
            +{b.n}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Confetti({ count = 60 }: { count?: number }) {
  const colors = ['var(--accent)', 'var(--accent2)', 'var(--coin)', 'var(--good)'];
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const x = (i * 37) % 100;
        return (
          <motion.div
            key={i}
            className="absolute top-0 h-3 w-2"
            style={{ left: `${x}%`, background: colors[i % colors.length] }}
            initial={{ y: -20, rotate: 0, opacity: 1 }}
            animate={{ y: '110vh', rotate: 360 + i * 40, x: [(i % 5) * 6 - 12, (i % 7) * -5 + 15] }}
            transition={{ duration: 2.4 + (i % 5) * 0.3, delay: (i % 10) * 0.08, ease: 'easeIn' }}
          />
        );
      })}
    </div>
  );
}
