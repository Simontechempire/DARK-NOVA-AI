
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
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const GROQ_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const GEMINI_MODEL = "gemini-3.8-flash";

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant"
];

function sendEvent(res, data) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}

function formatMessages(messages, provider) {
  return messages.map((message) => ({
    role:
      message.role === "ai" || message.role === "assistant"
        ? provider === "gemini"
          ? "model"
          : "assistant"
        : "user",
    content: message.text || message.content || ""
  }));
}

async function getGroqModel() {
  const key = process.env.GROQ_API_KEY;

  if (!key) {
    throw new Error("GROQ_API_KEY is missing in Render environment.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/models",
    {
      headers: {
        Authorization: `Bearer ${key}`
      }
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Groq model lookup failed (${response.status}): ${detail}`);
  }

  const result = await response.json();
  const available = (result.data || [])
    .filter((item) => item.active !== false)
    .map((item) => item.id);

  const selected = GROQ_MODELS.find((id) => available.includes(id));

  if (selected) return selected;

  throw new Error(
    "No supported Groq chat model was found for this API key."
  );
}

async function streamGroq(messages, res) {
  const key = process.env.GROQ_API_KEY;

  if (!key) {
    throw new Error("GROQ_API_KEY is missing.");
  }

  const model = await getGroqModel();

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      model,
      messages: formatMessages(messages, "groq"),
      stream: true
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Groq API ${response.status}: ${detail}`);
  }

  await readSSE(response, (data) => {
    if (data === "[DONE]") return;

    const json = JSON.parse(data);
    const text = json.choices?.[0]?.delta?.content;

    if (text) sendEvent(res, { text });
  });
}

async function streamGemini(messages, res) {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    throw new Error("GEMINI_API_KEY is missing.");
  }

  const contents = messages.map((message) => ({
    role:
      message.role === "ai" || message.role === "assistant"
        ? "model"
        : "user",
    parts: [
      {
        text: message.text || message.content || ""
      }
    ]
  }));

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key
      },
      body: JSON.stringify({ contents })
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini API ${response.status}: ${detail}`);
  }

  await readSSE(response, (data) => {
    if (data === "[DONE]") return;

    const json = JSON.parse(data);
    const text =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("") || "";

    if (text) sendEvent(res, { text });
  });
}

async function readSSE(response, onData) {
  if (!response.body) {
    throw new Error("Provider returned an empty response stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();

        if (!trimmed.startsWith("data:")) continue;

        const data = trimmed.slice(5).trim();

        if (!data) continue;

        try {
          onData(data);
        } catch (error) {
          if (data !== "[DONE]") throw error;
        }
      }
    }

    buffer += decoder.decode();

    if (buffer.trim().startsWith("data:")) {
      const data = buffer.trim().slice(5).trim();
      if (data && data !== "[DONE]") onData(data);
    }
  } finally {
    reader.releaseLock();
  }
}

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    app: "DARK NOVA AI",
    version: "2.2.0",
    providers: {
      groq: Boolean(process.env.GROQ_API_KEY),
      gemini: Boolean(process.env.GEMINI_API_KEY)
    }
  });
});

app.post("/api/chat", async (req, res) => {
  const { model = "auto", messages } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({
      error: "A valid messages array is required."
    });
  }

  const selectedModel = ["groq", "gemini", "auto"].includes(model)
    ? model
    : "auto";

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  try {
    if (selectedModel === "groq") {
      await streamGroq(messages, res);
    } else if (selectedModel === "gemini") {
      await streamGemini(messages, res);
    } else {
      try {
        await streamGemini(messages, res);
      } catch (geminiError) {
        console.error("Gemini failed:", geminiError.message);

        sendEvent(res, {
          error: "Gemini failed: " + geminiError.message
        });

        return res.end();
      }
    }

    sendEvent(res, { done: true });
    return res.end();

  } catch (error) {
    console.error("Chat error:", error);

    sendEvent(res, {
      error: error.message || "Unknown server error."
    });

    return res.end();
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`DARK NOVA AI running on port ${PORT}`);
});
  
