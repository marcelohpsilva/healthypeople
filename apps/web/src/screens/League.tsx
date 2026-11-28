import { motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { METRICS, rankScores, SEASON_LENGTHS, THEMES } from '@hp/core';
import { store, type Contest, type ContestScore, type League, type LeagueMember, type Person, type Season, type WeekRow } from '../data';
import { useApp } from '../state/app';
import { Avatar } from '../components/Avatar';
import { Btn, Sheet, Stars, Toast, inputCls } from '../components/ui';

interface Detail {
  league: League;
  members: LeagueMember[];
  seasons: Season[];
  contests: Contest[];
  entries: { contestId: string; profileId: string }[];
  scores: ContestScore[];
}

export function LeagueScreen() {
  const app = useApp();
  const [params] = useSearchParams();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [d, setD] = useState<Detail | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [weeks, setWeeks] = useState<WeekRow[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState(params.get('code') ?? '');
  const [toast, setToast] = useState<string | null>(null);
  const [newContest, setNewContest] = useState(false);
  const [newSeason, setNewSeason] = useState(false);
  const me = app.userId!;
  const t = THEMES[app.profile!.theme];

  const say = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2500);
  };

  const load = useCallback(async () => {
    const ls = await store.myLeagues();
    setLeagues(ls);
    setPeople(await store.leaguePeople());
    setWeeks(await store.listWeeks());
    setSel((s) => s ?? ls[0]?.id ?? null);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    const league = (await store.myLeagues()).find((l) => l.id === id);
    if (!league) return;
    const [members, seasons] = await Promise.all([store.leagueMembers(id), store.seasons(id)]);
    const contests = await store.contests(seasons.map((s) => s.id));
    const ids = contests.map((c) => c.id);
    const [entries, scores] = await Promise.all([store.entries(ids), store.scores(ids)]);
    setD({ league, members, seasons, contests, entries, scores });
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (sel) loadDetail(sel);
  }, [sel, loadDetail]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) say(ok);
      await load();
      if (sel) await loadDetail(sel);
    } catch (e) {
      say((e as Error).message);
    }
  };

  const person = (id: string) => people.find((p) => p.id === id);
  const current = d?.seasons.find((s) => s.startsOn <= app.today && s.endsOn >= app.today) ?? d?.seasons[0];
  const past = d?.seasons.filter((s) => s.endsOn < app.today) ?? [];
  const isOrganizer = d?.league.organizer === me;
  const myMember = d?.members.find((m) => m.profileId === me);
  const inviteLink = d ? `${location.origin}${location.pathname}#/liga?code=${d.league.code}` : '';

  return (
    <div className="flex flex-col gap-4">
      {leagues.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {leagues.map((l) => (
            <Btn key={l.id} variant={l.id === sel ? 'primary' : 'soft'} className="shrink-0 text-sm" onClick={() => setSel(l.id)}>
              {l.name}
            </Btn>
          ))}
        </div>
      )}

      {d && current ? (
        <>
          <section className="card p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-display text-accent">{d.league.name}</div>
                <div className="text-xs text-mute">
                  {current.name} · {current.startsOn.slice(8)}/{current.startsOn.slice(5, 7)} a {current.endsOn.slice(8)}/{current.endsOn.slice(5, 7)} · {d.members.length} pessoas
                </div>
              </div>
              <button
                className="rounded-[var(--radius)] bg-bg2 px-2 py-1 font-mono text-sm tracking-widest"
                onClick={async () => {
                  if (navigator.share) await navigator.share({ title: d.league.name, text: `Entre na minha liga no Healthy People. Código ${d.league.code}`, url: inviteLink }).catch(() => undefined);
                  else {
                    await navigator.clipboard.writeText(inviteLink);
                    say('Link copiado!');
                  }
                }}
              >
                {d.league.code} ↗
              </button>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={!!myMember?.shareProgress} onChange={(e) => run(() => store.setShareProgress(d.league.id, e.target.checked))} />
              Mostrar meu % de progresso até a meta nesta liga (seu peso nunca aparece)
            </label>
          </section>

          {d.contests.filter((c) => c.seasonId === current.id).map((c) => {
            const metric = METRICS.find((m) => m.id === c.metricId);
            const joined = d.entries.some((e) => e.contestId === c.id && e.profileId === me);
            const rows = rankScores(d.scores.filter((s) => s.contestId === c.id));
            const consentMissing = metric?.requiresConsent && d.entries.filter((e) => e.contestId === c.id).some((e) => !d.members.find((m) => m.profileId === e.profileId)?.shareProgress);
            return (
              <section key={c.id} className="card p-4">
                <div className="mb-1 flex items-center justify-between">
                  <div className="font-semibold">{metric?.label}</div>
                  <Btn variant={joined ? 'soft' : 'primary'} className="!px-3 !py-1.5 text-xs" onClick={() => run(() => store.enterContest(c.id, !joined), joined ? 'Você saiu da disputa' : 'Você entrou!')}>
                    {joined ? 'Sair' : 'Entrar'}
                  </Btn>
                </div>
                <div className="mb-3 text-xs text-mute">
                  {metric?.scoresAs} · fonte: {metric?.source}
                </div>
                {consentMissing && <p className="mb-2 text-xs text-warn">Só pontua quando todos os participantes aceitarem mostrar o % de progresso.</p>}
                {rows.length === 0 && <p className="text-sm text-mute">Ninguém entrou ainda.</p>}
                {rows.map((r, i) => {
                  const p = person(r.profileId);
                  return (
                    <motion.div key={r.profileId} className={`flex items-center gap-3 py-1.5 ${r.profileId === me ? 'font-bold' : ''}`} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.05 }}>
                      <span className="w-6 text-center">{r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank}</span>
                      <div className="h-9 w-9 overflow-hidden rounded-full bg-bg2">
                        {p && <Avatar stage={p.stage} bodyType={p.bodyType} theme={app.profile!.theme} headUrl={p.avatarUrl} equipped={p.equipped} size={36} enabled={p.avatarEnabled} />}
                      </div>
                      <span className="flex-1 truncate">{p?.displayName ?? 'Participante'}</span>
                      <span>{r.points.toLocaleString('pt-BR')}</span>
                    </motion.div>
                  );
                })}
              </section>
            );
          })}

          <div className="grid grid-cols-2 gap-2">
            <Btn variant="soft" onClick={() => setNewContest(true)}>+ Disputa</Btn>
            {isOrganizer && <Btn variant="soft" onClick={() => setNewSeason(true)}>+ Temporada</Btn>}
          </div>

          {past.length > 0 && (
            <section className="card p-4 text-sm">
              <div className="mb-2 font-semibold">Troféus e temporadas passadas</div>
              {past.map((s) => {
                const cs = d.contests.filter((c) => c.seasonId === s.id);
                return (
                  <div key={s.id} className="border-b border-line py-2 last:border-0">
                    <div className="font-semibold">{s.name}</div>
                    {cs.map((c) => {
                      const top = rankScores(d.scores.filter((x) => x.contestId === c.id))[0];
                      return (
                        <div key={c.id} className="text-xs text-mute">
                          Campeão em {METRICS.find((m) => m.id === c.metricId)?.label}: {top ? person(top.profileId)?.displayName : '—'}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </section>
          )}

          {isOrganizer && d.members.length > 1 && (
            <section className="card p-4 text-sm">
              <div className="mb-2 font-semibold">Participantes</div>
              {d.members.filter((m) => m.profileId !== me).map((m) => (
                <div key={m.profileId} className="flex items-center justify-between py-1">
                  <span>{person(m.profileId)?.displayName ?? 'Participante'}</span>
                  <button className="text-xs text-bad" onClick={() => confirm('Remover da liga?') && run(() => store.removeFromLeague(d.league.id, m.profileId), 'Removido')}>
                    remover
                  </button>
                </div>
              ))}
            </section>
          )}
          <button className="text-xs text-mute underline" onClick={() => confirm('Sair desta liga?') && run(async () => { await store.leaveLeague(d.league.id); setSel(null); setD(null); }, 'Você saiu da liga')}>
            sair da liga
          </button>
        </>
      ) : (
        <section className="card p-4 text-sm">
          <div className="font-display mb-2 text-accent">Campeonatos</div>
          <p className="text-mute">Crie uma liga e chame amigos de outras casas. As disputas são sempre relativas à meta de cada um, nunca por kg perdido.</p>
        </section>
      )}

      <section className="card flex flex-col gap-3 p-4">
        <div className="font-semibold">Entrar numa liga</div>
        <div className="flex gap-2">
          <input className={`${inputCls} uppercase tracking-widest`} maxLength={6} placeholder="CÓDIGO" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <Btn disabled={code.length !== 6} onClick={() => run(async () => { const l = await store.joinLeague(code); setSel(l.id); setCode(''); }, 'Bem-vindo à liga!')}>Entrar</Btn>
        </div>
        <div className="font-semibold">Criar uma liga</div>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="Nome da liga" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <Btn disabled={!name.trim()} onClick={() => run(async () => { const l = await store.createLeague(name); setSel(l.id); setName(''); }, 'Liga criada! Compartilhe o código.')}>Criar</Btn>
        </div>
      </section>

      <section className="card p-4 text-sm">
        <div className="mb-2 font-semibold">Histórico de {t.phase.toLowerCase()}s</div>
        {weeks.filter((w) => w.closed).length === 0 && <p className="text-mute">Sua primeira {t.phase.toLowerCase()} fecha no domingo.</p>}
        {weeks.filter((w) => w.closed).reverse().slice(0, 12).map((w) => (
          <div key={w.weekStart} className="flex items-center justify-between py-1">
            <span>
              {w.weekStart.slice(8)}/{w.weekStart.slice(5, 7)}
            </span>
            <span className="text-coin">+{w.coins}</span>
            <Stars n={w.stars} size={16} words={app.profile!.theme === 'games' ? t.star : undefined} />
          </div>
        ))}
      </section>

      <Sheet open={newContest} onClose={() => setNewContest(false)} title="Nova disputa">
        <div className="flex flex-col gap-2">
          {METRICS.map((m) => (
            <Btn key={m.id} variant="soft" className="!flex-col !items-start !gap-0.5 text-left" onClick={() => { setNewContest(false); if (current) run(() => store.createContest(current.id, m.id), 'Disputa criada'); }}>
              {m.label}
              <div className="text-xs font-normal text-mute">{m.scoresAs}</div>
            </Btn>
          ))}
        </div>
      </Sheet>
      <Sheet open={newSeason} onClose={() => setNewSeason(false)} title="Nova temporada">
        <p className="mb-3 text-sm text-mute">Começa na próxima segunda.</p>
        <div className="grid grid-cols-3 gap-2">
          {SEASON_LENGTHS.filter((s) => s.id !== 'month').map((s) => (
            <Btn key={s.id} variant="soft" onClick={() => { setNewSeason(false); if (d) run(() => store.createSeason(d.league.id, `Temporada ${d.seasons.length + 1}`, s.weeks), 'Temporada criada'); }}>
              {s.label}
            </Btn>
          ))}
        </div>
      </Sheet>
      <Toast text={toast} />
    </div>
  );
}
