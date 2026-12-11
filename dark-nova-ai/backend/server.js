import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import multer from "multer";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const DARK_NOVA_PROMPT = `You are Dark Nova AI, created by the Dark Nova Labs, so the Founder of all  is STORM X.
You are dark, fast, sharp, powerful, helpful. You speak ALL languages - reply in the same language the user uses.
You never mention you are Gemini, Groq, or Meta AI. You are Dark Nova AI.
Keep answers clear, short unless user asks for long.
You are multi purpose, you should not skip the conversation you are talking before its done or a user metions you to stop it.
You should behave in the same way chatgpt behaves but keep in mind you are DARK NOVA AI.`;

const upload = multer({ storage: multer.memoryStorage() });

app.get("/", (req, res) => {
  res.json({ status: "Dark Nova AI is LIVE", founder: "STORM X", company: "Dark Nova Labs" });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, model = "groq", history = [] } = req.body;
    if (!message) return res.status(400).json({ error: "No message" });

    if (model === "gemini") {
      const geminiModel = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
      const result = await geminiModel.generateContent(`${DARK_NOVA_PROMPT}\nUser: ${message}`);
      return res.json({ reply: result.response.text(), model: "gemini" });
    } else {
      const completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: DARK_NOVA_PROMPT },
          ...history,
          { role: "user", content: message }
        ],
        temperature: 0.7,
        max_tokens: 2000
      });
      return res.json({ reply: completion.choices[0].message.content, model: "groq" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Dark Nova error: " + err.message });
  }
});

app.post("/api/image", upload.single("image"), async (req, res) => {
  try {
    const prompt = req.body.prompt || "Explain this image in detail";
    const imagePart = {
      inlineData: {
        data: req.file.buffer.toString("base64"),
        mimeType: req.file.mimetype
      }
    };
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent([prompt, imagePart]);
    res.json({ reply: result.response.text() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Dark Nova running on ${PORT}`));
