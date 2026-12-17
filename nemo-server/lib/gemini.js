// Thin Gemini REST client with JSON-schema output and model fallback.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const models = (prefer = []) =>
  [...prefer, process.env.GEMINI_MODEL, process.env.GEMINI_FALLBACK_MODEL, 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(
    (m, i, a) => m && a.indexOf(m) === i,
  );

export class AIError extends Error {
  constructor(message, status = 502, code = 'ai_error') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * @param {object} o
 * @param {string} o.system
 * @param {Array<{role:'user'|'model', parts:any[]}>} o.contents
 * @param {object} [o.schema]
 * @param {number} [o.temperature]
 */
export async function generate({ system, contents, schema, temperature = 0.4, timeoutMs = 55000, prefer = [] }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError('AI is not configured on the server (missing GEMINI_API_KEY).', 500, 'no_key');
  let lastErr;
  const started = Date.now();
  // each model gets a second try after a short pause: Gemini 503s ("high demand") are usually momentary
  const attempts = models(prefer).flatMap((m) => [m, m]);
  let busy = false;
  for (const model of attempts) {
    if (busy) await new Promise((r) => setTimeout(r, 1200));
    busy = false;
    const left = timeoutMs - (Date.now() - started);
    if (left < 4000) break;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), left);
    try {
      const call = (thinking) =>
        fetch(`${BASE}/${model}:generateContent`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            generationConfig: {
              temperature,
              // keep latency low: these tasks need speed, not long reasoning
              ...(thinking ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
              ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}),
            },
          }),
        });
      let res = await call(true);
      let json = await res.json().catch(() => ({}));
      if (res.status === 400 && /thinking/i.test(json?.error?.message || '')) {
        res = await call(false);
        json = await res.json().catch(() => ({}));
      }
      if (!res.ok) {
        busy = res.status === 503 || res.status === 429;
        const msg = res.status === 503 ? 'Nemo is a little busy right now. Please try again in a few seconds.' : json?.error?.message || `HTTP ${res.status}`;
        lastErr = new AIError(msg, res.status === 429 ? 429 : 502, res.status === 429 ? 'rate_limited' : 'ai_error');
        // try the next model on missing model / overload / quota
        if ([404, 429, 500, 503].includes(res.status)) continue;
        throw lastErr;
      }
      const cand = json.candidates?.[0];
      const text = cand?.content?.parts?.map((p) => p.text || '').join('') ?? '';
      if (!text) {
        lastErr = new AIError(cand?.finishReason === 'SAFETY' ? 'Nemo could not answer that one.' : 'Empty AI response.', 502);
        continue;
      }
      if (!schema) return { text, model };
      try {
        return { data: JSON.parse(text), model };
      } catch {
        const m = text.match(/\{[\s\S]*\}/);
        if (m) return { data: JSON.parse(m[0]), model };
        lastErr = new AIError('AI returned malformed data.', 502);
      }
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new AIError('The AI took too long to respond.', 504, 'timeout') : e;
      if (e instanceof AIError && ![404, 429, 500, 502, 503].includes(e.status)) throw e;
    } finally {
      clearTimeout(t);
    }
  }
  if (lastErr?.code === 'rate_limited') throw new AIError('Nemo is getting a lot of questions right now. Please try again in a minute.', 429, 'rate_limited');
  throw lastErr ?? new AIError('AI unavailable.');
}
