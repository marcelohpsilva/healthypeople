import { useEffect, useState } from 'react';
import { store } from '../data';
import { Btn } from '../components/ui';

// Link do iCloud do atalho "Sincronizar Saúde" (gerado uma vez no iPhone, ver docs/atalho-saude.md).
const SHORTCUT_URL = import.meta.env.VITE_SHORTCUT_URL as string | undefined;

export function WatchSetup() {
  const [token, setToken] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    store.ingestStatus().then(setLast).catch(() => undefined);
  }, []);

  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  if (store.mode === 'local') return <p className="text-sm text-mute">A ponte do Watch precisa do servidor. Ela funciona assim que o Supabase estiver conectado.</p>;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        Um atalho do iPhone lê o app Saúde e envia um resumo para o app, toda noite às 23h e ao terminar um treino no Watch. Não custa nada e não precisa de app nativo.
      </p>
      <div className="rounded-[var(--radius)] bg-bg2 p-3">
        <b>1. Gere seu token pessoal</b>
        <p className="text-xs text-mute">Ele aparece uma vez só. Gerar outro invalida o anterior.</p>
        {token ? (
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-card p-2 text-xs">{token}</code>
            <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => copy('token', token)}>{copied === 'token' ? 'Copiado' : 'Copiar'}</Btn>
          </div>
        ) : (
          <Btn className="mt-2 w-full" onClick={async () => {
            try {
              setToken(await store.rotateIngestToken());
            } catch (e) {
              setErr((e as Error).message);
            }
          }}>{last ? 'Gerar novo token' : 'Gerar token'}</Btn>
        )}
      </div>
      <div className="rounded-[var(--radius)] bg-bg2 p-3">
        <b>2. Instale o atalho "Sincronizar Saúde"</b>
        {SHORTCUT_URL ? (
          <>
            <p className="text-xs text-mute">Ao adicionar, o Atalhos pede o token: cole o que você copiou.</p>
            <a href={SHORTCUT_URL} className="mt-2 block rounded-[var(--radius)] bg-accent p-3 text-center font-semibold text-white">Instalar atalho</a>
          </>
        ) : (
          <p className="text-xs text-mute">O link de instalação ainda não foi configurado. Monte o atalho seguindo o guia do projeto (docs/atalho-saude.md) e use este endereço:</p>
        )}
        <div className="mt-2 flex items-center gap-2">
          <code className="flex-1 break-all rounded bg-card p-2 text-xs">{store.ingestUrl()}</code>
          <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => copy('url', store.ingestUrl())}>{copied === 'url' ? 'Copiado' : 'Copiar'}</Btn>
        </div>
      </div>
      <div className="rounded-[var(--radius)] bg-bg2 p-3">
        <b>3. Ligue as automações</b>
        <ol className="mt-1 list-decimal pl-5 text-xs">
          <li>Atalhos → Automação → + → <b>Horário</b>: todo dia às 23:00 → executar "Sincronizar Saúde" → <b>Executar Imediatamente</b>.</li>
          <li>Atalhos → Automação → + → <b>Apple Watch</b> (treino): ao terminar qualquer treino → executar "Sincronizar Saúde" → <b>Executar Imediatamente</b>.</li>
        </ol>
      </div>
      <p className="text-xs text-mute">Última sincronização: {last ? new Date(last).toLocaleString('pt-BR') : 'nunca'}</p>
      <Btn variant="danger" onClick={async () => {
        if (!confirm('Revogar o token? O atalho para de funcionar até você gerar outro.')) return;
        await store.revokeIngestToken();
        setToken(null);
        setLast(null);
      }}>Revogar token</Btn>
      {err && <p className="text-bad">{err}</p>}
    </div>
  );
}
