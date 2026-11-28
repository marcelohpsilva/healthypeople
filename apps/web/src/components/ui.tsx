import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { beep } from '../lib/fx';

/** Botão que afunda e quica ao toque. */
export function Btn({
  children, variant = 'primary', className = '', onClick, ...rest
}: HTMLMotionProps<'button'> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger' }) {
  const styles = {
    primary: 'bg-accent text-white',
    soft: 'bg-bg2 text-ink',
    ghost: 'bg-transparent text-accent',
    danger: 'bg-bad text-white',
  }[variant];
  return (
    <motion.button
      whileTap={{ scale: 0.92, y: 2 }}
      transition={{ type: 'spring', stiffness: 600, damping: 15 }}
      className={`rounded-[var(--radius)] px-4 py-3 font-semibold disabled:opacity-40 ${styles} ${className}`}
      onClick={(e) => {
        beep('tap');
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/50" onClick={onClose} />
          <motion.div
            className="card pb-safe relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-4"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            {title && <h2 className="font-display mb-3 text-lg">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Barra com efeito elástico ao encher e esvaziar. */
export function Bar({ value, marker, color = 'var(--good)', height = 14, label }: { value: number; marker?: number; color?: string; height?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative w-full overflow-hidden rounded-[var(--radius)] bg-bg2" style={{ height }} aria-label={label} role="progressbar" aria-valuenow={Math.round(v * 100)}>
      <motion.div
        className="h-full rounded-[var(--radius)]"
        style={{ background: color }}
        initial={false}
        animate={{ width: `${v * 100}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 9 }}
      />
      {marker != null && <div className="absolute top-0 h-full w-0.5 bg-ink/70" style={{ left: `${Math.max(0, Math.min(1, marker)) * 100}%` }} />}
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 8, color = 'var(--good)', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--bg2)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 80, damping: 14 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center text-xs">{children}</div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    // div (e não label): um label em volta de vários botões dispara o primeiro ao tocar no texto.
    <div className="block" role="group" aria-label={label}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </div>
  );
}

export const inputCls = 'w-full rounded-[var(--radius)] border-2 border-line bg-bg2 px-3 py-3 text-ink outline-none focus:border-accent';

export function Choice<T extends string>({ value, options, onChange, cols = 2 }: { value: T | null | undefined; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void; cols?: number }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <motion.button
          key={o.value}
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => onChange(o.value)}
          className={`rounded-[var(--radius)] border-2 p-3 text-left ${value === o.value ? 'border-accent bg-accent/15' : 'border-line bg-bg2'}`}
        >
          <div className="font-semibold">{o.label}</div>
          {o.hint && <div className="mt-0.5 text-xs text-mute">{o.hint}</div>}
        </motion.button>
      ))}
    </div>
  );
}

export function Stars({ n, of = 3, size = 22, words }: { n: number; of?: number; size?: number; words?: [string, string, string] }) {
  return (
    <div className="flex gap-1" aria-label={`${n} de ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.span
          key={i}
          initial={{ scale: 0, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', delay: 0.15 * i, stiffness: 400, damping: 12 }}
          style={{ fontSize: size, opacity: i < n ? 1 : 0.2, color: words ? ['#cd7f32', '#c0c0c0', '#e0a400'][i] : 'var(--coin)' }}
        >
          {words ? '●' : '★'}
        </motion.span>
      ))}
    </div>
  );
}

export function Toast({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div
          className="card fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm p-3 text-center text-sm"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function fmt(n: number) {
  return Math.round(n).toLocaleString('pt-BR');
}
