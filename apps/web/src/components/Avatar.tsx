import { motion } from 'framer-motion';
import type { BodyType, ThemeId } from '@hp/core';

export type Mood = 'idle' | 'cheer' | 'scared' | 'train';

interface Props {
  stage: number; // 1 = "bem gordinho" ... 5 = "atlético"
  bodyType: BodyType;
  theme: ThemeId;
  headUrl?: string | null;
  equipped?: Partial<Record<'hat' | 'band' | 'medal' | 'glasses', string>>;
  mood?: Mood;
  size?: number;
  enabled?: boolean;
  /** Sem animação contínua (avatares pequenos, listas). */
  still?: boolean;
}

const SKIN = '#e0ac84';

/** Corpo em 5 estágios: a barriga diminui e os ombros crescem. */
function body(stage: number, type: BodyType) {
  const t = (Math.max(1, Math.min(5, stage)) - 1) / 4; // 0..1
  const belly = 74 - t * 36; // meia-largura da barriga
  const shoulder = 46 + t * 14;
  const waist = type === 'b' ? belly - 8 - t * 6 : belly - 2;
  const hip = type === 'b' ? belly + 4 - t * 4 : belly - 6;
  const arm = 13 + t * 3;
  const leg = 17 + (1 - t) * 8;
  return { belly, shoulder, waist, hip, arm, leg, t };
}

