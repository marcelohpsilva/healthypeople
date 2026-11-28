import { formatMeasure, splitDish } from '@hp/core';
import { Sheet } from '../components/ui';
import { useApp, type MealView } from '../state/app';

export function RecipeSheet({ meal, onClose }: { meal: MealView | null; onClose: () => void }) {
  const app = useApp();
  const d = meal?.dish;
  const share = meal?.slot === 'lunch' ? 0.35 : meal?.slot === 'dinner' ? 0.3 : meal?.slot === 'breakfast' ? 0.25 : 0.1;
  const members = app.people
    .filter((p) => p.kcalPerDay)
    .map((p) => ({ id: p.id, name: p.displayName, mealKcal: Math.round((p.kcalPerDay ?? 2000) * share) }));
  const split = d && members.length ? splitDish(d, members) : null;
  return (
    <Sheet open={!!d} onClose={onClose} title={d?.name}>
      {d && meal && (
        <div className="flex flex-col gap-4 text-sm">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ['kcal', meal.portion!.macros.kcal],
              ['proteína', `${meal.portion!.macros.protein} g`],
              ['carbo', `${meal.portion!.macros.carbs} g`],
              ['gordura', `${meal.portion!.macros.fat} g`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-[var(--radius)] bg-bg2 p-2">
                <div className="font-bold">{v}</div>
                <div className="text-xs text-mute">{k}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="mb-1 font-semibold">Sua porção</div>
            <div>
              {formatMeasure(meal.portion!)} ({meal.portion!.grams} g)
            </div>
          </div>
          {split && split.portions.length > 1 && (
            <div>
              <div className="mb-1 font-semibold">Porções da casa</div>
              {split.portions.map((p) => (
                <div key={p.memberId} className="flex justify-between">
                  <span>{members.find((m) => m.id === p.memberId)?.name}</span>
                  <span>
                    {formatMeasure(p)} · {p.grams} g
                  </span>
                </div>
              ))}
              <div className="mt-1 text-xs text-mute">Receita × {split.recipeFactor.toLocaleString('pt-BR')}{meal.slot === 'dinner' ? ' (dobre para a marmita de amanhã)' : ''}</div>
            </div>
          )}
          <div>
            <div className="mb-1 font-semibold">Ingredientes (receita da casa)</div>
            <ul className="list-disc pl-5">
              {d.ingredients.map((i) => (
                <li key={i.item}>
                  {i.item}: {i.qty}
                  {i.bc && <span className="text-mute"> · em BC: {i.bc}</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-1 font-semibold">Modo de preparo</div>
            <ol className="list-decimal pl-5">
              {d.steps.map((s) => (
                <li key={s} className="mb-1">
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <p className="text-xs text-mute">Valores aproximados (TACO e Canadian Nutrient File). Bebida padrão: água, café ou chá sem açúcar.</p>
        </div>
      )}
    </Sheet>
  );
}
