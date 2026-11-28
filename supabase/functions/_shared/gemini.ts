// Única porta para o Gemini. A chave fica só nos segredos do Supabase.
// Nunca enviar dados pessoais: só a foto do prato e o texto digitado.
const KEY = Deno.env.get('GEMINI_API_KEY');
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';

export class GeminiUnavailable extends Error {}

export async function generateJSON(parts: unknown[], schema: unknown, system: string): Promise<unknown> {
  if (!KEY) throw new GeminiUnavailable('GEMINI_API_KEY não configurada');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
    }),
  });
  if (res.status === 429 || res.status >= 500) throw new GeminiUnavailable(`Gemini ${res.status}`);
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new GeminiUnavailable('resposta vazia');
  return JSON.parse(text);
}