export function Avatar({ stage, bodyType, theme, headUrl, equipped = {}, mood = 'idle', size = 160, enabled = true, still = false }: Props) {
  if (!enabled) return <Mascot theme={theme} size={size} mood={mood} still={still} />;
  const loop = still ? 0 : Infinity;
  const b = body(stage, bodyType);
  const cx = 100;
  const top = 150;
  const shirt = theme === 'arcade' ? 'var(--accent)' : 'var(--accent2)';
  const pants = theme === 'arcade' ? '#3b2bd1' : '#1d1d1d';
  const armsUp = mood === 'cheer';
  const torso = `M ${cx - b.shoulder} ${top}
    C ${cx - b.belly - 6} ${top + 30}, ${cx - b.belly} ${top + 55}, ${cx - b.waist} ${top + 70}
    L ${cx - b.hip} ${top + 92} L ${cx + b.hip} ${top + 92} L ${cx + b.waist} ${top + 70}
    C ${cx + b.belly} ${top + 55}, ${cx + b.belly + 6} ${top + 30}, ${cx + b.shoulder} ${top} Z`;

  const armAnim = {
    idle: { rotate: [0, 4, 0] },
    cheer: { rotate: [-150, -165, -150] },
    scared: { rotate: [-40, -50, -40] },
    train: { rotate: [0, -110, 0] },
  }[mood];

  return (
    <motion.svg
      viewBox="0 0 200 300"
      width={size}
      height={size * 1.5}
      animate={mood === 'cheer' ? { y: [0, -18, 0] } : mood === 'scared' ? { x: [0, -4, 4, -3, 0] } : { y: 0 }}
      transition={{ duration: mood === 'cheer' ? 0.6 : 0.4, repeat: mood === 'idle' ? 0 : 2 }}
      role="img"
      aria-label="Avatar"
    >
      {/* sombra */}
      <ellipse cx={cx} cy={292} rx={50} ry={6} fill="black" opacity={0.15} />
      {/* pernas */}
      <rect x={cx - b.hip + 6} y={top + 88} width={b.leg} height={52} rx={8} fill={SKIN} />
      <rect x={cx + b.hip - 6 - b.leg} y={top + 88} width={b.leg} height={52} rx={8} fill={SKIN} />
      <rect x={cx - b.hip + 2} y={top + 132} width={b.leg + 10} height={10} rx={5} fill={theme === 'arcade' ? 'var(--accent2)' : '#fff'} stroke="#0003" />
      <rect x={cx + b.hip - 8 - b.leg} y={top + 132} width={b.leg + 10} height={10} rx={5} fill={theme === 'arcade' ? 'var(--accent2)' : '#fff'} stroke="#0003" />
      {/* shorts */}
      <path d={`M ${cx - b.hip} ${top + 80} L ${cx + b.hip} ${top + 80} L ${cx + b.hip + 2} ${top + 112} L ${cx + 4} ${top + 112} L ${cx} ${top + 100} L ${cx - 4} ${top + 112} L ${cx - b.hip - 2} ${top + 112} Z`} fill={pants} />
      {/* braços */}
      {[-1, 1].map((side) => (
        <motion.g
          key={side}
          style={{ originX: `${cx + side * (b.shoulder - 6)}px`, originY: `${top + 6}px` }}
          animate={{ rotate: armAnim.rotate.map((r) => r * -side * (armsUp || mood === 'train' || mood === 'scared' ? 1 : 1)) }}
          transition={{ duration: mood === 'train' ? 0.5 : 2.4, repeat: loop, ease: 'easeInOut' }}
        >
          <rect x={cx + side * (b.shoulder - 6) - b.arm / 2} y={top} width={b.arm} height={62} rx={b.arm / 2} fill={SKIN} />
          <rect x={cx + side * (b.shoulder - 6) - b.arm / 2 - 1} y={top - 2} width={b.arm + 2} height={22} rx={6} fill={shirt} />
        </motion.g>
      ))}
      {/* tronco */}
      <path d={torso} fill={shirt} stroke="#0002" strokeWidth={2} />
      {theme === 'arcade' ? (
        <g opacity={0.9}>
          <rect x={cx - 26} y={top + 26} width={52} height={8} fill="var(--accent2)" />
          <rect x={cx - 18} y={top + 40} width={36} height={6} fill="var(--warn)" />
        </g>
      ) : (
        <g>
          <rect x={cx - 18} y={top + 26} width={36} height={26} rx={3} fill="#fff" stroke="#0003" />
          <text x={cx} y={top + 45} textAnchor="middle" fontFamily="Oswald, sans-serif" fontWeight={700} fontSize={16} fill="#222">
            {stage}
          </text>
        </g>
      )}
      {equipped.medal && <Medal kind={equipped.medal} x={cx} y={top + 58} />}
      {/* cabeça com mola */}
      <motion.g
        style={{ originX: `${cx}px`, originY: '140px' }}
        animate={{ rotate: mood === 'scared' ? [0, -8, 8, 0] : [0, -5, 5, -2, 0] }}
        transition={{ duration: mood === 'idle' ? 3.2 : 0.6, repeat: loop, ease: 'easeInOut' }}
      >
        <rect x={cx - 10} y={128} width={20} height={20} fill={SKIN} />
        <defs>
          <clipPath id="head-clip">
            <circle cx={cx} cy={76} r={66} />
          </clipPath>
        </defs>
        {headUrl ? (
          <>
            <circle cx={cx} cy={76} r={68} fill="#0003" />
            <image href={headUrl} x={cx - 66} y={10} width={132} height={132} clipPath="url(#head-clip)" preserveAspectRatio="xMidYMid slice" />
          </>
        ) : (
          <BeanFace cx={cx} cy={76} mood={mood} />
        )}
        {equipped.band && <rect x={cx - 66} y={36} width={132} height={14} rx={4} fill={equipped.band === 'band-champion' ? 'var(--coin)' : '#fff'} stroke="#0003" />}
        {equipped.glasses && <Glasses kind={equipped.glasses} cx={cx} />}
        {equipped.hat && <Hat kind={equipped.hat} cx={cx} />}
      </motion.g>
    </motion.svg>
  );
}

