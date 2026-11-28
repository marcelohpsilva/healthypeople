import { useEffect, useState } from 'react';
import { BMI_NOTE, bmi, bmiLabel, computeTargets, SHOP, THEMES, type Restriction, type ThemeId, type Pace } from '@hp/core';
import { store } from '../data';
import { useApp, toProfile, currentWeight } from '../state/app';
import { Avatar } from '../components/Avatar';
import { Btn, Choice, Field, Sheet, Toast, inputCls, fmt } from '../components/ui';
import { HeadCapture } from './HeadCapture';
import { ALLERGENS, DIET, Toggles } from './Onboarding';
import { WatchSetup } from './WatchSetup';
import { flyCoins } from '../lib/fx';

export function ProfileScreen() {
  const app = useApp();
  const p = app.profile!;
  const weight = currentWeight(p, app.weighIns);
  const b = bmi(weight, p.heightCm ?? 170);
  const last = app.weighIns.at(-1);
  const due = !last || (Date.now() - new Date(last.date).getTime()) / 864e5 >= 7;
  const [sheet, setSheet] = useState<null | 'weigh' | 'edit' | 'avatar' | 'shop' | 'house' | 'watch'>(null);
  const [toast, setToast] = useState<string | null>(null);
  const say = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex items-center gap-4 p-4">
        <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} equipped={p.equipped} size={80} enabled={p.avatarEnabled} />
        <div className="flex-1">
          <div className="text-xl font-bold">{p.displayName}</div>
          <div className="text-sm text-mute">
            Estágio {p.stage}/5{p.progressPct != null && ` · ${p.progressPct.toLocaleString('pt-BR')}% do caminho`}
          </div>
          <div className="mt-2 flex gap-2">
            <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => setSheet('avatar')}>Avatar</Btn>
            <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => setSheet('shop')}>Loja</Btn>
          </div>
        </div>
      </section>

      <section className={`card p-4 ${due ? 'ring-2 ring-[var(--accent)]' : ''}`}>
        <div className="mb-2 flex items-center justify-between">
          <div className="font-semibold">Peso</div>
          <Btn className="!px-3 !py-1.5 text-sm" variant={due ? 'primary' : 'soft'} onClick={() => setSheet('weigh')}>
            {due ? 'Hora de se pesar' : 'Pesar-se'}
          </Btn>
        </div>
        <WeightChart data={app.weighIns} target={p.targetWeightKg} />
        <div className="mt-2 text-sm">
          <b>{weight.toLocaleString('pt-BR')} kg</b> · IMC {b.toFixed(1).replace('.', ',')} ({bmiLabel(b)})
        </div>
        <p className="mt-1 text-xs text-mute">{BMI_NOTE} Pese-se uma vez por semana, no mesmo dia e horário. Só você vê seu peso.</p>
      </section>

      <section className="card p-4 text-sm">
        <div className="mb-2 flex items-center justify-between">
          <div className="font-semibold">Metas calculadas</div>
          <button className="text-accent" onClick={() => setSheet('edit')}>editar dados</button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-[var(--radius)] bg-bg2 p-2"><b>{fmt(app.targets!.kcalPerDay)}</b><div className="text-xs text-mute">kcal/dia</div></div>
          <div className="rounded-[var(--radius)] bg-bg2 p-2"><b>{app.targets!.proteinG} g</b><div className="text-xs text-mute">proteína</div></div>
          <div className="rounded-[var(--radius)] bg-bg2 p-2"><b>{app.targets!.fiberG} g</b><div className="text-xs text-mute">fibra</div></div>
        </div>
        {app.targets!.notes.map((n) => <p key={n} className="mt-2 text-xs text-warn">{n}</p>)}
        <p className="mt-2 text-xs text-mute">O app calcula metas e sugere cardápios. Não prescreve dieta e não substitui nutricionista.</p>
      </section>

      <section className="card p-4 text-sm">
        <div className="mb-2 font-semibold">Tema</div>
        <Choice<ThemeId> value={p.theme} onChange={(t) => app.saveProfile({ theme: t })} options={[{ value: 'arcade', label: THEMES.arcade.name }, { value: 'games', label: THEMES.games.name }]} />
        <label className="mt-3 flex items-center gap-3">
          <input type="checkbox" className="h-5 w-5" checked={p.sounds} onChange={(e) => app.saveProfile({ sounds: e.target.checked })} /> Sons do jogo
        </label>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Btn variant="soft" onClick={() => setSheet('house')}>🏠 Casa</Btn>
        <Btn variant="soft" onClick={() => setSheet('watch')}>⌚ Apple Watch</Btn>
      </div>
      <div className="flex justify-between text-xs text-mute">
        <a href="#/lab" className="underline">Laboratório (testes)</a>
        <button className="underline" onClick={() => store.signOut()}>Sair</button>
      </div>

      <WeighSheet open={sheet === 'weigh'} onClose={() => setSheet(null)} onSaved={() => { flyCoins(5); say('Pesagem registrada. Metas recalculadas.'); }} />
      <EditSheet open={sheet === 'edit'} onClose={() => setSheet(null)} />
      <AvatarSheet open={sheet === 'avatar'} onClose={() => setSheet(null)} />
      <ShopSheet open={sheet === 'shop'} onClose={() => setSheet(null)} say={say} />
      <HouseSheet open={sheet === 'house'} onClose={() => setSheet(null)} say={say} />
      <Sheet open={sheet === 'watch'} onClose={() => setSheet(null)} title="Apple Watch">
        <WatchSetup />
      </Sheet>
      <Toast text={toast} />
    </div>
  );
}

