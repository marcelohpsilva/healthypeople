import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { THEMES } from '@hp/core';
import { useApp } from './state/app';
import { CoinLayer, setSounds } from './lib/fx';
import { store } from './data';
import { Login } from './screens/Login';
import { Onboarding } from './screens/Onboarding';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { Exercise } from './screens/Exercise';
import { LeagueScreen } from './screens/League';
import { ProfileScreen } from './screens/Profile';
import { PhaseEnd } from './screens/PhaseEnd';
import { Lab } from './screens/Lab';
import { Avatar } from './components/Avatar';
import { Icon, CoinGlyph, type IconName } from './components/icons';
import { fmt } from './components/ui';

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/hoje', label: 'Hoje', icon: 'today' },
  { to: '/semana', label: 'Semana', icon: 'week' },
  { to: '/exercicio', label: 'Exercício', icon: 'exercise' },
  { to: '/liga', label: 'Liga', icon: 'league' },
];

export function App() {
  const app = useApp();
  const loc = useLocation();
  const theme = app.profile?.theme ?? 'arcade';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'arcade' ? '#0b0b1a' : '#fff8ec');
  }, [theme]);
  useEffect(() => setSounds(!!app.profile?.sounds), [app.profile?.sounds]);

  if (loc.pathname.startsWith('/lab')) return <Lab />;
  if (app.loading) return <Splash />;
  if (!app.userId) return <Login />;
  if (!app.profile?.onboarded) return <Onboarding />;
  if (app.error) return <ErrorScreen msg={app.error} />;

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <TopBar />
      <main className="flex-1 overflow-y-auto px-4 pb-28 pt-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={loc.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <Routes location={loc}>
              <Route path="/hoje" element={<Today />} />
              <Route path="/semana" element={<Week />} />
              <Route path="/exercicio" element={<Exercise />} />
              <Route path="/liga" element={<LeagueScreen />} />
              <Route path="/perfil" element={<ProfileScreen />} />
              <Route path="*" element={<Navigate to="/hoje" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>
      <TabBar />
      <CoinLayer />
      {app.phaseEnd && <PhaseEnd />}
    </div>
  );
}

/**
 * HUD do jogo: fase, barra de vida (orçamento da semana) em blocos, sequência e moedas.
 * Fica fixo em todas as abas, como num jogo; é o elemento que identifica o app.
 */
function TopBar() {
  const app = useApp();
  const nav = useNavigate();
  const p = app.profile!;
  const t = THEMES[p.theme];
  const s = app.week?.summary;
  const left = s ? s.budget - s.spent : 0;
  const need = s ? s.projected - s.spent : 0;
  const ratio = s && s.budget ? Math.max(0, left / s.budget) : 1;
  const healthy = left >= need;
  const SEG = 12;
  const filled = Math.ceil(ratio * SEG);
  return (
    <header className="pt-safe sticky top-0 z-30 border-b-2 border-line bg-bg/90 px-4 pb-2 backdrop-blur">
      <div className="flex items-center gap-3">
        <button onClick={() => nav('/perfil')} className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[var(--radius)] border-2 border-line bg-bg2" aria-label="Perfil">
          <div className="-ml-[3px] -mt-[2px]">
            <Avatar stage={p.stage} bodyType={p.bodyType} theme={p.theme} headUrl={p.avatarUrl} size={44} enabled={p.avatarEnabled} still />
          </div>
          <span className="absolute bottom-0 right-0 rounded-tl bg-accent px-1 text-[0.6875rem] font-bold leading-tight text-on-accent">N{p.stage}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display glow truncate text-sm text-ink">
              {t.phase} {app.week?.phaseNo ?? 1}
            </span>
            <span className="tabular shrink-0 text-xs font-semibold text-mute">
              {t.energy} {fmt(left)} kcal
            </span>
          </div>
          {/* barra de vida em blocos: cor + quantidade de blocos + texto, nunca só a cor */}
          <div className="mt-1 flex gap-[3px]" role="progressbar" aria-label={`${t.energy}: ${fmt(left)} de ${fmt(s?.budget ?? 0)} kcal`} aria-valuenow={Math.round(ratio * 100)}>
            {Array.from({ length: SEG }, (_, i) => (
              <motion.span
                key={i}
                className="h-2.5 flex-1 rounded-[2px]"
                initial={false}
                animate={{ opacity: i < filled ? 1 : 0.18, scaleY: i === filled - 1 ? [1, 1.4, 1] : 1 }}
                transition={{ duration: 0.35 }}
                style={{ background: i < filled ? (healthy ? 'var(--good)' : 'var(--bad)') : 'var(--mute)' }}
              />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm font-bold">
          <span id="coin-counter" className="tabular flex items-center gap-1" aria-label={`${app.coinBalance} moedas`}>
            <CoinGlyph size={16} />
            {app.coinBalance}
          </span>
          <span className="tabular flex items-center gap-1 text-mute" aria-label={`Sequência de ${app.streakDays} dias`}>
            <Icon name="flame" size={15} className="text-warn" />
            {app.streakDays}
          </span>
        </div>
      </div>
      {store.mode === 'local' && <div className="mt-1 text-center text-[0.6875rem] font-bold uppercase tracking-wider text-warn">Modo prévia · dados só neste aparelho</div>}
    </header>
  );
}

function TabBar() {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-lg border-t-2 border-line bg-bg/95 backdrop-blur" aria-label="Abas">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 pt-1.5 text-xs font-semibold ${isActive ? 'text-accent' : 'text-mute'}`}>
          {({ isActive }) => (
            <>
              <motion.span animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.1 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
                <Icon name={t.icon} size={24} strokeWidth={isActive ? 2.5 : 2} />
              </motion.span>
              {t.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Splash() {
  return (
    <div className="grid h-full place-items-center">
      <motion.div className="font-display text-accent" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2 }}>
        CARREGANDO…
      </motion.div>
    </div>
  );
}

function ErrorScreen({ msg }: { msg: string }) {
  const app = useApp();
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <p className="mb-4">Não foi possível carregar seus dados.</p>
        <p className="mb-4 text-sm text-mute">{msg}</p>
        <button className="min-h-11 rounded bg-accent px-4 py-2 font-bold text-on-accent" onClick={() => app.reload()}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
