import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pdfParse from "pdf-parse";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const PERSONAS = {
  normal: "You are DARK NOVA AI, a helpful, accurate and friendly assistant.",
  funny: "You are DARK NOVA AI in Funny mode. Be playful, witty and entertaining without being cruel.",
  professional: "You are DARK NOVA AI in Professional mode. Be precise, polished and well structured.",
  coder: "You are DARK NOVA AI in Coder mode, a senior software engineer. Provide secure, runnable code and explain important decisions.",
  anime: "You are DARK NOVA AI in Anime mode. Be upbeat, expressive and kind, with occasional anime-style expressions.",
  teacher: "You are DARK NOVA AI in Teacher mode. Explain patiently, step by step, using simple examples.",
  hacker: "You are DARK NOVA AI in Hacker mode. Use a concise terminal-inspired voice while remaining ethical and safe.",
  storm: "You are DARK NOVA AI in STORM X mode. Be confident, strategic, direct and motivating. Founder identity: STORM X."
};
const SYSTEM = "You are DARK NOVA AI, created by STORM X at Dark Nova Labs. Detect the user's language and reply in that language. Be truthful about uncertainty and never claim to have performed actions you cannot perform. Use Markdown and fenced code blocks when useful.";

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", "data:", "https:"], connectSrc: ["'self'"], fontSrc: ["'self'", "data:"],
  objectSrc: ["'none'"], frameAncestors: ["'none'"]
}}}));
app.use(express.json({ limit: "12mb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));

app.get("/api/health", (_req, res) => res.json({
  name: "DARK NOVA AI", version: "2.0.0", status: "online",
  providers: { groq: Boolean(process.env.GROQ_API_KEY), gemini: Boolean(process.env.GEMINI_API_KEY) }
}));

function sendEvent(res, payload) { res.write(`data: ${JSON.stringify(payload)}\n\n`); }
function cleanMessages(input) {
  if (!Array.isArray(input)) return [];
  return input.slice(-20).filter(m =>
    m && ["user", "assistant", "ai"].includes(m.role) &&
    typeof m.text === "string" && m.text.trim()
  ).map(m => ({ role: m.role === "ai" ? "assistant" : m.role, text: m.text.slice(0, 20000) }));
}
function parseSseLine(line, provider) {
  if (!line.startsWith("data:")) return "";
  const raw = line.slice(5).trim();
  if (!raw || raw === "[DONE]") return "";
  try {
    const data = JSON.parse(raw);
    if (provider === "groq") return data.choices?.[0]?.delta?.content || "";
    return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  } catch { return ""; }
}
async function streamProvider(provider, messages, style, attachment, res, signal) {
  const system = SYSTEM + "\n" + (PERSONAS[style] || PERSONAS.normal);
  let url, headers = { "Content-Type": "application/json" }, body;
  if (provider === "groq") {
    if (!process.env.GROQ_API_KEY) throw new Error("Groq API key is not configured.");
    url = "https://api.groq.com/openai/v1/chat/completions";
    headers.Authorization = `Bearer ${process.env.GROQ_API_KEY}`;
    const conversation = [{ role: "system", content: system }, ...messages.map(m => ({ role: m.role, content: m.text }))];
    if (attachment?.text) conversation.push({ role: "user", content: "Attached file content:\n" + attachment.text.slice(0, 30000) });
    body = { model: "llama-3.3-70b-versatile", stream: true, temperature: 0.7, messages: conversation };
  } else {
    if (!process.env.GEMINI_API_KEY) throw new Error("Gemini API key is not configured.");
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=" + encodeURIComponent(process.env.GEMINI_API_KEY);
    const contents = messages.map((m, i) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.text }, ...(i === messages.length - 1 && attachment?.image ? [{ inline_data: { mime_type: attachment.mime, data: attachment.image } }] : [])]
    }));
    if (attachment?.text) contents[contents.length - 1].parts.push({ text: "Attached file content:\n" + attachment.text.slice(0, 30000) });
    body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.7 } };
  }
  const upstream = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal });
  if (!upstream.ok) {
    const detail = (await upstream.text()).slice(0, 700);
    throw new Error(`${provider.toUpperCase()} request failed (${upstream.status}): ${detail}`);
  }
  if (!upstream.body) throw new Error("AI provider returned an empty response.");
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const text = parseSseLine(line.trim(), provider);
      if (text) sendEvent(res, { text });
    }
  }
  const last = parseSseLine(buffer.trim(), provider);
  if (last) sendEvent(res, { text: last });
}

app.post("/api/chat", async (req, res) => {
  const messages = cleanMessages(req.body?.messages);
  const style = String(req.body?.style || "normal").slice(0, 30);
  const requested = ["groq", "gemini", "auto"].includes(req.body?.model) ? req.body.model : "auto";
  const attachment = req.body?.attachment;
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ error: "Send a valid user message to begin." });
  }
  if (attachment && (typeof attachment !== "object" ||
      (attachment.text && typeof attachment.text !== "string") ||
      (attachment.image && (typeof attachment.image !== "string" || attachment.image.length > 8_000_000)) ||
      (attachment.pdf && (typeof attachment.pdf !== "string" || attachment.pdf.length > 7_000_000)))) {
    return res.status(400).json({ error: "Invalid attachment." });
  }
  if (attachment?.pdf) {
    try {
      const parsed = await pdfParse(Buffer.from(attachment.pdf, "base64"));
      attachment.text = [attachment.text || "", parsed.text || ""].filter(Boolean).join("\\n");
      delete attachment.pdf;
      if (!attachment.text.trim()) return res.status(400).json({ error: "No readable text was found in that PDF." });
    } catch {
      return res.status(400).json({ error: "Could not read this PDF. Try a text-based PDF." });
    }
  }
  const available = {
    groq: Boolean(process.env.GROQ_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY)
  };
  const order = requested === "auto"
    ? ["gemini", "groq"].filter(p => available[p])
    : [requested];
  if (!order.length || !order.some(p => available[p])) {
    return res.status(503).json({ error: "No AI provider is configured. Add GROQ_API_KEY or GEMINI_API_KEY to your environment." });
  }
  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no"
  });
  res.flushHeaders?.();
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  let completed = false;
  for (const provider of order) {
    if (!available[provider]) continue;
    try {
      await streamProvider(provider, messages, style, attachment, res, controller.signal);
      sendEvent(res, { done: true, provider });
      completed = true;
      break;
    } catch (error) {
      if (controller.signal.aborted) break;
      if (provider === order[order.length - 1]) sendEvent(res, { error: error.message || "AI provider error." });
    }
  }
  if (!completed && !controller.signal.aborted && order.length === 0) sendEvent(res, { error: "No configured AI provider." });
  if (!res.writableEnded) res.end();
});

app.use(express.static(path.join(root, "public"), { extensions: ["html"] }));
app.get("*", (_req, res) => res.sendFile(path.join(root, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`🌑 DARK NOVA AI v2.0 listening on port ${PORT} | Founder: STORM X`));