function WeightChart({ data, target }: { data: { date: string; weightKg: number }[]; target: number | null }) {
  if (data.length < 2) return <div className="grid h-24 place-items-center rounded-[var(--radius)] bg-bg2 text-xs text-mute">O gráfico aparece a partir da 2ª pesagem.</div>;
  const pts = data.slice(-20);
  const ys = [...pts.map((d) => d.weightKg), ...(target ? [target] : [])];
  const min = Math.min(...ys) - 1;
  const max = Math.max(...ys) + 1;
  const W = 300;
  const H = 100;
  const x = (i: number) => (i / (pts.length - 1)) * (W - 20) + 10;
  const y = (v: number) => H - 10 - ((v - min) / (max - min)) * (H - 20);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Peso ao longo do tempo">
      {target && <line x1={0} x2={W} y1={y(target)} y2={y(target)} stroke="var(--good)" strokeDasharray="4 4" />}
      <polyline fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" points={pts.map((d, i) => `${x(i)},${y(d.weightKg)}`).join(' ')} />
      {pts.map((d, i) => <circle key={d.date} cx={x(i)} cy={y(d.weightKg)} r={3.5} fill="var(--accent)" />)}
    </svg>
  );
}

function WeighSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title="Pesagem da semana">
      <div className="flex flex-col gap-3">
        <input className={`${inputCls} text-center text-3xl`} inputMode="decimal" placeholder="kg" value={v} onChange={(e) => setV(e.target.value)} autoFocus />
        <Btn disabled={!(Number(v.replace(',', '.')) > 30)} onClick={async () => {
          await app.weighIn(Number(v.replace(',', '.')));
          setV('');
          onClose();
          onSaved();
        }}>Salvar</Btn>
      </div>
    </Sheet>
  );
}

function EditSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const p = app.profile!;
  const [f, setF] = useState(p);
  useEffect(() => setF(p), [p, open]);
  const preview = computeTargets(toProfile(f, currentWeight(p, app.weighIns)));
  const g = f.activityGoals;
  const setGoal = (k: keyof typeof g, v: number) => setF({ ...f, activityGoals: { ...g, [k]: v } });
  return (
    <Sheet open={open} onClose={onClose} title="Editar dados">
      <div className="flex flex-col gap-3 text-sm">
        <Field label="Nome"><input className={inputCls} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></Field>
        <Field label="Objetivo">
          <Choice value={f.goal} onChange={(v) => setF({ ...f, goal: v })} options={[{ value: 'lose', label: 'Perder' }, { value: 'maintain', label: 'Manter' }, { value: 'gain', label: 'Ganhar massa' }, { value: 'eat_better', label: 'Comer melhor' }]} />
        </Field>
        {f.goal === 'lose' && (
          <Field label="Ritmo">
            <Choice<Pace> cols={3} value={f.pace} onChange={(v) => setF({ ...f, pace: v })} options={[{ value: 'light', label: 'Leve' }, { value: 'moderate', label: 'Moderado' }, { value: 'firm', label: 'Firme' }]} />
          </Field>
        )}
        {(f.goal === 'lose' || f.goal === 'gain') && (
          <Field label="Peso-meta (kg)"><input className={inputCls} inputMode="decimal" value={f.targetWeightKg ?? ''} onChange={(e) => setF({ ...f, targetWeightKg: Number(e.target.value.replace(',', '.')) || null })} /></Field>
        )}
        <Field label="Atividade">
          <Choice cols={2} value={f.activity} onChange={(v) => setF({ ...f, activity: v })} options={[{ value: 'sedentary', label: 'Sedentário' }, { value: 'light', label: 'Leve' }, { value: 'moderate', label: 'Moderado' }, { value: 'high', label: 'Alto' }]} />
        </Field>
        <Field label="Dieta (vale para a casa)"><Toggles all={DIET} value={f.restrictions} onChange={(v: Restriction[]) => setF({ ...f, restrictions: v })} /></Field>
        <Field label="Alergias"><Toggles all={ALLERGENS} value={f.allergies} onChange={(v: Restriction[]) => setF({ ...f, allergies: v })} /></Field>
        <Field label="Não como (vírgulas)"><input className={inputCls} value={f.dislikes.join(', ')} onChange={(e) => setF({ ...f, dislikes: e.target.value.split(',').map((s) => s.trim()) })} /></Field>
        <div className="font-semibold">Metas de exercício e sono</div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Aeróbico (min/sem)"><input className={inputCls} inputMode="numeric" value={g.aerobicMinutes} onChange={(e) => setGoal('aerobicMinutes', Number(e.target.value) || 0)} /></Field>
          <Field label="Força (treinos/sem)"><input className={inputCls} inputMode="numeric" value={g.strengthSessions} onChange={(e) => setGoal('strengthSessions', Number(e.target.value) || 0)} /></Field>
          <Field label="Passos/dia"><input className={inputCls} inputMode="numeric" value={g.stepsPerDay} onChange={(e) => setGoal('stepsPerDay', Number(e.target.value) || 0)} /></Field>
          <Field label="Sono (h/noite)"><input className={inputCls} inputMode="decimal" value={g.sleepHours} onChange={(e) => setGoal('sleepHours', Number(e.target.value.replace(',', '.')) || 0)} /></Field>
        </div>
        <div className="rounded-[var(--radius)] bg-bg2 p-3">Nova meta: <b>{fmt(preview.kcalPerDay)} kcal/dia</b> · {preview.proteinG} g proteína</div>
        <Btn onClick={async () => {
          const { id: _id, ...rest } = f;
          void _id;
          await app.saveProfile({ ...rest, dislikes: f.dislikes.filter(Boolean) });
          onClose();
        }}>Salvar</Btn>
      </div>
    </Sheet>
  );
}

function AvatarSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const p = app.profile!;
  return (
    <Sheet open={open} onClose={onClose} title="Avatar">
      <div className="flex flex-col gap-3 text-sm">
        <HeadCapture headUrl={p.avatarUrl} onDone={async (url, blob) => {
          const final = blob ? await store.uploadAvatar(blob) : url;
          await app.saveProfile({ avatarUrl: final });
        }} />
        <Field label="Tipo de corpo">
          <Choice value={p.bodyType} onChange={(v) => app.saveProfile({ bodyType: v })} options={[{ value: 'a', label: 'Reto' }, { value: 'b', label: 'Curvas' }]} />
        </Field>
        <Field label="Estágio inicial" hint="É você quem decide. O estágio atual sobe com o seu progresso.">
          <Choice cols={5} value={String(p.startStage) as '1'} onChange={(v) => app.saveProfile({ startStage: Number(v), stage: Math.max(Number(v), p.stage) })} options={['1', '2', '3', '4', '5'].map((s) => ({ value: s as '1', label: s }))} />
        </Field>
        <label className="flex items-center gap-3">
          <input type="checkbox" className="h-5 w-5" checked={!p.avatarEnabled} onChange={(e) => app.saveProfile({ avatarEnabled: !e.target.checked })} />
          Desligar o avatar e usar só o mascote
        </label>
      </div>
    </Sheet>
  );
}

