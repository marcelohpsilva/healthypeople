import type { ThemeId } from './types.ts';

/** Mesmo jogo por baixo, vocabulário próprio de cada tema. */
export interface ThemeCopy {
  id: ThemeId;
  name: string;
  phase: string; // "Fase" / "Etapa"
  phaseBoss: string;
  energy: string; // barra de energia
  star: [string, string, string];
  starWord: string;
  mascot: string;
  outfit: string;
  endTitle: string;
}

export const THEMES: Record<ThemeId, ThemeCopy> = {
  arcade: {
    id: 'arcade',
    name: 'Fliperama',
    phase: 'Fase',
    phaseBoss: 'Chefão de domingo',
    energy: 'Vida',
    star: ['★', '★', '★'],
    starWord: 'estrelas',
    mascot: 'Grão, o feijãozinho pixelado',
    outfit: 'Roupa de personagem de fliperama',
    endTitle: 'FASE CONCLUÍDA',
  },
  games: {
    id: 'games',
    name: 'Jogos de verão',
    phase: 'Etapa',
    phaseBoss: 'Pódio de domingo',
    energy: 'Fôlego',
    star: ['Bronze', 'Prata', 'Ouro'],
    starWord: 'medalhas',
    mascot: 'Grão, com faixa de atleta',
    outfit: 'Uniforme de atleta',
    endTitle: 'ETAPA CONCLUÍDA',
  },
};
