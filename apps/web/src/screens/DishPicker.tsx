import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { DISHES, dishFits, menuOptions, portionFor, type Dish, type Restriction } from '@hp/core';
import { useApp, houseChoices } from '../state/app';
import { Sheet, inputCls } from '../components/ui';

type Filter = 'all' | 'fav' | 'legumes' | 'fish' | 'veg' | 'quick';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'fav', label: '♥ Favoritos' },
  { id: 'legumes', label: 'Feijão e lentilha' },
  { id: 'fish', label: 'Peixe' },
  { id: 'veg', label: 'Vegetariano' },
  { id: 'quick', label: 'Rápido' },
];

const match = (d: Dish, f: Filter, favs: string[]) =>
  f === 'all' ||
  (f === 'fav' && favs.includes(d.id)) ||
  (f === 'legumes' && d.hasLegumes) ||
  (f === 'fish' && d.contains.includes('no_fish')) ||
  (f === 'veg' && !d.contains.includes('vegetarian')) ||
  (f === 'quick' && (d.tags.includes('rápido') || d.tags.includes('sem fogão') || d.tags.includes('assadeira')));

/** Escolher o prato de uma refeição: sugestões, filtros, busca, ♥ favoritos e "não sugerir mais". */
export function DishPicker({ open, kind, currentId, mealKcal, title, onPick, onClose }: {
  open: boolean;
  kind: Dish['slot'];
  currentId: string | null;
  mealKcal: number;
  title: string;
  onPick: (d: Dish) => void;
  onClose: () => void;
}) {
  const app = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const p = app.profile!;
  const restrictions = [...new Set(app.people.flatMap((x) => x.restrictions ?? []))] as Restriction[];
  const dislikes = [...new Set(app.people.flatMap((x) => x.dislikes ?? []))];
  const choices = houseChoices(app.people);
  const recent = app.week?.plan.map((m) => m.dishId).filter((x): x is string => !!x) ?? [];

  const suggestions = useMemo(
    () => menuOptions(kind, DISHES, { restrictions, dislikes, ...choices, recentDishIds: recent }, { exclude: currentId ? [currentId] : [], n: 3, seed: `${currentId}-${open}` }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, currentId, open, app.people],
  );
  const all = DISHES.filter((d) => d.slot === kind && dishFits(d, restrictions) && !choices.blocked.includes(d.id))
    .filter((d) => match(d, filter, p.favoriteDishes))
    .filter((d) => !q || d.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const Row = ({ d, hero }: { d: Dish; hero?: boolean }) => {
    const portion = portionFor(d, mealKcal);
    const fav = p.favoriteDishes.includes(d.id);
    const allergy = !dishFits(d, p.allergies);
    return (
      <motion.div layout className={`flex items-center gap-2 rounded-[var(--radius)] p-2 ${hero ? 'bg-accent/10 ring-2 ring-[var(--accent)]' : 'bg-bg2'} ${d.id === currentId ? 'opacity-50' : ''}`}>
        <button className="flex-1 text-left" disabled={d.id === currentId} onClick={() => onPick(d)}>
          <div className="font-semibold leading-tight">{d.name}</div>
          <div className="text-xs text-mute">
            {portion.macros.protein} g proteína · {d.hasLegumes ? 'leguminosa · ' : ''}
            {allergy ? 'você ganha uma troca (alergia)' : `${portion.grams} g na sua porção`}
          </div>
        </button>
        <button aria-label={fav ? 'Tirar dos favoritos' : 'Favoritar'} className={`grid h-11 w-11 place-items-center text-xl ${fav ? 'text-accent' : 'text-mute'}`} onClick={() => app.toggleFavorite(d.id)}>
          {fav ? '♥' : '♡'}
        </button>
        <button aria-label="Não sugerir mais" className="grid h-11 w-11 place-items-center text-lg text-mute" onClick={() => confirm(`Não sugerir mais "${d.name}" para a casa?`) && app.blockDish(d.id)}>
          ⊘
        </button>
      </motion.div>
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-3 text-sm">
        {suggestions.length > 0 && (
          <>
            <div className="font-semibold">Sugestões para a casa</div>
            {suggestions.map((d) => <Row key={d.id} d={d} hero />)}
          </>
        )}
        <div className="mt-2 font-semibold">Ou escolha na biblioteca</div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} className={`min-h-11 shrink-0 rounded-full border-2 px-4 text-sm ${filter === f.id ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line'}`}>
              {f.label}
            </button>
          ))}
        </div>
        <input className={inputCls} placeholder="Buscar prato" value={q} onChange={(e) => setQ(e.target.value)} />
        {all.length === 0 && <p className="text-mute">Nenhum prato com esse filtro.</p>}
        {all.map((d) => <Row key={d.id} d={d} />)}
        <p className="text-xs text-mute">♥ entra mais vezes nas próximas semanas. ⊘ some das sugestões da casa (dá para desfazer no Perfil).</p>
      </div>
    </Sheet>
  );
}
