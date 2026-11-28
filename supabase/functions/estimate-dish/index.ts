// Estima calorias e macros de um prato de fora a partir de foto e/ou uma linha de texto.
// A foto não é guardada: vai para a IA e o app guarda só o resultado.
import { corsHeaders, json } from '../_shared/cors.ts';
import { generateJSON, GeminiUnavailable } from '../_shared/gemini.ts';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    kcal_low: { type: 'INTEGER' },
    kcal_high: { type: 'INTEGER' },
    protein_g: { type: 'INTEGER' },
    carbs_g: { type: 'INTEGER' },
    fat_g: { type: 'INTEGER' },
    fiber_g: { type: 'INTEGER' },
    confidence: { type: 'STRING', enum: ['baixa', 'média', 'alta'] },
    notes: { type: 'STRING' },
  },
  required: ['name', 'kcal_low', 'kcal_high', 'protein_g', 'carbs_g', 'fat_g', 'confidence'],
};

const SYSTEM = `Você estima calorias e macronutrientes de uma refeição a partir de uma foto e/ou descrição curta.
Responda em português do Brasil. Estime a porção visível inteira (o que a pessoa comeu).
Dê uma faixa de kcal honesta (kcal_low a kcal_high), com largura de 20% a 40% conforme a incerteza.
Macros em gramas para o meio da faixa. "notes" com no máximo uma frase sobre o que mais pesa na conta.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const { image, mime, text } = await req.json();
    if (!image && !text) return json({ error: 'Envie uma foto ou uma descrição.' }, 400);
    if (image && image.length > 1_500_000) return json({ error: 'Foto grande demais.' }, 413);
    const parts: unknown[] = [];
    if (image) parts.push({ inline_data: { mime_type: mime ?? 'image/jpeg', data: image } });
    parts.push({ text: `Descrição: ${String(text ?? '').slice(0, 200) || '(sem descrição)'}` });
    const out = (await generateJSON(parts, SCHEMA, SYSTEM)) as Record<string, number | string>;
    const low = Math.max(0, Number(out.kcal_low));
    const high = Math.max(low, Number(out.kcal_high));
    return json({ ...out, kcal_low: low, kcal_high: high });
  } catch (e) {
    if (e instanceof GeminiUnavailable) return json({ error: 'ia_indisponivel', message: 'A IA está fora agora. Busque o prato na biblioteca ou digite as kcal.' }, 503);
    console.error(e);
    return json({ error: 'erro', message: String(e) }, 500);
  }
});
