// Sugere, em uma frase, como encaixar o rebalanceamento nos próximos pratos.
// A conta é feita no aparelho; a IA só redige a dica. Se falhar, o app mostra uma dica padrão.
import { corsHeaders, json } from '../_shared/cors.ts';
import { generateJSON, GeminiUnavailable } from '../_shared/gemini.ts';

const SCHEMA = { type: 'OBJECT', properties: { tip: { type: 'STRING' } }, required: ['tip'] };
const SYSTEM = `Você é um assistente de cardápio. Recebe quantas kcal por dia serão reduzidas e os pratos planejados.
Sugira em até 2 frases curtas, em português do Brasil, como reduzir essas kcal mantendo a proteína
(ex.: menos arroz, mais salada). Sem julgamentos e sem termos médicos.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { perDay, dishes } = await req.json();
    const names = (Array.isArray(dishes) ? dishes : []).slice(0, 10).map((d: unknown) => String(d).slice(0, 80));
    const out = (await generateJSON(
      [{ text: `Reduzir cerca de ${Math.round(Number(perDay))} kcal por dia. Pratos: ${names.join('; ')}` }],
      SCHEMA, SYSTEM,
    )) as { tip: string };
    return json(out);
  } catch (e) {
    if (e instanceof GeminiUnavailable) return json({ error: 'ia_indisponivel' }, 503);
    return json({ error: String(e) }, 500);
  }
});
