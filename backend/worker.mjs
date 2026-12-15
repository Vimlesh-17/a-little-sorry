import "../public/questions.js";

const questions = globalThis.teddyQuestions;
const maxBodyBytes = 8192;
const replyIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function readReply(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBodyBytes) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const allowed = request.headers.get("Origin") === env.SITE_ORIGIN && Boolean(env.SITE_ORIGIN);
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    if (allowed) headers["Access-Control-Allow-Origin"] = env.SITE_ORIGIN;
    const json = (value, status) => Response.json(value, { status, headers });

    if (new URL(request.url).pathname !== "/replies") return json({ error: "Not found" }, 404);
    if (!allowed) return json({ error: "Origin not allowed" }, 403);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...headers, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" },
      });
    }
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
      return json({ error: "Expected JSON" }, 415);
    }

    const reply = await readReply(request);
    if (!reply || typeof reply.id !== "string" || !replyIdPattern.test(reply.id)
      || !Array.isArray(reply.answers) || reply.answers.length !== questions.length
      || !reply.answers.every((answer) => answer === "Yes" || answer === "No")
      || (reply.note !== undefined && (typeof reply.note !== "string" || reply.note.length > 1000))) {
      return json({ error: "Invalid reply" }, 400);
    }

    const id = reply.id.toLowerCase();
    const timestamp = new Date().toISOString();
    const record = { id, timestamp, answers: questions.map((question, index) => ({ question, answer: reply.answers[index] })) };
    if (reply.note?.trim()) record.note = reply.note.trim();

    try {
      await env.REPLIES.prepare(
        "INSERT INTO replies (id, timestamp, response_json) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING",
      ).bind(id, timestamp, JSON.stringify(record)).run();
      return json({ ok: true, id }, 200);
    } catch (error) {
      console.error("Reply database write failed", error);
      return json({ error: "Reply could not be saved" }, 503);
    }
  },
};
