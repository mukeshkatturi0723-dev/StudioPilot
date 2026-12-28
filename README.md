# StudioPilot — Imagine. Create. Refine.

Hey there! I built **StudioPilot** as a calm, conversational AI creative studio where you can go from a rough two-word idea to a finished poster, invitation, product shot, or edited image in seconds.

**Live Demo:** [https://studiopilot-vinsi.vercel.app](https://studiopilot-vinsi.vercel.app)

> **Note:** I built StudioPilot as part of my intern interview assessment. The `fal.ai` API key powering image generation on the live demo was provided by **gostudio.ai** and has limited usage/credits, so please keep test generations mindful.

Instead of forcing you to learn complicated prompt engineering or fill out long forms, StudioPilot uses **Google Gemini** under the hood to understand what you mean—including the current date (so asking for a *"New Year party invitation"* in December 2026 automatically targets **2027**), whether you're chatting, tweaking the current image, or starting something brand new—and routes your request to the best **`fal.ai`** image model automatically.

---

## Why I Built It

Most AI image tools either dump raw, generic results when you type a short human prompt, or overwhelm you with dozens of sliders before you can create anything. I wanted something that feels like chatting with a real creative director:

- Type a quick thought and hit **Generate**, or tap the inbuilt **Enhance** button right inside the chat bar to preview and tweak the expanded prompt first.
- Keep the conversation going naturally—say *"change the background to royal blue"* or *"add 9:00 PM"* to modify the picture you just made, or switch topics anytime to start a fresh design.
- Install it on desktop or mobile as a **PWA** and pick up right where you left off with Google Sign-In or 1-click Guest Mode.

---

## What It Can Do

- **Conversational Gemini NLU & Inbuilt Prompt Enhancer:** Multi-turn chat continuity that knows the difference between casual questions, edits to your current image, and brand-new creations—with date-aware reasoning and zero wasted credits on greetings.
- **Smart Multi-Model Routing (`fal.ai`):** Automatically picks and falls back across 6 models (`FLUX.1 [schnell]`, `FLUX.1 [dev]`, `Nano Banana 2.1`, `GPT Image 2`, plus `Nano Banana 2.1 Edit` and `GPT Image 2 Edit`) with live SSE progress streaming.
- **Clean Image Preview & Before/After Slider:** Every generated image gives you quick **Expand**, **Edit**, **Download**, and **Inspect (`!`)** actions—plus a clean full-screen zoom/pan viewer and an inline Before/After comparison slider when editing.
- **Curated Explore Templates:** 26 ready-to-customize templates across **Design**, **Festival**, **Celebrations**, and **Others**—scroll down from Home or open **Explore** to remix any design in your own words.
- **Projects, Recent Chats & MySpace:** Organize creations into projects, jump anywhere with `Ctrl+K`, switch Dark/Light themes, and sign in with **Firebase Authentication** (Google Popup or Anonymous Guest upgradeable to Google) backed by **Cloud Firestore**.
- **Installable PWA:** Works smoothly on desktop and mobile with offline shell caching (`manifest.webmanifest` + `sw.js`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide React
- **Backend:** Node.js, Express, Multer, `esbuild` bundle for Vercel Serverless (`api/index.js`)
- **AI & Image Generation:** Google Gemini API (`gemini-3.5-flash-lite`) + `@fal-ai/client`
- **Auth & Database:** Firebase Authentication & Cloud Firestore

---

## Running Locally

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/mukeshkatturi0723-dev/StudioPilot.git
   cd StudioPilot
   npm install
   ```

2. **Set up `.env`:**
   Copy `.env.example` to `.env` and fill in your keys:
   - `FAL_KEY` — your server-side fal.ai API key
   - `GEMINI_API_KEY` — your Google AI Studio key for intent & prompt planning
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` — your Firebase Web App config
   - Optional: `FIREBASE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS`) for Cloud Firestore sync

3. **Start both frontend and backend:**
   ```bash
   npm run dev:all
   ```

4. **Typecheck & build for production:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## Author

- **Mukesh Katturi**
- **Live Demo:** [https://studiopilot-vinsi.vercel.app](https://studiopilot-vinsi.vercel.app)
- **GitHub:** [https://github.com/mukeshkatturi0723-dev](https://github.com/mukeshkatturi0723-dev)
- **Email:** [mukeshkatturi0723@gmail.com](mailto:mukeshkatturi0723@gmail.com)
