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

const TABS = [
  { to: '/hoje', label: 'Hoje', icon: '◉' },
  { to: '/semana', label: 'Semana', icon: '▦' },
  { to: '/exercicio', label: 'Exercício', icon: '◎' },
  { to: '/liga', label: 'Liga', icon: '♛' },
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
    <div className="crt mx-auto flex h-full max-w-lg flex-col">
      <TopBar />
      <main className="flex-1 overflow-y-auto px-4 pb-28">
        <AnimatePresence mode="wait">
          <motion.div
            key={loc.pathname}
            initial={{ opacity: 0, x: 30, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -30, scale: 0.98 }}
            transition={{ duration: 0.22 }}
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

function TopBar() {
  const app = useApp();
  const nav = useNavigate();
  const t = THEMES[app.profile!.theme];
  return (
    <header className="pt-safe flex items-center justify-between px-4 pb-2">
      <div>
        <div className="font-display glow text-accent">
          {t.phase} {app.week?.phaseNo ?? 1}
        </div>
        {store.mode === 'local' && <div className="mt-0.5 inline-block rounded-full bg-warn px-2 text-[10px] font-bold text-black">MODO PRÉVIA</div>}
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 text-sm font-bold" title="Sequência">
          <span>🔥</span>
          {app.streakDays}
        </div>
        <div id="coin-counter" className="flex items-center gap-1 text-sm font-bold text-coin">
          <span className="inline-block h-4 w-4 rounded-full border-2 border-black/20 bg-coin" />
          {app.coinBalance}
        </div>
        <button onClick={() => nav('/perfil')} className="h-10 w-10 overflow-hidden rounded-full border-2 border-line bg-bg2" aria-label="Perfil">
          <div className="-mt-1 scale-[0.9]">
            <Avatar stage={app.profile!.stage} bodyType={app.profile!.bodyType} theme={app.profile!.theme} headUrl={app.profile!.avatarUrl} size={40} enabled={app.profile!.avatarEnabled} />
          </div>
        </button>
      </div>
    </header>
  );
}

function TabBar() {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-lg border-t-2 border-line bg-bg/95 backdrop-blur">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 pt-2 text-xs ${isActive ? 'text-accent' : 'text-mute'}`}>
          {({ isActive }) => (
            <>
              <motion.span animate={{ scale: isActive ? 1.25 : 1, y: isActive ? -2 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="text-xl leading-none">
                {t.icon}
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
        <button className="rounded bg-accent px-4 py-2 text-white" onClick={() => app.reload()}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
