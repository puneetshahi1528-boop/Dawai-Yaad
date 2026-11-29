# Dawai Yaad (दवाई याद)

A voice-first medicine reminder companion for elderly people in India, paired with a real-time family caregiver dashboard.

## Quick Start (Zero Secret Keys)

```bash
npm install
npm run dev
```

- **Web App**: http://localhost:5173
- **Elder Demo Screen**: http://localhost:5173/elder/sharma-ji-demo
- **Family Dashboard**: http://localhost:5173/family
- **API Health**: http://localhost:3001/health

No `.env` file or API keys are required. Demo data (Sharma Ji + 3 medicines + today's doses) is seeded automatically into SQLite on first run.

## Architecture

```mermaid
graph TB
  ROOT["Root: npm run dev (concurrently)"]
  subgraph Web["/web — Vite + React + TS + Tailwind PWA"]
    ELDER["Elder Screen (/elder/:token)"]
    FAMILY["Family Dashboard (/family)"]
    I18N["i18n (/web/src/i18n/hi.json, en.json)"]
  end
  subgraph API["/api — Express + TypeScript + SQLite"]
    ROUTES["REST + SSE (/api/*, /health)"]
    SAFETY["SafetyLayer (red-flags, whitelist answers)"]
    ADAPTERS["Adapter Factory (env-based)"]
    CRON["node-cron (1-min scheduler)"]
    DB["SQLite (better-sqlite3)"]
  end
  ROOT --> Web
  ROOT --> API
  ELDER -->|REST + SSE| ROUTES
  FAMILY -->|REST + SSE| ROUTES
  ROUTES --> SAFETY
  ROUTES --> ADAPTERS
  CRON --> DB
```

### Adapter Architecture

| Interface | Default (Zero Keys) | Optional (via `.env`) |
|---|---|---|
| `IntentEngine` | `RuleBasedEngine` (Hindi/English/Devanagari) | `GeminiEngine` (`GEMINI_API_KEY`) |
| `Notifier` | `MockNotifier` (writes to `notification_log`) | `WhatsAppNotifier` (`TWILIO_SID`) |
| `PrescriptionExtractor` | `MockExtractor` (returns fixture medicines) | `LLMExtractor` (`VISION_API_KEY`) |
| `Repository` | SQLite (`better-sqlite3`) | Supabase SQL in `/docs/supabase-schema.sql` |

Check active adapters anytime at `GET /health`.

## Adding a New Language

1. Copy `web/src/i18n/en.json` to `web/src/i18n/<lang>.json` and translate the strings.
2. Register the new JSON file in `web/src/i18n/index.ts`.

## Running Tests

```bash
npm test
```

Runs 40+ Vitest unit tests covering `SafetyLayer` + `RuleBasedEngine` across `taken`, `snooze`, `skip`, `question`, `symptom`, `red_flag`, `confirm`, and `gibberish` utterances.

## Deploying to Vercel

This repository is pre-configured for one-click Vercel deployment via `vercel.json` and `api/index.ts`:
- **Frontend**: `npm run build -w web` outputs to `web/dist`.
- **Backend**: `api/index.ts` serves `/health` and `/api/*` as a Vercel Serverless Function, using `/tmp/dawai-yaad-data` for SQLite when `VERCEL` is set.
- **No environment variables required** (all mock/rule-based adapters work out of the box). Simply import the GitHub repo in Vercel and click **Deploy**.

## Demo Script

1. Open `/elder/sharma-ji-demo` (no login required).
2. Click **⚡ अगला रिमाइंडर (Demo)** — hears Hindi reminder via `speechSynthesis` and displays pill details + colour/shape.
3. Say **"le li"** (or tap **✅ ले ली**) — app reads back what it understood and asks Yes/No before saving.
4. Tap **हाँ ✅** — dose is saved as `taken` and appears immediately on `/family` via SSE.
5. Say or type **"chakkar aa raha hai"** — shows safety message ("Doctor ko call karein") and creates a family alert.
6. Say or type **"seene mein dard"** — red-flag override triggers immediate **"112 पर कॉल करें"** banner + urgent family alert.
7. Ask **"yeh dawai kiske liye hai?"** — returns **"यह डॉक्टर से पूछना बेहतर होगा"** (never invents medical advice).
8. Use **🔄 डेटा रीसेट** anytime to reset demo data.
