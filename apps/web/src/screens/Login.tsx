import { useState } from 'react';
import { motion } from 'framer-motion';
import { store } from '../data';
import { Btn, inputCls } from '../components/ui';
import { Mascot } from '../components/Avatar';

// Login por código de 6 dígitos (ajuste A1): funciona dentro do app instalado na tela inicial.
export function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await store.sendCode(email.trim().toLowerCase());
      setStep('code');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    setErr(null);
    // Se a conexão travar, não deixa a tela presa em "Entrando…".
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Demorou demais para entrar. Confira a internet e tente de novo.')), 20000));
    try {
      await Promise.race([store.verifyCode(email.trim().toLowerCase(), code), timeout]);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-sm flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Mascot theme="arcade" size={96} mood="cheer" />
        <h1 className="font-display glow text-2xl text-accent">HEALTHY PEOPLE</h1>
        <p className="text-mute">Seu cardápio da semana virou jogo.</p>
      </div>
      {step === 'email' ? (
        <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), send())}>
          <input className={inputCls} type="email" inputMode="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Btn disabled={busy || !email.includes('@')} type="submit">
            {busy ? 'Enviando…' : 'Receber código'}
          </Btn>
          {store.mode === 'local' && <p className="text-center text-xs text-warn">Modo prévia: os dados ficam só neste aparelho. Qualquer código serve.</p>}
        </form>
      ) : (
        <motion.form initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), verify())}>
          <p className="text-center text-sm">
            Mandamos um código de 6 dígitos para <b>{email}</b>. Copie do email e cole aqui.
          </p>
          <input
            className={`${inputCls} text-center text-2xl tracking-[0.5em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <Btn disabled={busy || (store.mode === 'supabase' && code.length !== 6)} type="submit">
            {busy ? 'Entrando…' : 'Entrar'}
          </Btn>
          <Btn variant="ghost" type="button" onClick={() => setStep('email')}>
            Trocar email
          </Btn>
        </motion.form>
      )}
      {err && <p className="text-center text-sm text-bad">{err}</p>}
    </div>
  );
}
