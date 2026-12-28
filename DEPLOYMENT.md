# StudioPilot Production Deployment Guide

## 1. Firebase Setup (Authentication + Cloud Firestore)

StudioPilot uses **Firebase Authentication** (Google Sign-In + Anonymous Guest Mode with account linking) and **Cloud Firestore**.

1. **Enable Auth Providers** in [Firebase Console](https://console.firebase.google.com/project/studiopilot-7a0b9/authentication/providers):
   - **Google** (enabled)
   - **Anonymous** (enabled)
2. **Add Authorized Domains** in **Firebase Console → Authentication → Settings → Authorized domains** (without `https://`, port, or path):
   - `studiopilot-vinsi.vercel.app`
   - `localhost`
   - `studiopilot-7a0b9.firebaseapp.com`
   - Any custom or preview domain you deploy to
3. **Deploy Firestore Rules & Indexes** (optional via CLI):
   ```bash
   npx firebase-tools@latest deploy --only firestore:rules,firestore:indexes --project studiopilot-7a0b9
   ```

---

## 2. Vercel Deployment

### Environment Variables in Vercel Project Settings
Add these values in **Vercel Dashboard → Project Settings → Environment Variables** (never commit `.env` or service account files):

**Frontend (Vite build-time — redeploy after changing):**
- `VITE_FIREBASE_API_KEY` = your Firebase Web App API key
- `VITE_FIREBASE_AUTH_DOMAIN` = `studiopilot-7a0b9.firebaseapp.com`
- `VITE_FIREBASE_PROJECT_ID` = `studiopilot-7a0b9`
- `VITE_FIREBASE_APP_ID` = your Firebase Web App ID

**Backend (Serverless runtime):**
- `FAL_KEY` = your `fal.ai` API key
- `GEMINI_API_KEY` = your Google AI Studio API key (optional, for Gemini NLU & prompt enhancer)
- `FIREBASE_PROJECT_ID` = `studiopilot-7a0b9`
- `FIREBASE_SERVICE_ACCOUNT_JSON` = raw or base64-encoded Firebase service account JSON (or set `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`)
- `CORS_ORIGIN` = `https://studiopilot-vinsi.vercel.app` (Vercel preview/production URLs are also added automatically)
