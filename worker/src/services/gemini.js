const API = 'https://generativelanguage.googleapis.com/v1beta';
const COOLDOWN_MS = { quota: 60_000, error: 15_000 };
const coolingUntil = new Map(); // per-isolate: skip a model briefly after it fails

const headers = (env) => ({ 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY });

export const hasGemini = (env) => Boolean(env.GEMINI_API_KEY);

export function modelList(env) {
  return String(env.GEMINI_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
}

function outputText(interaction) {
  return (interaction.steps || [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');
}

/** Tries each configured model in order. Returns { json, model } or null when all are unavailable. */
export async function generateJson(env, { system, input, schema }) {
  const deadline = Date.now() + 20_000;
  for (const model of modelList(env)) {
    if ((coolingUntil.get(model) || 0) > Date.now()) continue;
    const remaining = deadline - Date.now();
    if (remaining < 2_000) break;
    try {
      const res = await fetch(`${API}/interactions`, {
        method: 'POST',
        headers: headers(env),
        signal: AbortSignal.timeout(Math.min(remaining, 12_000)),
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: system,
          input,
          response_format: { type: 'text', mime_type: 'application/json', schema },
          generation_config: { thinking_level: 'low', max_output_tokens: 4096 },
        }),
      });
      if (!res.ok) {
        coolingUntil.set(model, Date.now() + (res.status === 429 ? COOLDOWN_MS.quota : COOLDOWN_MS.error));
        console.warn(`Gemini ${model} answered ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data.status && data.status !== 'completed') continue;
      return { json: JSON.parse(outputText(data)), model };
    } catch (err) {
      console.warn(`Gemini ${model} failed: ${err.name}`);
    }
  }
  return null;
}

/** Embeds texts at 768 dimensions. Returns arrays of numbers, or null on any failure. */
export async function embedTexts(env, texts) {
  if (!hasGemini(env) || texts.length === 0) return null;
  const model = `models/${env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2'}`;
  try {
    const res = await fetch(`${API}/${model}:batchEmbedContents`, {
      method: 'POST',
      headers: headers(env),
      signal: AbortSignal.timeout(texts.length > 1 ? 25_000 : 5_000),
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model,
          content: { parts: [{ text }] },
          output_dimensionality: 768,
        })),
      }),
    });
    if (!res.ok) {
      console.warn(`Gemini embeddings answered ${res.status}`);
      return null;
    }
    const vectors = ((await res.json()).embeddings || []).map((e) => e.values);
    return vectors.length === texts.length ? vectors : null;
  } catch (err) {
    console.warn(`Gemini embeddings failed: ${err.name}`);
    return null;
  }
}
