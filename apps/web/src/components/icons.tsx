// Ícones do app: um só traço (2px, cantos arredondados, grade 24), para combinar com o texto.
// Substituem emojis e caracteres soltos, que mudam de aparência entre aparelhos.
import type { SVGProps } from 'react';

export type IconName =
  | 'today' | 'week' | 'exercise' | 'league' | 'check' | 'swap' | 'slip' | 'plus' | 'chevron'
  | 'heart' | 'heartFill' | 'block' | 'flame' | 'coin' | 'dice' | 'trophy' | 'recipe' | 'watch' | 'undo' | 'scale' | 'star';

const P: Record<IconName, string> = {
  today: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  week: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
  exercise: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  league: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  slip: 'M12 3L3 19c6 2.5 12 2.5 18 0L12 3zM10 12h.01M14 15h.01M11 17h.01',
  plus: 'M12 5v14M5 12h14',
  chevron: 'M9 6l6 6-6 6',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  heartFill: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  block: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8',
  flame: 'M12 21c4 0 7-2.7 7-6.5 0-4-3-6-4-9.5-1.5 2-2 3.5-2 5-1.5-1-2.5-3-2.5-5C7 7 5 10 5 14.5 5 18.3 8 21 12 21z',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.5 9.5h3.5a1.5 1.5 0 0 1 0 3h-2a1.5 1.5 0 0 0 0 3H15',
  dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z',
  recipe: 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4',
  watch: 'M8 6h8v12H8zM9 3h6M9 21h6M12 10v2l1.5 1',
  undo: 'M9 7L5 11l4 4M5 11h9a5 5 0 0 1 0 10h-2',
  scale: 'M4 5h16v15H4zM9 11a3 3 0 0 1 6 0M12 11l1.5-1.5',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};

export function Icon({ name, size = 22, title, ...rest }: { name: IconName; size?: number; title?: string } & SVGProps<SVGSVGElement>) {
  const fill = name === 'heartFill' || name === 'star';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      {...rest}
    >
      {title && <title>{title}</title>}
      <path d={P[name]} />
    </svg>
  );
}

/** Moeda desenhada (ícone de recompensa): dourada, com contorno, igual nos dois temas. */
export function CoinGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="8.5" fill="#ffd23f" stroke="#8a6100" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="5" fill="none" stroke="#c99700" strokeWidth="1.5" />
      <path d="M8 6.5h1.5v7" stroke="#8a6100" strokeWidth="1.5" fill="none" />
    </svg>
  );
}
