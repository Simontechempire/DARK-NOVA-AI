# DARK NOVA AI

A responsive AI assistant powered by Groq and Google Gemini. Rebuilt for **STORM X / Dark Nova Labs**.

## Features
- Groq + Gemini provider selection and automatic fallback mode.
- Eight personalities: Normal, Funny, Professional, Coder, Anime, Teacher, Hacker and STORM X.
- Server-sent event streaming responses.
- Local conversation history, search, deletion and TXT export.
- Voice input (browser support required) and speech output.
- Text/code, PDF text extraction and image attachments (Gemini image understanding).
- Responsive dark interface for mobile and desktop.
- Health endpoint, request limits, security headers and server-side API keys.

## Requirements
- Node.js 20 or newer.
- At least one provider key: `GROQ_API_KEY` or `GEMINI_API_KEY`.

## Run locally
```bash
npm install
cp .env.example .env
# Add your provider key(s) to .env
npm start
```
Open http://localhost:3000.

## Environment variables
| Name | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | One provider key required | Groq API key |
| `GEMINI_API_KEY` | One provider key required | Google AI Studio API key |
| `PORT` | No | Port supplied by your host; defaults to 3000 |

Never commit `.env` or place API keys in frontend code. Configure secrets in your hosting provider's environment settings.

## Render
- Build command: `npm install`
- Start command: `npm start`
- Add at least one provider key in the service Environment settings.
- Render supplies `PORT` automatically.

## Notes
- Conversation history is stored in the current browser's local storage; it is not synced between devices.
- Text files are read in the browser and sent to the selected AI provider. Image understanding is available through Gemini.
- Browser speech recognition availability varies by browser and device.
- The app does not claim live web search; connect a search provider separately if that capability is needed.

© 2026 DARK NOVA LABS · FOUNDER STORM X