function ShopSheet({ open, onClose, say }: { open: boolean; onClose: () => void; say: (s: string) => void }) {
  const app = useApp();
  const p = app.profile!;
  const [owned, setOwned] = useState<string[]>([]);
  useEffect(() => {
    if (open) store.ownedItems().then(setOwned);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Loja">
      <p className="mb-3 text-sm text-mute">Acessórios só visuais: não dão vantagem no ranking. Você tem <b className="text-coin">{app.coinBalance}</b> moedas.</p>
      <div className="grid grid-cols-2 gap-2">
        {SHOP.map((it) => {
          const has = owned.includes(it.id);
          const on = p.equipped[it.slot] === it.id;
          return (
            <div key={it.id} className="rounded-[var(--radius)] bg-bg2 p-2 text-center text-sm">
              <div className="mx-auto h-24 w-16 overflow-hidden">
                <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} equipped={{ [it.slot]: it.id }} size={64} />
              </div>
              <div className="font-semibold">{it.name}</div>
              {has ? (
                <Btn variant={on ? 'primary' : 'soft'} className="mt-1 w-full !py-1.5 text-xs" onClick={() => app.saveProfile({ equipped: { ...p.equipped, [it.slot]: on ? undefined : it.id } })}>
                  {on ? 'Usando' : 'Usar'}
                </Btn>
              ) : (
                <Btn className="mt-1 w-full !py-1.5 text-xs" disabled={app.coinBalance < it.price} onClick={async () => {
                  try {
                    await store.buyItem(it.id, it.price);
                    await app.saveProfile({ equipped: { ...p.equipped, [it.slot]: it.id } });
                    setOwned([...owned, it.id]);
                    say(`${it.name} comprado!`);
                  } catch (e) {
                    say((e as Error).message);
                  }
                }}>
                  {it.price} moedas
                </Btn>
              )}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function HouseSheet({ open, onClose, say }: { open: boolean; onClose: () => void; say: (s: string) => void }) {
  const app = useApp();
  const h = app.household;
  const [code, setCode] = useState('');
  const link = h ? `${location.origin}${location.pathname}#/hoje?casa=${h.inviteCode}` : '';
  return (
    <Sheet open={open} onClose={onClose} title="Casa">
      {h ? (
        <div className="flex flex-col gap-3 text-sm">
          <div className="text-lg font-bold">{h.name}</div>
          <div className="flex items-center justify-between rounded-[var(--radius)] bg-bg2 p-3">
            <span>Código de convite</span>
            <button className="font-mono text-lg tracking-widest" onClick={async () => {
              if (navigator.share) await navigator.share({ title: h.name, text: `Entre na nossa casa no Healthy People com o código ${h.inviteCode}`, url: link }).catch(() => undefined);
              else { await navigator.clipboard.writeText(h.inviteCode); say('Código copiado'); }
            }}>{h.inviteCode} ↗</button>
          </div>
          <div className="font-semibold">Quem está na casa ({app.people.length}/6)</div>
          {app.people.map((m) => (
            <div key={m.id} className="flex items-center justify-between">
              <span>{m.displayName}</span>
              <span className="text-xs text-mute">{m.progressPct != null ? `${m.progressPct.toLocaleString('pt-BR')}% da meta` : ''}</span>
            </div>
          ))}
          <p className="text-xs text-mute">A casa vê suas refeições marcadas, exercício e % de progresso. Nunca o seu peso.</p>
          <Btn variant="danger" onClick={async () => {
            if (!confirm('Sair da casa? Você vai precisar entrar em outra ou criar uma nova.')) return;
            await store.leaveHousehold();
            await store.createHousehold(`Casa de ${app.profile!.displayName}`);
            await app.reload();
            onClose();
          }}>Sair da casa</Btn>
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 text-sm">
        <div className="font-semibold">Entrar em outra casa</div>
        <div className="flex gap-2">
          <input className={`${inputCls} uppercase tracking-widest`} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CÓDIGO" />
          <Btn disabled={code.length !== 6} onClick={async () => {
            try {
              await store.joinHousehold(code);
              await app.reload();
              say('Você entrou na casa!');
              onClose();
            } catch (e) {
              say((e as Error).message);
            }
          }}>Entrar</Btn>
        </div>
      </div>
    </Sheet>
  );
}
