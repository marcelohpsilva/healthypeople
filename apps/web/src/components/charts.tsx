import { motion } from 'framer-motion';
import { useState } from 'react';

// Gráficos simples em SVG: uma série por gráfico, cor de destaque do tema, linha de meta tracejada,
// toque numa barra/ponto para ver o valor, rótulos seletivos e uma visão em tabela.

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  /** Meta própria da barra (ex.: meta da semana, que muda com a rampa). */
  target?: number;
  /** Texto extra no detalhe (ex.: "2 treinos de força"). */
  note?: string;
  muted?: boolean;
}

export function BarChart({ data, unit, targetLine, targetLabel = 'meta', height = 150, selectedKey, ariaLabel }: {
  data: BarDatum[];
  unit: string;
  targetLine?: number;
  targetLabel?: string;
  height?: number;
  selectedKey?: string;
  ariaLabel: string;
}) {
  const [sel, setSel] = useState<string | undefined>(selectedKey);
  const [table, setTable] = useState(false);
  const W = 320;
  const H = height;
  const top = 22;
  const bottom = 22;
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.target ?? 0)), targetLine ?? 0) * 1.1;
  const slot = W / data.length;
  const bw = Math.min(30, slot * 0.56);
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const current = data.find((d) => d.key === sel);

  if (table)
    return (
      <div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-mute">
              <th className="py-1 font-normal">Período</th>
              <th className="py-1 text-right font-normal">Feito</th>
              {(targetLine != null || data.some((d) => d.target != null)) && <th className="py-1 text-right font-normal">Meta</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-t border-line">
                <td className="py-1">{d.label}</td>
                <td className="py-1 text-right font-semibold">{d.value} {unit}</td>
                {(targetLine != null || data.some((x) => x.target != null)) && <td className="py-1 text-right text-mute">{d.target ?? targetLine}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <button className="mt-1 text-xs text-accent underline" onClick={() => setTable(false)}>ver gráfico</button>
      </div>
    );

  return (
    <div>
      <div className="h-5 text-xs" aria-live="polite">
        {current ? (
          <span>
            <b>{current.label}:</b> {current.value} {unit}
            {(current.target ?? targetLine) != null && <span className="text-mute"> de {current.target ?? targetLine}</span>}
            {current.note && <span className="text-mute"> · {current.note}</span>}
          </span>
        ) : (
          <span className="text-mute">Toque numa barra para ver o valor</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel}>
        <line x1={0} x2={W} y1={H - bottom} y2={H - bottom} stroke="var(--line)" strokeWidth={1} />
        {data.map((d, i) => {
          const cx = slot * i + slot / 2;
          const h = Math.max(0, H - bottom - y(d.value));
          const on = d.key === sel;
          return (
            <g key={d.key} onClick={() => setSel(on ? undefined : d.key)} style={{ cursor: 'pointer' }}>
              {/* área de toque maior que a barra */}
              <rect x={slot * i} y={0} width={slot} height={H} fill="transparent" />
              <motion.rect
                x={cx - bw / 2}
                width={bw}
                rx={4}
                initial={{ y: H - bottom, height: 0 }}
                animate={{ y: H - bottom - h, height: h }}
                transition={{ type: 'spring', stiffness: 140, damping: 16, delay: i * 0.03 }}
                fill="var(--chart)"
                opacity={d.muted ? 0.35 : on || !sel ? 1 : 0.55}
              />
              {d.target != null && (
                <line x1={cx - bw / 2 - 3} x2={cx + bw / 2 + 3} y1={y(d.target)} y2={y(d.target)} stroke="var(--ink)" strokeWidth={2} strokeDasharray="3 2" />
              )}
              {on && d.value > 0 && (
                <text x={cx} y={H - bottom - h - 5} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--ink)">
                  {d.value}
                </text>
              )}
              <text x={cx} y={H - 6} textAnchor="middle" fontSize={10} fill={on ? 'var(--ink)' : 'var(--mute)'} fontWeight={on ? 700 : 400}>
                {d.label}
              </text>
            </g>
          );
        })}
        {targetLine != null && (
          <g pointerEvents="none">
            <line x1={0} x2={W} y1={y(targetLine)} y2={y(targetLine)} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="5 4" opacity={0.7} />
            <text x={W - 2} y={y(targetLine) - 4} textAnchor="end" fontSize={10} fill="var(--mute)">
              {targetLabel} {targetLine}
            </text>
          </g>
        )}
      </svg>
      <button className="text-xs text-accent underline" onClick={() => setTable(true)}>ver em tabela</button>
    </div>
  );
}

export function LineChart({ data, unit, target, targetLabel = 'meta', ariaLabel, decimals = 1 }: {
  data: { key: string; label: string; value: number }[];
  unit: string;
  target?: number | null;
  targetLabel?: string;
  ariaLabel: string;
  decimals?: number;
}) {
  const [sel, setSel] = useState<number | null>(data.length ? data.length - 1 : null);
  if (data.length < 2) return <div className="grid h-24 place-items-center rounded-[var(--radius)] bg-bg2 text-xs text-mute">O gráfico aparece a partir do 2º registro.</div>;
  const W = 320;
  const H = 130;
  const pad = { l: 8, r: 8, t: 18, b: 20 };
  const ys = [...data.map((d) => d.value), ...(target ? [target] : [])];
  const min = Math.min(...ys) - 0.5;
  const max = Math.max(...ys) + 0.5;
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  const cur = sel != null ? data[sel] : null;
  return (
    <div>
      <div className="h-5 text-xs">{cur && <span><b>{cur.label}:</b> {fmt(cur.value)} {unit}</span>}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={ariaLabel}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const rel = ((e.clientX - r.left) / r.width) * W;
          setSel(Math.max(0, Math.min(data.length - 1, Math.round(((rel - pad.l) / (W - pad.l - pad.r)) * (data.length - 1)))));
        }}
      >
        {target != null && (
          <g>
            <line x1={0} x2={W} y1={y(target)} y2={y(target)} stroke="var(--ink)" strokeDasharray="5 4" opacity={0.6} />
            <text x={W - 2} y={y(target) - 4} textAnchor="end" fontSize={10} fill="var(--mute)">{targetLabel} {fmt(target)}</text>
          </g>
        )}
        <motion.polyline
          fill="none" stroke="var(--chart)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
          points={data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')}
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }}
        />
        {sel != null && <line x1={x(sel)} x2={x(sel)} y1={pad.t} y2={H - pad.b} stroke="var(--line)" />}
        {data.map((d, i) => (
          <circle key={d.key} cx={x(i)} cy={y(d.value)} r={i === sel ? 5 : 4} fill="var(--chart)" stroke="var(--card)" strokeWidth={2} />
        ))}
        <text x={pad.l} y={H - 5} fontSize={10} fill="var(--mute)">{data[0].label}</text>
        <text x={W - pad.r} y={H - 5} textAnchor="end" fontSize={10} fill="var(--mute)">{data.at(-1)!.label}</text>
      </svg>
    </div>
  );
}
