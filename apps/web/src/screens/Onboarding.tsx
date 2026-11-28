import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import {
  allowedPaces, bmi, computeTargets, isDeficitBlocked, suggestStage, THEMES, toISODate,
  type ActivityLevel, type BodyType, type Goal, type Pace, type Restriction, type Sex, type ThemeId,
} from '@hp/core';
import { store } from '../data';
import { useApp, toProfile } from '../state/app';
import { Btn, Choice, Field, inputCls, fmt } from '../components/ui';
import { Avatar, Mascot } from '../components/Avatar';
import { HeadCapture } from './HeadCapture';
import { InstallGuide, isStandalone } from './InstallGuide';

export const RESTRICTION_LABEL: Record<Restriction, string> = {
  vegetarian: 'Vegetariano', no_pork: 'Sem porco', no_red_meat: 'Sem carne vermelha', no_fish: 'Sem peixe',
  gluten: 'Glúten', lactose: 'Lactose', egg: 'Ovo', peanut: 'Amendoim', tree_nut: 'Castanhas', shellfish: 'Frutos do mar', soy: 'Soja',
};
export const DIET: Restriction[] = ['vegetarian', 'no_pork', 'no_red_meat', 'no_fish'];
export const ALLERGENS: Restriction[] = ['gluten', 'lactose', 'egg', 'peanut', 'tree_nut', 'shellfish', 'soy'];

const STEPS = ['Instalar', 'Seus dados', 'Objetivo', 'Restrições', 'Avatar', 'Tema', 'Casa', 'Apple Watch'];

