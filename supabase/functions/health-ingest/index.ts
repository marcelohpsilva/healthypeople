// Recebe o resumo do app Saúde enviado pelo atalho "Sincronizar Saúde".
// Confere o token pessoal (cabeçalho X-Ingest-Token), grava sem duplicar e recalcula as disputas.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';
import { parsePayload } from './parse.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const token = req.headers.get('x-ingest-token') ?? new URL(req.url).searchParams.get('token');
  if (!token) return json({ error: 'token ausente' }, 401);

  const { data: tok } = await admin.from('ingest_tokens').select('profile_id').eq('token_hash', await sha256(token)).maybeSingle();
  if (!tok) return json({ error: 'token inválido ou revogado' }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }
  const { rows, errors } = parsePayload(body as never);
  if (rows.length) {
    const { error } = await admin.from('health_samples').upsert(
      rows.map((r) => ({ ...r, profile_id: tok.profile_id, source: 'watch' })),
      { onConflict: 'profile_id,date,kind,source,ext_key' },
    );
    if (error) return json({ error: error.message }, 500);
  }
  await admin.from('ingest_tokens').update({ last_used: new Date().toISOString() }).eq('profile_id', tok.profile_id);
  await admin.rpc('refresh_contests_for', { p_profile: tok.profile_id });
  return json({ ok: true, saved: rows.length, warnings: errors });
});
