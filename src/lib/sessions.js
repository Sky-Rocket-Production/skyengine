// sessions.js — pure helpers for chat sessions (conversation threads with the model).
// A session keeps an ordered message log; the model receives the last `cap` messages
// as context instead of a single standalone prompt.

export function makeSession(now) {
  return { title: '', messages: [], createdAt: now };
}

/** Title for a new session: first 40 chars of its first message. */
export function titleFrom(prompt) {
  return String(prompt || '').slice(0, 40);
}

/** Last `cap` messages as OpenAI-style {role, content} context. */
export function contextOf(session, cap = 12) {
  return (session?.messages || []).slice(-cap).map((m) => ({ role: m.role, content: m.content }));
}

/** Keep at most `cap` messages per session. */
export function capMessages(messages, cap = 100) {
  return (messages || []).slice(-cap);
}