function BeanFace({ cx, cy, mood }: { cx: number; cy: number; mood: Mood }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={58} ry={64} fill="#b86b3c" stroke="#0003" strokeWidth={3} />
      <ellipse cx={cx - 18} cy={cy - 30} rx={16} ry={10} fill="#fff" opacity={0.25} />
      <circle cx={cx - 20} cy={cy - 4} r={7} fill="#1b1b1b" />
      <circle cx={cx + 20} cy={cy - 4} r={7} fill="#1b1b1b" />
      {mood === 'scared' ? (
        <ellipse cx={cx} cy={cy + 26} rx={10} ry={12} fill="#1b1b1b" />
      ) : (
        <path d={`M ${cx - 20} ${cy + 20} Q ${cx} ${cy + 40} ${cx + 20} ${cy + 20}`} stroke="#1b1b1b" strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

function Hat({ kind, cx }: { kind: string; cx: number }) {
  if (kind === 'crown')
    return <path d={`M ${cx - 40} 22 L ${cx - 30} -8 L ${cx - 12} 12 L ${cx} -14 L ${cx + 12} 12 L ${cx + 30} -8 L ${cx + 40} 22 Z`} fill="var(--coin)" stroke="#0004" strokeWidth={2} />;
  const color = kind === 'cap-blue' ? '#1f6fd1' : '#d93636';
  return (
    <g>
      <path d={`M ${cx - 62} 40 Q ${cx} -30 ${cx + 62} 40 Z`} fill={color} stroke="#0003" strokeWidth={2} />
      <rect x={cx + 20} y={34} width={64} height={12} rx={6} fill={color} stroke="#0003" />
    </g>
  );
}

function Glasses({ kind, cx }: { kind: string; cx: number }) {
  if (kind === 'glasses-pixel')
    return (
      <g fill="#111">
        <rect x={cx - 52} y={62} width={104} height={8} />
        <rect x={cx - 46} y={62} width={34} height={20} />
        <rect x={cx + 12} y={62} width={34} height={20} />
        <rect x={cx - 40} y={66} width={8} height={6} fill="#fff" />
        <rect x={cx + 18} y={66} width={8} height={6} fill="#fff" />
      </g>
    );
  return <path d={`M ${cx - 56} 66 Q ${cx} 54 ${cx + 56} 66 L ${cx + 50} 86 Q ${cx} 80 ${cx - 50} 86 Z`} fill="#1f6fd1" opacity={0.85} stroke="#111" strokeWidth={3} />;
}

function Medal({ kind, x, y }: { kind: string; x: number; y: number }) {
  const color = kind === 'medal-gold' ? '#e0a400' : kind === 'medal-silver' ? '#c0c0c0' : '#cd7f32';
  return (
    <g>
      <path d={`M ${x - 14} ${y - 50} L ${x} ${y - 8} L ${x + 14} ${y - 50}`} stroke="#d93636" strokeWidth={6} fill="none" />
      <circle cx={x} cy={y} r={11} fill={color} stroke="#0004" strokeWidth={2} />
    </g>
  );
}

/** Mascote original "Grão": feijãozinho pixelado (fliperama) ou com faixa de atleta (jogos). */
export function Mascot({ theme, size = 80, mood = 'idle', still = false }: { theme: ThemeId; size?: number; mood?: Mood; still?: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      animate={mood === 'cheer' ? { y: [0, -10, 0] } : { rotate: [0, -4, 4, 0] }}
      transition={{ duration: mood === 'cheer' ? 0.5 : 3, repeat: still ? 0 : Infinity }}
      className={theme === 'arcade' ? 'pixelated' : ''}
      aria-label="Grão, o mascote"
    >
      {theme === 'arcade' ? (
        <g shapeRendering="crispEdges">
          {[
            '....XXXXX...', '..XXXXXXXXX.', '.XXXXXXXXXXX', 'XXXwXXXXXXXX', 'XXXXXXXXXXXX', 'XXoXXXXoXXXX',
            'XXXXXXXXXXXX', 'XXXmmmmmXXXX', '.XXXXXXXXXX.', '..XXXXXXXXX.', '...XXXXXXX..', '............',
          ].flatMap((row, y) =>
            row.split('').map((c, x) =>
              c === '.' ? null : (
                <rect key={`${x}-${y}`} x={x * 10} y={y * 10} width={10} height={10} fill={c === 'X' ? '#b86b3c' : c === 'w' ? '#f5c7a1' : '#1b1b1b'} />
              ),
            ),
          )}
        </g>
      ) : (
        <g>
          <ellipse cx={60} cy={62} rx={42} ry={50} fill="#b86b3c" />
          <rect x={18} y={34} width={84} height={12} rx={5} fill="var(--accent)" />
          <circle cx={46} cy={64} r={5} fill="#1b1b1b" />
          <circle cx={74} cy={64} r={5} fill="#1b1b1b" />
          <path d="M 44 82 Q 60 96 76 82" stroke="#1b1b1b" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>
      )}
    </motion.svg>
  );
}