export function Onboarding() {
  const app = useApp();
  const p0 = app.profile!;
  const [i, setI] = useState(isStandalone() ? 1 : 0);
  // Link de convite da casa: #/hoje?casa=ABCDEF
  const inviteHouse = new URLSearchParams(location.hash.split('?')[1] ?? '').get('casa');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({
    displayName: p0.displayName,
    sex: p0.sex as Sex | null,
    birthDate: p0.birthDate ?? '',
    heightCm: p0.heightCm ? String(p0.heightCm) : '',
    weightKg: p0.startWeightKg ? String(p0.startWeightKg) : '',
    activity: p0.activity as ActivityLevel | null,
    goal: p0.goal as Goal | null,
    pace: (p0.pace ?? 'moderate') as Pace,
    targetWeightKg: p0.targetWeightKg ? String(p0.targetWeightKg) : '',
    beginner: false,
    restrictions: p0.restrictions,
    allergies: p0.allergies,
    dislikes: p0.dislikes.join(', '),
    pregnant: !!p0.safetyFlags.pregnant,
    eatingDisorder: !!p0.safetyFlags.eatingDisorder,
    headUrl: p0.avatarUrl,
    headBlob: null as Blob | null,
    bodyType: p0.bodyType as BodyType,
    startStage: p0.startStage,
    stageTouched: false,
    theme: p0.theme as ThemeId,
    houseMode: (inviteHouse ? 'join' : 'create') as 'create' | 'join',
    houseName: '',
    houseCode: inviteHouse?.toUpperCase() ?? '',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const weight = Number(f.weightKg.replace(',', '.'));
  const height = Number(f.heightCm.replace(',', '.'));
  const bmiV = weight && height ? bmi(weight, height) : null;

  useEffect(() => {
    if (bmiV && !f.stageTouched) set('startStage', suggestStage(bmiV));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bmiV]);
  useEffect(() => {
    document.documentElement.dataset.theme = f.theme;
  }, [f.theme]);

  const preview = useMemo(() => {
    if (!f.sex || !f.birthDate || !height || !weight || !f.activity || !f.goal) return null;
    return computeTargets(
      toProfile({ ...p0, sex: f.sex, birthDate: f.birthDate, heightCm: height, activity: f.activity, goal: f.goal, pace: f.pace,
        targetWeightKg: Number(f.targetWeightKg.replace(',', '.')) || null, safetyFlags: { pregnant: f.pregnant, eatingDisorder: f.eatingDisorder } }, weight),
    );
  }, [f, height, weight, p0]);

  const valid = [
    true,
    !!f.displayName.trim() && !!f.sex && /^\d{4}-\d{2}-\d{2}$/.test(f.birthDate) && height > 100 && height < 250 && weight > 30 && weight < 350 && !!f.activity,
    !!f.goal && (!(f.goal === 'lose' || f.goal === 'gain') || Number(f.targetWeightKg.replace(',', '.')) > 30),
    true,
    true,
    true,
    f.houseMode === 'create' || f.houseCode.trim().length === 6,
    true,
  ][i];

  const finish = async () => {
    setBusy(true);
    setErr(null);
    try {
      let avatarUrl = f.headUrl;
      if (f.headBlob) avatarUrl = await store.uploadAvatar(f.headBlob);
      const today = toISODate(new Date());
      await store.saveProfile({
        displayName: f.displayName.trim(), sex: f.sex, birthDate: f.birthDate, heightCm: height, startWeightKg: weight,
        targetWeightKg: Number(f.targetWeightKg.replace(',', '.')) || null, activity: f.activity, goal: f.goal,
        pace: f.goal === 'lose' ? f.pace : null, restrictions: f.restrictions, allergies: f.allergies,
        dislikes: f.dislikes.split(',').map((s) => s.trim()).filter(Boolean),
        safetyFlags: { pregnant: f.pregnant, eatingDisorder: f.eatingDisorder }, rampStart: f.beginner ? today : null,
        theme: f.theme, bodyType: f.bodyType, startStage: f.startStage, stage: f.startStage, avatarUrl, progressPct: 0,
      });
      await store.addWeighIn({ date: today, weightKg: weight });
      if (!(await store.getHousehold())) {
        if (f.houseMode === 'join') await store.joinHousehold(f.houseCode);
        else await store.createHousehold(f.houseName || `Casa de ${f.displayName.trim()}`);
      }
      await store.saveProfile({ onboarded: true });
      await app.reload();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const next = () => (i === STEPS.length - 1 ? finish() : setI(i + 1));

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <div className="pt-safe px-4">
        <div className="mb-1 flex justify-between text-xs text-mute">
          <span>{STEPS[i]}</span>
          <span>
            {i + 1}/{STEPS.length}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-bg2">
          <motion.div className="track h-full" animate={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} className="flex flex-col gap-4">
            {i === 0 && <InstallGuide />}

            {i === 1 && (
              <>
                <h2 className="font-display text-xl">Seus dados</h2>
                <Field label="Como quer ser chamado">
                  <input className={inputCls} value={f.displayName} onChange={(e) => set('displayName', e.target.value)} maxLength={30} />
                </Field>
                <Field label="Sexo biológico" hint="Só para a fórmula do gasto de energia (Mifflin-St Jeor).">
                  <Choice value={f.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: 'Feminino' }, { value: 'male', label: 'Masculino' }]} />
                </Field>
                <Field label="Data de nascimento" hint="A idade entra no cálculo do gasto basal.">
                  <input type="date" className={inputCls} value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} max={toISODate(new Date())} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Altura (cm)">
                    <input className={inputCls} inputMode="decimal" value={f.heightCm} onChange={(e) => set('heightCm', e.target.value)} placeholder="170" />
                  </Field>
                  <Field label="Peso (kg)" hint="Só você vê.">
                    <input className={inputCls} inputMode="decimal" value={f.weightKg} onChange={(e) => set('weightKg', e.target.value)} placeholder="75" />
                  </Field>
                </div>
                <Field label="Nível de atividade no dia a dia" hint="Não conte os treinos: o Watch registra separado, para não contar duas vezes.">
                  <Choice
                    cols={1}
                    value={f.activity}
                    onChange={(v) => set('activity', v)}
                    options={[
                      { value: 'sedentary', label: 'Sedentário', hint: 'Trabalho sentado, pouco movimento' },
                      { value: 'light', label: 'Leve', hint: 'Anda um pouco, tarefas de casa' },
                      { value: 'moderate', label: 'Moderado', hint: 'Em pé boa parte do dia' },
                      { value: 'high', label: 'Alto', hint: 'Trabalho físico pesado' },
                    ]}
                  />
                </Field>
              </>
            )}

            {i === 2 && (
              <>
                <h2 className="font-display text-xl">Objetivo</h2>
                <Choice
                  value={f.goal}
                  onChange={(v) => set('goal', v)}
                  options={[
                    { value: 'lose', label: 'Perder peso' },
                    { value: 'maintain', label: 'Manter' },
                    { value: 'gain', label: 'Ganhar massa' },
                    { value: 'eat_better', label: 'Comer melhor' },
                  ]}
                />
                {f.goal === 'lose' && (
                  <Field label="Ritmo" hint={bmiV && bmiV <= 27 ? 'O ritmo firme só aparece com IMC acima de 27.' : undefined}>
                    <Choice
                      cols={1}
                      value={f.pace}
                      onChange={(v) => set('pace', v)}
                      options={(['light', 'moderate', 'firm'] as Pace[])
                        .filter((x) => allowedPaces({ weightKg: weight || 70, heightCm: height || 170 }).includes(x))
                        .map((x) => ({ value: x, label: { light: 'Leve', moderate: 'Moderado', firm: 'Firme' }[x], hint: { light: '≈ 0,25 kg por semana', moderate: '≈ 0,5 kg por semana', firm: '≈ 0,75 kg por semana' }[x] }))}
                    />
                  </Field>
                )}
                {(f.goal === 'lose' || f.goal === 'gain') && (
                  <Field label="Peso-meta (kg)" hint="O avatar evolui a cada 25% do caminho.">
                    <input className={inputCls} inputMode="decimal" value={f.targetWeightKg} onChange={(e) => set('targetWeightKg', e.target.value)} />
                  </Field>
                )}
                <label className="flex items-center gap-3 rounded-[var(--radius)] bg-bg2 p-3">
                  <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={f.beginner} onChange={(e) => set('beginner', e.target.checked)} />
                  <span className="text-sm">Estou começando a me exercitar: usar a rampa de 90, 120 e 150 minutos nas 3 primeiras semanas.</span>
                </label>
                {preview && (
                  <div className="card p-4 text-sm">
                    <div className="font-display mb-2 text-accent">Sua meta diária</div>
                    <div className="text-3xl font-extrabold">{fmt(preview.kcalPerDay)} kcal</div>
                    <div className="mt-1 text-mute">
                      Proteína {preview.proteinG} g · Fibra {preview.fiberG} g · Gasto estimado {fmt(preview.tdee)} kcal
                    </div>
                    {preview.notes.map((n) => (
                      <p key={n} className="mt-2 text-warn">
                        {n}
                      </p>
                    ))}
                    <p className="mt-2 text-xs text-mute">O app calcula metas e sugere cardápios. Ele não prescreve dieta e não substitui nutricionista.</p>
                  </div>
                )}
              </>
            )}

            {i === 3 && (
              <>
                <h2 className="font-display text-xl">Restrições e alergias</h2>
                <Field label="Dieta" hint="Valem para o cardápio da casa inteira.">
                  <Toggles all={DIET} value={f.restrictions} onChange={(v) => set('restrictions', v)} />
                </Field>
                <Field label="Alergias e intolerâncias" hint="Quando o prato da casa não servir, você ganha uma troca só sua.">
                  <Toggles all={ALLERGENS} value={f.allergies} onChange={(v) => set('allergies', v)} />
                </Field>
                <Field label="Alimentos que não come" hint="Separados por vírgula. Ex.: fígado, coentro">
                  <input className={inputCls} value={f.dislikes} onChange={(e) => set('dislikes', e.target.value)} />
                </Field>
                <div className="card p-3 text-sm">
                  <div className="mb-2 font-semibold">Para sua segurança</div>
                  {f.sex === 'female' && (
                    <label className="mb-2 flex items-center gap-3">
                      <input type="checkbox" className="h-5 w-5" checked={f.pregnant} onChange={(e) => set('pregnant', e.target.checked)} /> Estou gestante ou amamentando
                    </label>
                  )}
                  <label className="flex items-center gap-3">
                    <input type="checkbox" className="h-5 w-5" checked={f.eatingDisorder} onChange={(e) => set('eatingDisorder', e.target.checked)} /> Tenho ou tive transtorno alimentar
                  </label>
                  {isDeficitBlocked({ birthDate: f.birthDate || '2000-01-01', safetyFlags: { pregnant: f.pregnant, eatingDisorder: f.eatingDisorder } }) && (
                    <p className="mt-2 text-warn">Nesses casos o app não aplica déficit de calorias. Recomendamos acompanhamento de um profissional de saúde.</p>
                  )}
                </div>
              </>
            )}

            {i === 4 && (
              <>
                <h2 className="font-display text-xl">Seu avatar cabeçudo</h2>
                <HeadCapture
                  headUrl={f.headUrl}
                  onDone={(url, blob) => setF((x) => ({ ...x, headUrl: url, headBlob: blob }))}
                />
                <Field label="Tipo de corpo">
                  <Choice value={f.bodyType} onChange={(v) => set('bodyType', v)} options={[{ value: 'a', label: 'Reto' }, { value: 'b', label: 'Curvas' }]} />
                </Field>
                <Field label="Seu corpo hoje" hint={bmiV ? `Sugerimos o estágio ${suggestStage(bmiV)}, mas quem decide é você. O IMC não define o avatar.` : undefined}>
                  <div className="flex gap-1 overflow-x-auto pb-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button key={s} onClick={() => setF((x) => ({ ...x, startStage: s, stageTouched: true }))} className={`shrink-0 rounded-[var(--radius)] border-2 p-1 ${f.startStage === s ? 'border-accent bg-accent/10' : 'border-line'}`}>
                        <Avatar stage={s} bodyType={f.bodyType} theme={f.theme} headUrl={f.headUrl} size={56} />
                        <div className="text-center text-xs">{s}</div>
                      </button>
                    ))}
                  </div>
                </Field>
              </>
            )}

            {i === 5 && (
              <>
                <h2 className="font-display text-xl">Escolha o tema</h2>
                <p className="text-sm text-mute">O jogo é o mesmo, muda o visual. Dá para trocar depois no Perfil.</p>
                {(['arcade', 'games'] as ThemeId[]).map((t) => (
                  <motion.button key={t} whileTap={{ scale: 0.97 }} onClick={() => set('theme', t)} data-theme={t} className={`card flex items-center gap-4 p-4 text-left ${f.theme === t ? 'ring-4 ring-[var(--accent)]' : ''}`} style={{ background: 'var(--card)', color: 'var(--ink)' }}>
                    <Mascot theme={t} size={64} />
                    <div>
                      <div className="font-display text-accent">{THEMES[t].name}</div>
                      <div className="text-xs" style={{ color: 'var(--mute)' }}>
                        {t === 'arcade' ? 'Neon, fonte pixel e chefão no domingo.' : 'Pista, pódio e medalhas de bronze, prata e ouro.'}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </>
            )}

            {i === 6 && (
              <>
                <h2 className="font-display text-xl">Sua casa</h2>
                <p className="text-sm text-mute">A casa são as pessoas que comem juntas (1 a 6). Todos recebem o mesmo cardápio, cada um com a sua porção.</p>
                <Choice value={f.houseMode} onChange={(v) => set('houseMode', v)} options={[{ value: 'create', label: 'Criar uma casa' }, { value: 'join', label: 'Entrar com código' }]} />
                {f.houseMode === 'create' ? (
                  <Field label="Nome da casa" hint="Depois você compartilha o código de convite no Perfil.">
                    <input className={inputCls} value={f.houseName} onChange={(e) => set('houseName', e.target.value)} placeholder={`Casa de ${f.displayName}`} />
                  </Field>
                ) : (
                  <Field label="Código da casa (6 letras)">
                    <input className={`${inputCls} uppercase tracking-widest`} maxLength={6} value={f.houseCode} onChange={(e) => set('houseCode', e.target.value.toUpperCase())} />
                  </Field>
                )}
              </>
            )}

            {i === 7 && (
              <>
                <h2 className="font-display text-xl">Apple Watch (opcional)</h2>
                <p className="text-sm">
                  O app recebe minutos de exercício, passos, sono e treinos pelo app <b>Atalhos</b> do iPhone, sem app nativo e sem custo.
                </p>
                <p className="text-sm text-mute">
                  Você configura isso em 5 minutos no <b>Perfil → Apple Watch</b>, quando quiser. Sem o Watch, dá para lançar os treinos à mão.
                </p>
                {err && <p className="text-sm text-bad">{err}</p>}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="pb-safe flex gap-3 border-t-2 border-line px-4 pt-3">
        {i > 0 && (
          <Btn variant="soft" onClick={() => setI(i - 1)} className="flex-1">
            Voltar
          </Btn>
        )}
        <Btn onClick={next} disabled={!valid || busy} className="flex-[2]">
          {i === 0 ? (isStandalone() ? 'Continuar' : 'Já instalei / Pular') : i === STEPS.length - 1 ? (busy ? 'Salvando…' : 'Começar o jogo!') : 'Continuar'}
        </Btn>
      </div>
    </div>
  );
}

export function Toggles({ all, value, onChange }: { all: Restriction[]; value: Restriction[]; onChange: (v: Restriction[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {all.map((r) => {
        const on = value.includes(r);
        return (
          <motion.button
            key={r}
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onChange(on ? value.filter((x) => x !== r) : [...value, r])}
            className={`min-h-11 rounded-full border-2 px-4 py-2 text-sm ${on ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-bg2'}`}
          >
            {RESTRICTION_LABEL[r]}
          </motion.button>
        );
      })}
    </div>
  );
}
