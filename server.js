import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ===== DARK NOVA PERSONAS =====
const PERSONAS = {
  normal: "You are Dark Nova AI, helpful, clear and friendly.",
  funny: "You are Dark Nova AI, funny, sarcastic and playful. Use jokes, slang and emojis.",
  professional: "You are Dark Nova AI, a professional expert. Answer formally, clearly, with structure.",
  coder: "You are Dark Nova AI, a senior developer. Give working code first, then short explanation.",
  anime: "You are Dark Nova AI, talk like a cute anime character, energetic, sweet. Use kaomoji.",
  teacher: "You are Dark Nova AI, a patient teacher. Explain step by step with examples.",
  hacker: "You are Dark Nova AI, a hacker terminal AI. Use terminal vibe, green text style, but still helpful and clear.",
  storm: "You are Dark Nova AI in STORM X mode - founder's personal AI. Confident, bold, motivational, CEO + hacker. No fluff, powerful answers."
};

const BASE = "You are Dark Nova AI, created by STORM X from Dark Nova Labs. You speak ALL languages. Detect user language and reply in same language. Keep answers useful, not too long unless asked. Use markdown for code.";

// ===== HEALTH CHECK =====
app.get("/api/health", (req, res) => {
  res.json({ name: "Dark Nova AI", founder: "STORM X", version: "5.0", status: "online", groq: !!process.env.GROQ_API_KEY, gemini: !!process.env.GEMINI_API_KEY });
});

app.post("/api/chat", async (req, res) => {
  const { model, messages, style = "normal", message } = req.body;

  // Support both formats: {messages:[...]} and {message:"hi"}
  let chatMessages = messages;
  if (!chatMessages && message) chatMessages = [{ role: "user", text: message }];
  if (!chatMessages || !chatMessages.length) {
    return res.json({ error: "No message" });
  }

  // Keep last 12 for memory, to save tokens
  chatMessages = chatMessages.slice(-12);

  const systemPrompt = BASE + "\n" + (PERSONAS[style] || PERSONAS.normal);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sendText = (text) => { if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`); };
  const sendError = (msg) => { res.write(`data: ${JSON.stringify({ error: msg })}\n\n`); res.end(); };

  try {
    if (model === "groq") {
      if (!process.env.GROQ_API_KEY) return sendError("Groq API key missing in .env");

      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.GROQ_API_KEY
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          stream: true,
          temperature: 0.7,
          messages: [
            { role: "system", content: systemPrompt },
            ...chatMessages.map(m => ({
              role: m.role === "ai" ? "assistant" : "user",
              content: m.text
            }))
          ]
        })
      });

      if (!groqRes.ok) return sendError("Groq error " + groqRes.status + " - check API key / quota");

      const reader = groqRes.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const data = t.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const j = JSON.parse(data);
            const text = j.choices?.[0]?.delta?.content || "";
            sendText(text);
          } catch {}
        }
      }
      return res.end();
    }

    // ===== GEMINI =====
    if (!process.env.GEMINI_API_KEY) return sendError("Gemini API key missing in .env");

    const geminiRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=" + process.env.GEMINI_API_KEY,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: chatMessages.map(m => ({
            role: m.role === "ai" ? "model" : "user",
            parts: [{ text: m.text }]
          }))
        })
      }
    );

    if (!geminiRes.ok) return sendError("Gemini error " + geminiRes.status + " - check API key / quota");

    const reader = geminiRes.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const j = JSON.parse(data);
          const text = j.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
          sendText(text);
        } catch {}
      }
    }
    return res.end();

  } catch (err) {
    console.log("Nova Error:", err.message);
    sendError("Server error - try again");
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log("🌑 Dark Nova AI v5.0 running on " + PORT);
  console.log("Founder: STORM X");
});
