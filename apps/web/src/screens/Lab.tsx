import { useEffect, useRef, useState } from 'react';
import { addDays, toISODate } from '@hp/core';
import { cartoonHead, detectHead, dishPhotoBase64, loadImage } from '../avatar/face';
import { store, type HealthRow } from '../data';
import { Btn, inputCls } from '../components/ui';

// Laboratório das 3 premissas do escopo (testadas na primeira semana):
// 1) recorte do rosto numa selfie comum; 2) Gemini grátis estima bem; 3) Atalhos envia os dados do Saúde.

export function Lab() {
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    store.currentUserId().then(setUid);
  }, []);
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 pt-safe">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-accent">Laboratório</h1>
        <a href="#/hoje" className="text-sm underline">voltar</a>
      </div>
      <p className="text-sm text-mute">Testes das premissas do escopo. Os resultados ficam só neste aparelho.</p>
      <FaceTest />
      {uid ? <GeminiTest /> : <p className="card p-4 text-sm">Entre no app para testar o Gemini e o Atalhos.</p>}
      {uid && <ShortcutTest />}
    </div>
  );
}

function FaceTest() {
  const [rows, setRows] = useState<{ name: string; ok: boolean; score: number; url: string | null; ms: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const run = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    const out: typeof rows = [];
    for (const f of [...files].slice(0, 10)) {
      const t0 = performance.now();
      const img = await loadImage(f);
      const r = await detectHead(img).catch(() => null);
      const url = r ? cartoonHead(img, r.crop, 128).toDataURL() : null;
      out.push({ name: f.name, ok: !!r, score: r?.score ?? 0, url, ms: Math.round(performance.now() - t0) });
      setRows([...out]);
    }
    setBusy(false);
  };
  const ok = rows.filter((r) => r.ok).length;
  return (
    <section className="card flex flex-col gap-3 p-4 text-sm">
      <b>1. Recorte do rosto (meta: 10 selfies com luz e fundo variados)</b>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => run(e.target.files)} />
      <Btn onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Processando…' : 'Escolher até 10 fotos'}</Btn>
      {rows.length > 0 && <div className="font-semibold">Achou o rosto em {ok} de {rows.length}. Confira se cada recorte ficou bom.</div>}
      <div className="grid grid-cols-5 gap-2">
        {rows.map((r) => (
          <div key={r.name} className="text-center text-[10px]">
            {r.url ? <img src={r.url} className="w-full" alt="" /> : <div className="grid aspect-square place-items-center rounded bg-bad/30">✗</div>}
            {r.ok ? `${Math.round(r.score * 100)}%` : 'sem rosto'} · {r.ms} ms
          </div>
        ))}
      </div>
    </section>
  );
}

interface GRow { text: string; real: number; low: number; high: number; ms: number; err?: string }
const GKEY = 'hp-lab-gemini';

function GeminiTest() {
  const [rows, setRows] = useState<GRow[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(GKEY) ?? '[]');
    } catch {
      return [];
    }
  });
  const [text, setText] = useState('');
  const [real, setReal] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const save = (r: GRow[]) => {
    setRows(r);
    try {
      localStorage.setItem(GKEY, JSON.stringify(r));
    } catch {
      /* ok */
    }
  };
  const run = async () => {
    setBusy(true);
    const t0 = performance.now();
    try {
      const img = photo ? await dishPhotoBase64(photo) : null;
      const r = await store.estimateDish({ image: img?.data, mime: img?.mime, text });
      save([...rows, { text: r.name + (text ? ` (${text})` : ''), real: Number(real), low: r.kcal_low, high: r.kcal_high, ms: Math.round(performance.now() - t0) }]);
    } catch (e) {
      save([...rows, { text, real: Number(real), low: 0, high: 0, ms: Math.round(performance.now() - t0), err: (e as Error).message }]);
    }
    setText('');
    setReal('');
    setPhoto(null);
    setBusy(false);
  };
  const valid = rows.filter((r) => !r.err && r.real > 0);
  const inside = valid.filter((r) => r.real >= r.low && r.real <= r.high).length;
  const mape = valid.length ? valid.reduce((a, r) => a + Math.abs((r.low + r.high) / 2 - r.real) / r.real, 0) / valid.length : 0;
  return (
    <section className="card flex flex-col gap-3 p-4 text-sm">
      <b>2. Gemini grátis (meta: 20 pratos reais vs. rótulo ou tabela)</b>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
      <Btn variant="soft" onClick={() => input.current?.click()}>{photo ? `📷 ${photo.name}` : '📷 Foto do prato'}</Btn>
      <input className={inputCls} placeholder="Uma linha sobre o prato" value={text} onChange={(e) => setText(e.target.value)} />
      <input className={inputCls} inputMode="numeric" placeholder="kcal reais (rótulo ou tabela)" value={real} onChange={(e) => setReal(e.target.value.replace(/\D/g, ''))} />
      <Btn onClick={run} disabled={busy || (!photo && !text) || !real}>{busy ? 'Estimando…' : 'Testar'}</Btn>
      <div className="font-semibold">
        {rows.length}/20 pratos · real dentro da faixa em {inside}/{valid.length} · erro médio {(mape * 100).toFixed(0)}% · falhas {rows.filter((r) => r.err).length}
      </div>
      {rows.slice().reverse().map((r, i) => (
        <div key={i} className="border-b border-line py-1 text-xs">
          {r.err ? <span className="text-bad">Erro: {r.err}</span> : <>{r.text}: {r.low}–{r.high} kcal (real {r.real}) · {r.ms} ms</>}
        </div>
      ))}
      {rows.length > 0 && <button className="text-xs underline" onClick={() => save([])}>limpar</button>}
    </section>
  );
}

function ShortcutTest() {
  const [rows, setRows] = useState<HealthRow[] | null>(null);
  const load = async () => {
    const today = toISODate(new Date());
    setRows((await store.listHealth(addDays(today, -3), today)).filter((r) => r.source === 'watch'));
  };
  useEffect(() => {
    load();
  }, []);
  const kinds = ['exercise_minutes', 'steps', 'active_energy', 'sleep_hours', 'workout'] as const;
  const label = { exercise_minutes: 'Minutos de exercício', steps: 'Passos', active_energy: 'Energia ativa', sleep_hours: 'Sono', workout: 'Treinos' };
  return (
    <section className="card flex flex-col gap-2 p-4 text-sm">
      <b>3. Atalhos → Saúde (últimos 3 dias)</b>
      {kinds.map((k) => {
        const got = rows?.filter((r) => r.kind === k) ?? [];
        return (
          <div key={k} className="flex justify-between">
            <span>{got.length ? '✅' : '⬜'} {label[k]}</span>
            <span className="text-mute">{got.map((g) => `${g.date.slice(8)}: ${Math.round(g.value * 10) / 10}`).join(' · ')}</span>
          </div>
        );
      })}
      <Btn variant="soft" onClick={load}>Atualizar</Btn>
    </section>
  );
}
