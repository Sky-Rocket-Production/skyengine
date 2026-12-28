// model.js — call an OpenAI-compatible model endpoint (FreeLLMAPI).
// FreeLLMAPI base e.g.: https://xxx.trycloudflare.com (via Cloudflare Tunnel from your machine).

/** Normalise a pasted URL to .../v1/chat/completions (accepts several shapes). */
export function completionsUrl(base) {
  let u = String(base).trim().replace(/\/+$/, '');
  if (u.endsWith('/chat/completions')) return u;
  if (u.endsWith('/v1')) return `${u}/chat/completions`;
  return `${u}/v1/chat/completions`;
}

/**
 * Raw completion: returns the full assistant message ({content, tool_calls})
 * so callers can drive an agent loop. `tools` passes OpenAI tool definitions.
 * @param {object} o { modelUrl, apiKey, modelName, prompt, messages, tools, timeoutMs }
 */
export async function runModelRaw({ modelUrl, apiKey, modelName = 'auto', prompt, messages, tools, timeoutMs = 120000 }) {
  if (!modelUrl) throw new Error('modelUrl not configured');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(completionsUrl(modelUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: modelName,
        messages: messages || [{ role: 'user', content: prompt }],
        ...(tools ? { tools } : {}),
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`model ${res.status}: ${body.slice(0, 200)}`);
    }
    const data = await res.json();
    const msg = data?.choices?.[0]?.message;
    if (!msg) throw new Error('model returned an unexpected response');
    return msg;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Run the model with a prompt or a full conversation context.
 * @param {object} o { modelUrl, apiKey, modelName, prompt, messages, timeoutMs }
 */
export async function runModel(o) {
  const msg = await runModelRaw(o);
  const content = msg.content;
  if (content == null && !(msg.tool_calls || []).length) throw new Error('model returned an unexpected response');
  return typeof content === 'string' ? content : JSON.stringify(content ?? '');
}