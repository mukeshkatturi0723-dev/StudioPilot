# StudioPilot AI — Imagine. Create. Refine.

**StudioPilot** is a full-stack conversational AI creative studio built for generating, editing, and organizing studio-grade visuals. It pairs a **Gemini intent-planning & prompt-architecture layer** with a **multi-model `fal.ai` execution engine** (`FLUX.1 [schnell]`, `FLUX.1 [dev]`, `Nano Banana 2.1`, and `GPT Image 2` + Edit variants), backed by **Firebase Authentication** (Google + 1-click Guest Mode) and **Cloud Firestore**.

---

## Author & Links

- **Developer:** Mukesh Katturi
- **Email:** [mukeshkatturi0723@gmail.com](mailto:mukeshkatturi0723@gmail.com)
- **GitHub:** [https://github.com/mukeshkatturi0723-dev](https://github.com/mukeshkatturi0723-dev)

---

## Key Capabilities

- **Intelligent Intent Classification & Prompt Planning (`POST /api/assistant/plan`):**
  - Powered by **Google Gemini (`gemini-3.5-flash-lite`)** with deterministic fallback guardrails.
  - Distinguishes greetings, brainstorming, template discovery, and prompt improvements from actual image generation/editing requests so casual chat never wastes generation credits.
  - Expands short ideas with entity/location/lighting context (e.g., *"RMS Titanic at Vizag RK Beach"*) and surfaces an **Original vs Enhanced prompt + Routing** breakdown in chat.
- **Deterministic Multi-Model Router (`server/config/modelRegistry.ts`):**
  - Routes automatically (or manually) across **6 authorized `fal.ai` endpoints** (`fal-ai/flux/schnell`, `fal-ai/flux/dev`, `google/nano-banana-2.1`, `openai/gpt-image-2`, `google/nano-banana-2.1/edit`, `openai/gpt-image-2/edit`) with live SSE queue streaming.
  - Supports **Try model ▾** directly below generated images to compare outputs across models.
- **Interactive Before / After Edit Comparison:**
  - Editing any image (via reference upload, `"Edit"`, or conversational follow-up like *"make it golden hour"*) renders an inline draggable **Before / After comparison slider**, plus a full-screen zoom/pan lightbox viewer.
- **Curated Explore Gallery (26 Real-Artwork Templates) & Prompt Generator:**
  - Organized into **4 clean categories**: `Design` (including typography-free visual backdrops), `Festival`, `Celebrations`, and `Others` — with calendar-aware upcoming festival picks.
  - Clicking any template opens a 1-click **Editable Prompt & Design Studio** (`Customize This Design`, `Create in Your Own Way`, `Generate Similar`) plus the structured **Prompt Generator**.
- **Minimal 5-Item Workspace Navigation + `Ctrl+K` Command Palette:**
  - **Home**, **Explore**, **Projects**, **Recent Chats**, and **MySpace** (consolidated Profile, Settings, PWA Install, Clear History, and permanent Delete Account).
  - Route-level code-splitting (`React.lazy` + `Suspense`), responsive mobile bottom navigation, and full **PWA** installability (`manifest.webmanifest` + `sw.js`).
- **Security & Cost Safeguards:**
  - `FAL_KEY`, `GEMINI_API_KEY`, and Firebase Admin credentials stay strictly server-side.
  - Per-user Firebase ID token verification (`requireFirebaseAuth`), sliding-window rate limiting, SHA-256 duplicate-request locking, and strict `https://` URL sanitization before Firestore persistence.

---

## System Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite UI (Home, Chat, Explore, MySpace)"] -->|"Ctrl+K / SSE / REST + Firebase ID Token"| API["Express API (/api/* or Vercel Serverless)"]
  API -->|"1. Classify & Plan"| Gemini["Gemini Creative Assistant (gemini-3.5-flash-lite)"]
  API -->|"2. Route & Lock"| Router["Model Registry + Duplicate Lock"]
  Router -->|"3. Stream Queue"| Fal["fal.ai Models (FLUX, Nano Banana 2.1, GPT Image 2)"]
  API -->|"4. Persist"| DB["Cloud Firestore (Users, Conversations, Projects, Generations)"]
```

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide React
- **Backend:** Node.js (`>=22.18`), Express, Multer, CORS, dotenv, Vercel Serverless (`api/index.ts`)
- **AI & Media:** `@fal-ai/client`, Google Gemini API (`gemini-3.5-flash-lite`)
- **Auth & Database:** Firebase Authentication (Google + Anonymous Guest upgradeable to Google) & Cloud Firestore

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set:
   - `FAL_KEY` (server-side fal.ai API key)
   - `GEMINI_API_KEY` (free Google AI Studio key for intent & prompt planning)
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
   - Optional server-side Firebase Admin credentials (`GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_SERVICE_ACCOUNT_JSON`) for Cloud Firestore sync & permanent account deletion.

3. **Run development servers (frontend + backend):**
   ```bash
   npm run dev:all
   ```

4. **Typecheck & production build:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## Deploying to Vercel

1. Push the repository to GitHub (`https://github.com/mukeshkatturi0723-dev`).
2. Import the project in **Vercel** (uses `vercel.json` for Vite SPA + `/api/*` serverless routing).
3. Add all environment variables from `.env.example` in **Vercel → Project Settings → Environment Variables** (`FAL_KEY`, `GEMINI_API_KEY`, `VITE_FIREBASE_*`, and `FIREBASE_SERVICE_ACCOUNT_JSON`).
4. Add your Vercel production domain to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In and Guest Mode work seamlessly.
