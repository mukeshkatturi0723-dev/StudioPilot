// server/app.ts
import cors from "cors";
import express from "express";
import fs2 from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// server/config/env.ts
import "dotenv/config";
function detectFirebaseCredentialSource() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson && rawJson.length > 0) return "service-account-json";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) return "service-account-fields";
  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (gac && gac.length > 0) return "google-application-credentials";
  if (process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT) return "adc";
  return "none";
}
function getServerConfig() {
  const port = Number(process.env.PORT) || 3001;
  const rawOrigins = process.env.CORS_ORIGIN || "http://localhost:5173";
  const originSet = new Set(
    rawOrigins.split(",").map((origin) => origin.trim()).filter(Boolean)
  );
  if (process.env.VERCEL_URL?.trim()) {
    originSet.add(`https://${process.env.VERCEL_URL.trim()}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    originSet.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  const corsOrigins = Array.from(originSet);
  const falKey = process.env.FAL_KEY?.trim() ?? "";
  const openAiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const reasoningProvider = geminiKey.length > 0 ? "gemini" : openAiKey.length > 0 ? "openai" : null;
  const firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || process.env.GOOGLE_CLOUD_PROJECT?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim() || null;
  const firebaseCredentialSource = detectFirebaseCredentialSource();
  const authConfigured = Boolean(
    firebaseProjectId || firebaseCredentialSource !== "none"
  );
  const dbPersistentCloud = Boolean(
    firebaseProjectId && firebaseCredentialSource !== "none"
  );
  const rateLimitMaxPerMin = Math.max(
    1,
    Number(process.env.RATE_LIMIT_MAX_PER_MIN) || 30
  );
  return {
    port,
    corsOrigins,
    falKeyConfigured: falKey.length > 0,
    reasoningConfigured: reasoningProvider !== null,
    reasoningProvider,
    firebaseProjectId,
    firebaseCredentialSource,
    authConfigured,
    dbProvider: "firestore",
    dbPersistentCloud,
    rateLimitMaxPerMin
  };
}
function getFalApiKey() {
  const key = process.env.FAL_KEY?.trim();
  return key && key.length > 0 ? key : void 0;
}

// server/middleware/rateLimit.ts
var WINDOW_MS = 6e4;
var ipBuckets = /* @__PURE__ */ new Map();
function createRateLimiter() {
  return (req, res, next) => {
    const limit = getServerConfig().rateLimitMaxPerMin;
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const bucket = ipBuckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);
    if (bucket.timestamps.length >= limit) {
      res.status(429).json({
        error: "RATE_LIMITED",
        message: `Too many requests. Please wait a moment (limit: ${limit}/min).`
      });
      return;
    }
    bucket.timestamps.push(now);
    ipBuckets.set(ip, bucket);
    if (ipBuckets.size > 1e3) {
      for (const [key, entry] of ipBuckets) {
        if (entry.timestamps.every((ts) => now - ts >= WINDOW_MS)) {
          ipBuckets.delete(key);
        }
      }
    }
    next();
  };
}
var inFlightLocks = /* @__PURE__ */ new Set();
function acquireDuplicateLock(key) {
  if (inFlightLocks.has(key)) return false;
  inFlightLocks.add(key);
  return true;
}
function releaseDuplicateLock(key) {
  inFlightLocks.delete(key);
}

// server/routes/agent.ts
import { Router } from "express";

// server/services/firebaseAdmin.ts
import fs from "node:fs";
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
var cachedApp = null;
var cachedDb = null;
var cachedInitError = null;
function stripWrappingQuotes(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function parseServiceAccountJson(raw) {
  const trimmed = stripWrappingQuotes(raw);
  const decoded = trimmed.startsWith("{") ? trimmed : Buffer.from(trimmed, "base64").toString("utf8");
  const parsed = JSON.parse(decoded);
  const projectId = String(parsed.project_id ?? parsed.projectId ?? "").trim();
  const clientEmail = String(parsed.client_email ?? parsed.clientEmail ?? "").trim();
  const privateKey = String(parsed.private_key ?? parsed.privateKey ?? "").replace(/\\n/g, "\n").trim();
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields (project_id, client_email, private_key)."
    );
  }
  return {
    projectId,
    clientEmail,
    privateKey
  };
}
function getFirebaseAdminApp() {
  if (cachedApp) return cachedApp;
  if (getApps().length > 0) {
    cachedApp = getApps()[0];
    return cachedApp;
  }
  const config = getServerConfig();
  cachedInitError = null;
  try {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      const sa = parseServiceAccountJson(rawJson);
      cachedApp = initializeApp({
        credential: cert(sa),
        projectId: config.firebaseProjectId || sa.projectId
      });
      return cachedApp;
    }
    const clientEmail = stripWrappingQuotes(process.env.FIREBASE_CLIENT_EMAIL ?? "");
    const privateKeyRaw = stripWrappingQuotes(process.env.FIREBASE_PRIVATE_KEY ?? "");
    if (clientEmail && privateKeyRaw && config.firebaseProjectId) {
      cachedApp = initializeApp({
        credential: cert({
          projectId: config.firebaseProjectId,
          clientEmail,
          privateKey: privateKeyRaw.replace(/\\n/g, "\n")
        }),
        projectId: config.firebaseProjectId
      });
      return cachedApp;
    }
    const gacPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
    if (gacPath) {
      if (!fs.existsSync(gacPath)) {
        cachedInitError = `GOOGLE_APPLICATION_CREDENTIALS file not found at "${gacPath}".`;
        return null;
      }
      cachedApp = initializeApp({
        credential: applicationDefault(),
        projectId: config.firebaseProjectId ?? void 0
      });
      return cachedApp;
    }
    if (config.firebaseCredentialSource === "adc") {
      cachedApp = initializeApp({
        credential: applicationDefault(),
        projectId: config.firebaseProjectId ?? void 0
      });
      return cachedApp;
    }
    if (config.firebaseProjectId) {
      cachedApp = initializeApp({
        projectId: config.firebaseProjectId
      });
      return cachedApp;
    }
    return null;
  } catch (err) {
    cachedInitError = err instanceof Error ? err.message : "Failed to initialize Firebase Admin SDK.";
    console.error("[Firebase Admin] Initialization error:", cachedInitError);
    return null;
  }
}
function getFirebaseAdminAuth() {
  const app = getFirebaseAdminApp();
  return app ? getAuth(app) : null;
}
function getFirebaseAdminDb() {
  const config = getServerConfig();
  if (config.firebaseCredentialSource === "none") {
    return null;
  }
  const app = getFirebaseAdminApp();
  if (!app) return null;
  if (!cachedDb) {
    cachedDb = getFirestore(app);
    try {
      cachedDb.settings({ ignoreUndefinedProperties: true });
    } catch {
    }
  }
  return cachedDb;
}
function getFirebaseAdminStatus() {
  const config = getServerConfig();
  return {
    projectIdConfigured: Boolean(config.firebaseProjectId),
    credentialSource: config.firebaseCredentialSource,
    authReady: Boolean(config.firebaseProjectId || config.firebaseCredentialSource !== "none"),
    firestoreReady: Boolean(
      config.firebaseProjectId && config.firebaseCredentialSource !== "none"
    ),
    initError: cachedInitError
  };
}

// server/middleware/firebaseAuth.ts
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}
function deriveAccountType(provider) {
  if (provider === "anonymous") return "anonymous";
  if (provider === "google.com") return "google";
  return "email";
}
function mapDecodedToken(decoded) {
  const signInProvider = decoded.firebase?.sign_in_provider ?? "anonymous";
  const isAnonymous = signInProvider === "anonymous";
  const email = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";
  const fallbackName = isAnonymous ? "Guest Creator" : email ? email.split("@")[0] : "Creator";
  const name = typeof decoded.name === "string" && decoded.name.trim() ? decoded.name.trim() : fallbackName;
  const photoURL = typeof decoded.picture === "string" && decoded.picture.startsWith("https://") ? decoded.picture : null;
  return {
    uid: decoded.uid,
    email,
    name,
    photoURL,
    emailVerified: Boolean(decoded.email_verified),
    signInProvider,
    accountType: deriveAccountType(signInProvider),
    isAnonymous
  };
}
async function requireFirebaseAuth(req, res, next) {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    res.status(503).json({
      error: "AUTH_NOT_CONFIGURED",
      message: "Firebase Authentication is not configured on the server. Set FIREBASE_PROJECT_ID and server credentials."
    });
    return;
  }
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Authentication token is required."
    });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = mapDecodedToken(decoded);
    next();
  } catch (err) {
    const code = err?.code ?? "";
    if (code === "auth/id-token-expired") {
      res.status(401).json({
        error: "TOKEN_EXPIRED",
        message: "Your session has expired. Please refresh or sign in again."
      });
      return;
    }
    if (code === "auth/id-token-revoked") {
      res.status(401).json({
        error: "TOKEN_REVOKED",
        message: "Your session was revoked. Please sign in again."
      });
      return;
    }
    res.status(401).json({
      error: "INVALID_TOKEN",
      message: "Your session token is invalid. Please sign in again."
    });
  }
}

// server/services/errorUtils.ts
import { ApiError } from "@fal-ai/client";

// server/config/modelRegistry.ts
var AUTHORIZED_TEXT_TO_IMAGE_MODELS = [
  "fal-ai/flux/schnell",
  "fal-ai/flux/dev",
  "google/nano-banana-2.1",
  "openai/gpt-image-2"
];
var AUTHORIZED_EDIT_MODELS = [
  "google/nano-banana-2.1/edit",
  "openai/gpt-image-2/edit"
];
var AUTHORIZED_MODELS = [
  ...AUTHORIZED_TEXT_TO_IMAGE_MODELS,
  ...AUTHORIZED_EDIT_MODELS
];
var MODEL_SPECS = {
  "fal-ai/flux/schnell": {
    id: "fal-ai/flux/schnell",
    name: "FLUX.1 [schnell]",
    provider: "Black Forest Labs",
    mode: "text-to-image",
    description: "Ultra-fast, lowest-cost text-to-image for rapid ideation and drafts.",
    costTier: "low",
    maxReferenceImages: 0,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3"],
    supportedOutputFormats: ["jpeg", "png"],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: "jpeg",
    creditNote: "1\u20134 steps (distilled); lowest credit usage."
  },
  "fal-ai/flux/dev": {
    id: "fal-ai/flux/dev",
    name: "FLUX.1 [dev]",
    provider: "Black Forest Labs",
    mode: "text-to-image",
    description: "High-detail photorealistic and editorial generation with strong lighting.",
    costTier: "medium",
    maxReferenceImages: 0,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3"],
    supportedOutputFormats: ["jpeg", "png"],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: "jpeg",
    creditNote: "Balanced 16\u201328 steps at CFG 3.5."
  },
  "google/nano-banana-2.1": {
    id: "google/nano-banana-2.1",
    name: "Nano Banana 2.1",
    provider: "Google",
    mode: "text-to-image",
    description: "Reasoning-capable image generation with optional live web grounding and up to 4K.",
    costTier: "medium",
    maxReferenceImages: 0,
    supportedAspectRatios: ["auto", "1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3", "21:9"],
    supportedOutputFormats: ["png", "jpeg", "webp"],
    supportsResolution: true,
    supportedResolutions: ["1K", "2K", "4K"],
    supportsThinkingLevel: true,
    supportedThinkingLevels: ["minimal", "medium", "high"],
    supportsWebSearch: true,
    supportsQualityTier: false,
    defaultOutputFormat: "png",
    creditNote: "Token-billed; defaults to 1K & medium thinking to conserve credits."
  },
  "openai/gpt-image-2": {
    id: "openai/gpt-image-2",
    name: "GPT Image 2",
    provider: "OpenAI",
    mode: "text-to-image",
    description: "High-precision prompt adherence, typography, posters, and product visuals.",
    costTier: "high",
    maxReferenceImages: 0,
    supportedAspectRatios: ["auto", "1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3"],
    supportedOutputFormats: ["png", "jpeg", "webp"],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: "png",
    creditNote: "Defaults to medium quality instead of high to conserve credits."
  },
  "google/nano-banana-2.1/edit": {
    id: "google/nano-banana-2.1/edit",
    name: "Nano Banana 2.1 Edit",
    provider: "Google",
    mode: "image-edit",
    description: "Multi-reference image editing (up to 14 images) with optional web grounding.",
    costTier: "medium",
    maxReferenceImages: 14,
    supportedAspectRatios: ["auto", "1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3", "21:9"],
    supportedOutputFormats: ["png", "jpeg", "webp"],
    supportsResolution: true,
    supportedResolutions: ["1K", "2K", "4K"],
    supportsThinkingLevel: true,
    supportedThinkingLevels: ["minimal", "medium", "high"],
    supportsWebSearch: true,
    supportsQualityTier: false,
    defaultOutputFormat: "png",
    creditNote: "Token-billed; defaults to 1K & medium thinking to conserve credits."
  },
  "openai/gpt-image-2/edit": {
    id: "openai/gpt-image-2/edit",
    name: "GPT Image 2 Edit",
    provider: "OpenAI",
    mode: "image-edit",
    description: "Precision instruction-based editing, text replacement, and subject preservation.",
    costTier: "high",
    maxReferenceImages: 16,
    supportedAspectRatios: ["auto", "1:1", "16:9", "9:16", "4:3", "3:4", "4:5", "3:2", "2:3"],
    supportedOutputFormats: ["png", "jpeg", "webp"],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: "png",
    creditNote: "Defaults to auto size & medium quality to preserve input and conserve credits."
  }
};
var AUTHORIZED_MODEL_LIST = AUTHORIZED_MODELS.map(
  (id) => MODEL_SPECS[id]
);
var ALLOWED_ASPECT_RATIOS = /* @__PURE__ */ new Set([
  "auto",
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
  "4:5",
  "3:2",
  "2:3",
  "21:9"
]);
var ALLOWED_QUALITY_TIERS = /* @__PURE__ */ new Set(["draft", "standard", "high"]);
var ALLOWED_OUTPUT_FORMATS = /* @__PURE__ */ new Set(["png", "jpeg", "webp"]);
var ALLOWED_RESOLUTIONS = /* @__PURE__ */ new Set(["1K", "2K", "4K"]);
var ALLOWED_THINKING_LEVELS = /* @__PURE__ */ new Set(["minimal", "medium", "high"]);
function isAuthorizedModelId(id) {
  return AUTHORIZED_MODELS.includes(id);
}
var ModelValidationError = class extends Error {
  statusCode = 400;
  code = "INVALID_MODEL_REQUEST";
  constructor(message) {
    super(message);
    this.name = "ModelValidationError";
  }
};
function normalizeSettings(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const aspectRatio = typeof input.aspectRatio === "string" && ALLOWED_ASPECT_RATIOS.has(input.aspectRatio) ? input.aspectRatio : "16:9";
  const quality = typeof input.quality === "string" && ALLOWED_QUALITY_TIERS.has(input.quality) ? input.quality : "standard";
  const outputFormat = typeof input.outputFormat === "string" && ALLOWED_OUTPUT_FORMATS.has(input.outputFormat) ? input.outputFormat : "png";
  const resolution = typeof input.resolution === "string" && ALLOWED_RESOLUTIONS.has(input.resolution) ? input.resolution : "1K";
  const thinkingLevel = typeof input.thinkingLevel === "string" && ALLOWED_THINKING_LEVELS.has(input.thinkingLevel) ? input.thinkingLevel : "high";
  const enableWebSearch = Boolean(input.enableWebSearch);
  let numImages = 1;
  if (typeof input.numImages === "number" && Number.isFinite(input.numImages)) {
    numImages = Math.max(1, Math.min(4, Math.floor(input.numImages)));
  }
  let seed;
  if (typeof input.seed === "number" && Number.isInteger(input.seed) && input.seed >= 0) {
    seed = input.seed;
  }
  return {
    aspectRatio,
    quality,
    outputFormat,
    resolution,
    thinkingLevel,
    enableWebSearch,
    numImages,
    seed
  };
}
function selectAuthorizedModel(params) {
  const { prompt, hasReferences, referenceCount, settings } = params;
  const lower = prompt.toLowerCase();
  const wantsExactTextOrAd = /\b(text|typography|posters?|banners?|logos?|labels?|headlines?|flyers?|packaging|signs?|quotes?|captions?|magazine covers?|words?|invitations?|invites?|greetings?|cards?|announcements?|certificates?|menus?|advertisements?|ads?)\b/.test(
    lower
  );
  const wantsRealWorldGrounding = settings.enableWebSearch || /\b(latest|current|today|2025|2026|weather|forecast|infographic|map|news)\b/.test(lower);
  const wantsHighDetail = /\b(photoreal|photorealistic|editorial|cinematic|studio shot|product shot|macro|architecture|portrait)\b/.test(
    lower
  );
  if (hasReferences) {
    if (referenceCount >= 2 || wantsRealWorldGrounding || settings.resolution !== "1K") {
      return {
        modelId: "google/nano-banana-2.1/edit",
        reason: referenceCount >= 2 ? `Auto-selected for multi-image editing (${referenceCount} references).` : "Auto-selected for reasoning-guided editing with resolution/grounding support."
      };
    }
    if (wantsExactTextOrAd) {
      return {
        modelId: "openai/gpt-image-2/edit",
        reason: "Auto-selected for precision instruction and text-accurate editing."
      };
    }
    return {
      modelId: "google/nano-banana-2.1/edit",
      reason: "Auto-selected as the default credit-conscious reference editor."
    };
  }
  if (wantsRealWorldGrounding || settings.resolution !== "1K" || settings.aspectRatio === "21:9") {
    return {
      modelId: "google/nano-banana-2.1",
      reason: "Auto-selected for web grounding, high-resolution, or ultrawide support."
    };
  }
  if (wantsExactTextOrAd) {
    return {
      modelId: "google/nano-banana-2.1",
      reason: "Auto-selected for reasoning-guided typography, personalized text, and aesthetic poster layout."
    };
  }
  if (settings.quality === "draft") {
    return {
      modelId: "fal-ai/flux/schnell",
      reason: "Auto-selected for fast, low-cost draft generation."
    };
  }
  if (settings.quality === "high" || wantsHighDetail) {
    return {
      modelId: "fal-ai/flux/dev",
      reason: "Auto-selected for high-detail photorealistic and editorial output."
    };
  }
  return {
    modelId: "fal-ai/flux/schnell",
    reason: "Auto-selected for fast, credit-conscious text-to-image generation."
  };
}
function mapAspectRatioToImageSize(ratio, allowAuto) {
  switch (ratio) {
    case "auto":
      return allowAuto ? "auto" : "landscape_4_3";
    case "1:1":
      return "square_hd";
    case "16:9":
      return { width: 1280, height: 720 };
    case "9:16":
      return { width: 720, height: 1280 };
    case "4:3":
      return "landscape_4_3";
    case "3:4":
      return "portrait_4_3";
    case "4:5":
      return { width: 896, height: 1120 };
    case "3:2":
      return { width: 1248, height: 832 };
    case "2:3":
      return { width: 832, height: 1248 };
    case "21:9":
      return { width: 1536, height: 656 };
    default:
      return allowAuto ? "auto" : "landscape_4_3";
  }
}
function mapQualityToSchnellSteps(quality) {
  if (quality === "draft") return 2;
  return 4;
}
function mapQualityToDevSteps(quality) {
  if (quality === "draft") return 16;
  if (quality === "standard") return 24;
  return 28;
}
function mapQualityToGptQuality(quality) {
  if (quality === "draft") return "low";
  if (quality === "high") return "high";
  return "medium";
}
function buildAuthorizedModelPayload(params) {
  const prompt = params.prompt.trim();
  if (!prompt) {
    throw new ModelValidationError("A non-empty prompt is required.");
  }
  if (prompt.length > 4e3) {
    throw new ModelValidationError("Prompt exceeds the maximum length of 4,000 characters.");
  }
  const hasReferences = params.imageUrls.length > 0;
  let modelId;
  let selectionReason;
  const isAuto = Boolean(params.autoMode) || !params.requestedModel || params.requestedModel === "auto";
  if (isAuto) {
    const selected = selectAuthorizedModel({
      prompt,
      hasReferences,
      referenceCount: params.imageUrls.length,
      settings: params.settings
    });
    modelId = selected.modelId;
    selectionReason = selected.reason;
  } else {
    if (!isAuthorizedModelId(params.requestedModel)) {
      throw new ModelValidationError(
        `Model "${params.requestedModel}" is not authorized. Allowed models: ${AUTHORIZED_MODELS.join(", ")}.`
      );
    }
    modelId = params.requestedModel;
    selectionReason = `Manually selected ${MODEL_SPECS[modelId].name}.`;
  }
  const spec = MODEL_SPECS[modelId];
  if (spec.mode === "image-edit" && !hasReferences) {
    throw new ModelValidationError(
      `${spec.name} (${modelId}) requires at least one reference image. Attach an image or click "Edit" on a generated image.`
    );
  }
  if (spec.mode === "text-to-image" && hasReferences) {
    throw new ModelValidationError(
      `${spec.name} (${modelId}) is text-to-image only and cannot process reference images. Switch to Auto mode, google/nano-banana-2.1/edit, or openai/gpt-image-2/edit.`
    );
  }
  if (spec.mode === "image-edit" && params.imageUrls.length > spec.maxReferenceImages) {
    throw new ModelValidationError(
      `${spec.name} supports at most ${spec.maxReferenceImages} reference images.`
    );
  }
  const warnings = [];
  let resolvedFormat = params.settings.outputFormat;
  if (!spec.supportedOutputFormats.includes(resolvedFormat)) {
    warnings.push(
      `${spec.name} does not support ${resolvedFormat.toUpperCase()}; using ${spec.defaultOutputFormat.toUpperCase()}.`
    );
    resolvedFormat = spec.defaultOutputFormat;
  }
  let input;
  switch (modelId) {
    case "fal-ai/flux/schnell": {
      const steps = mapQualityToSchnellSteps(params.settings.quality);
      if (params.settings.aspectRatio === "auto") {
        warnings.push("FLUX.1 [schnell] does not support auto aspect ratio; using 4:3.");
      }
      if (params.settings.aspectRatio === "21:9") {
        warnings.push("21:9 mapped to nearest 16:9-safe custom canvas (1536\xD7656).");
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, false),
        num_inference_steps: steps,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        enable_safety_checker: true,
        ...params.settings.seed !== void 0 ? { seed: params.settings.seed } : {}
      };
      break;
    }
    case "fal-ai/flux/dev": {
      const steps = mapQualityToDevSteps(params.settings.quality);
      if (params.settings.aspectRatio === "auto") {
        warnings.push("FLUX.1 [dev] does not support auto aspect ratio; using 4:3.");
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, false),
        num_inference_steps: steps,
        guidance_scale: 3.5,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        enable_safety_checker: true,
        ...params.settings.seed !== void 0 ? { seed: params.settings.seed } : {}
      };
      break;
    }
    case "google/nano-banana-2.1": {
      input = {
        prompt,
        aspect_ratio: params.settings.aspectRatio,
        resolution: params.settings.resolution,
        thinking_level: params.settings.thinkingLevel,
        enable_web_search: params.settings.enableWebSearch,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        safety_tolerance: "4",
        ...params.settings.seed !== void 0 ? { seed: params.settings.seed } : {}
      };
      break;
    }
    case "google/nano-banana-2.1/edit": {
      input = {
        prompt,
        image_urls: params.imageUrls,
        aspect_ratio: params.settings.aspectRatio,
        resolution: params.settings.resolution,
        thinking_level: params.settings.thinkingLevel,
        enable_web_search: params.settings.enableWebSearch,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        safety_tolerance: "4",
        ...params.settings.seed !== void 0 ? { seed: params.settings.seed } : {}
      };
      break;
    }
    case "openai/gpt-image-2": {
      if (params.settings.aspectRatio === "21:9") {
        warnings.push("GPT Image 2 limits aspect ratio to 3:1; using 1536\xD7656.");
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, true),
        quality: mapQualityToGptQuality(params.settings.quality),
        num_images: params.settings.numImages,
        output_format: resolvedFormat
      };
      break;
    }
    case "openai/gpt-image-2/edit": {
      const editImageSize = params.settings.aspectRatio === "auto" ? "auto" : mapAspectRatioToImageSize(params.settings.aspectRatio, true);
      input = {
        prompt,
        image_urls: params.imageUrls,
        image_size: editImageSize,
        quality: mapQualityToGptQuality(params.settings.quality),
        num_images: params.settings.numImages,
        output_format: resolvedFormat
      };
      break;
    }
  }
  return {
    payload: {
      modelId,
      input,
      resolvedFormat,
      warnings
    },
    selectionReason
  };
}

// server/services/errorUtils.ts
var AppConfigError = class extends Error {
  statusCode = 503;
  code = "FAL_KEY_NOT_CONFIGURED";
  constructor(message) {
    super(message);
    this.name = "AppConfigError";
  }
};
function extractDetailString(body) {
  if (!body) return void 0;
  if (typeof body === "string") return body;
  if (typeof body !== "object") return void 0;
  const obj = body;
  if (typeof obj.detail === "string") return obj.detail;
  if (Array.isArray(obj.detail)) {
    const parts = obj.detail.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const rec = item;
        const loc = Array.isArray(rec.loc) ? rec.loc.join(".") : "";
        return loc && rec.msg ? `${loc}: ${rec.msg}` : rec.msg ?? JSON.stringify(item);
      }
      return String(item);
    }).filter(Boolean);
    if (parts.length > 0) return parts.join("; ");
  }
  if (typeof obj.message === "string") return obj.message;
  if (typeof obj.error === "string") return obj.error;
  return void 0;
}
function formatApiError(error, fallbackMessage) {
  if (error instanceof ModelValidationError || error instanceof AppConfigError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message
    };
  }
  if (error instanceof ApiError) {
    const detail = extractDetailString(error.body);
    let hint = "";
    if (error.status === 401) {
      hint = " Check that FAL_KEY in your server .env file is valid.";
    } else if (error.status === 403) {
      hint = " Your FAL_KEY may lack permission or credits for this endpoint.";
    } else if (error.status === 429) {
      hint = " Rate limit reached. Please wait briefly before retrying.";
    }
    const base = detail ? `${error.status} ${error.message}: ${detail}` : `${error.status} ${error.message}`;
    return {
      statusCode: error.status >= 400 && error.status < 600 ? error.status : 502,
      code: `HTTP_${error.status}`,
      message: `${base}${hint}`.trim()
    };
  }
  if (error instanceof Error) {
    if (error.name === "AbortError") {
      return {
        statusCode: 499,
        code: "CANCELLED",
        message: "Request cancelled by user."
      };
    }
    return {
      statusCode: 500,
      code: "EXECUTION_ERROR",
      message: error.message || fallbackMessage
    };
  }
  return {
    statusCode: 500,
    code: "EXECUTION_ERROR",
    message: fallbackMessage
  };
}

// server/services/falAgentService.ts
import { createFalClient as createFalClient2 } from "@fal-ai/client";

// server/services/storageService.ts
import { createFalClient } from "@fal-ai/client";
import crypto from "node:crypto";
var MAX_STORED_UPLOADS = 200;
var ATTACHMENT_TTL_MS = 6 * 60 * 60 * 1e3;
function isAllowedFalMediaUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "fal.media" || host.endsWith(".fal.media");
  } catch {
    return false;
  }
}
var StorageService = class {
  store = /* @__PURE__ */ new Map();
  pruneExpired() {
    const now = Date.now();
    for (const [key, record] of this.store) {
      if (now - record.createdAt > ATTACHMENT_TTL_MS) {
        this.store.delete(key);
      }
    }
    while (this.store.size >= MAX_STORED_UPLOADS) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) break;
      this.store.delete(oldestKey);
    }
  }
  async uploadImage(file) {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        "FAL_KEY is not configured on the server. Add a valid FAL_KEY to your .env file and restart the backend."
      );
    }
    const client = createFalClient({ credentials: apiKey });
    const blob = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype
    });
    const falUrl = await client.storage.upload(blob);
    const id = `att_${crypto.randomUUID()}`;
    this.pruneExpired();
    const record = {
      id,
      name: file.originalname,
      type: "image",
      mimeType: file.mimetype,
      sizeBytes: file.size,
      falUrl,
      createdAt: Date.now()
    };
    this.store.set(id, record);
    return {
      id: record.id,
      name: record.name,
      type: record.type,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      falUrl: record.falUrl
    };
  }
  resolveAttachmentIds(ids) {
    this.pruneExpired();
    const found = [];
    const missing = [];
    for (const id of ids) {
      const record = this.store.get(id);
      if (record) {
        found.push(record);
      } else {
        missing.push(id);
      }
    }
    return { found, missing };
  }
};
var storageService = new StorageService();

// server/services/falAgentService.ts
var SUPPORTED_ASPECT_RATIOS = /* @__PURE__ */ new Set(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"]);
var FalAgentService = class {
  createAgentClient() {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        "FAL_KEY is not configured on the server. Add a valid FAL_KEY with the AGENT permission preset to your .env file and restart the backend."
      );
    }
    const client = createFalClient2({ credentials: apiKey });
    return client.agent;
  }
  getStatus() {
    const hasKey = Boolean(getFalApiKey());
    return {
      sdkIntegrated: true,
      falKeyConfigured: hasKey,
      phase: 2,
      message: hasKey ? "Legacy Agent SDK available (optional; requires AGENT preset key)." : "FAL_KEY is not set in server .env."
    };
  }
  async uploadAttachment(file) {
    return storageService.uploadImage(file);
  }
  buildAgentRequest(request) {
    const resolvedAttachments = request.attachmentIds && request.attachmentIds.length > 0 ? storageService.resolveAttachmentIds(request.attachmentIds).found : [];
    const aspectHint = request.settings?.aspectRatio;
    const mappedRatio = aspectHint && SUPPORTED_ASPECT_RATIOS.has(
      aspectHint
    ) ? aspectHint : void 0;
    const promptText = !mappedRatio && aspectHint ? `${request.prompt.trim()}

[Preferred aspect ratio: ${aspectHint}]` : request.prompt.trim();
    let input;
    if (resolvedAttachments.length > 0) {
      const content = resolvedAttachments.map((att) => ({
        type: "input_image",
        image_url: att.falUrl
      }));
      content.push({ type: "input_text", text: promptText });
      input = [{ role: "user", content }];
    } else {
      input = promptText;
    }
    const preferences = {};
    if (mappedRatio) {
      preferences.aspect_ratio = mappedRatio;
    }
    if (request.settings?.durationSeconds) {
      preferences.duration = request.settings.durationSeconds;
    }
    const falOptions = {};
    if (Object.keys(preferences).length > 0) {
      falOptions.generation_settings_overrides = { preferences };
    }
    const agentRequest = {
      input,
      ...Object.keys(falOptions).length > 0 ? { fal: falOptions } : {},
      ...request.falConversationId ? { conversation: request.falConversationId } : {}
    };
    return agentRequest;
  }
  mapArtifacts(artifacts, prompt, modelLabel) {
    const mapped = [];
    for (const artifact of artifacts) {
      if (artifact.kind !== "media" || !artifact.files?.length) continue;
      if (artifact.media_type !== "image" && artifact.media_type !== "video") {
        continue;
      }
      const primaryFile = artifact.files[0];
      const ext = primaryFile.mime_type.split("/")[1]?.split("+")[0];
      mapped.push({
        id: artifact.id,
        type: artifact.media_type,
        status: "completed",
        url: primaryFile.url,
        title: artifact.media_type === "video" ? "Generated Video" : "Generated Image",
        prompt,
        model: modelLabel,
        format: ext,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return mapped;
  }
  mapResponseView(view, prompt, modelLabel = "fal Creative Agent") {
    const activities = (view.fal.activities ?? []).map(
      (act) => ({
        id: act.id,
        label: act.label,
        detail: act.kind === "reasoning" ? act.content : `Tool: ${act.name ?? act.node}`,
        status: act.status === "running" ? "active" : "done",
        timestamp: new Date(act.started_at).toISOString()
      })
    );
    const pendingInputs = (view.pending_inputs ?? []).filter(
      (req) => req.status === "pending"
    );
    return {
      responseId: view.id,
      falConversationId: view.fal.conversation_id,
      status: view.status,
      phase: view.fal.phase,
      outputText: view.output_text ?? "",
      artifacts: this.mapArtifacts(view.artifacts ?? [], prompt, modelLabel),
      pendingInputs,
      activities,
      error: view.error ? { code: view.error.code, message: view.error.message } : null
    };
  }
  async runAgentTurn(request, signal) {
    const agent = this.createAgentClient();
    const agentRequest = this.buildAgentRequest(request);
    const view = await agent.run(agentRequest, {
      signal,
      timeoutMs: 18e4
    });
    return this.mapResponseView(view, request.prompt, request.model);
  }
  async streamAgentTurn(request, onSnapshot, signal) {
    const agent = this.createAgentClient();
    const agentRequest = this.buildAgentRequest(request);
    let lastMapped = null;
    for await (const view of agent.stream(agentRequest, {
      signal,
      timeoutMs: 3e5
    })) {
      lastMapped = this.mapResponseView(view, request.prompt, request.model);
      onSnapshot(lastMapped);
    }
    return lastMapped;
  }
  async answerPendingInput(params, onSnapshot, signal) {
    const agent = this.createAgentClient();
    const answeredView = await agent.responses.answer(
      params.responseId,
      {
        input_request_id: params.inputRequestId,
        answer: params.answer
      },
      { signal, timeoutMs: 6e4 }
    );
    let lastMapped = this.mapResponseView(
      answeredView,
      params.promptContext ?? ""
    );
    onSnapshot(lastMapped);
    if (answeredView.fal.phase !== "finished" && answeredView.fal.phase !== "waiting_for_input") {
      for await (const view of agent.responses.stream(params.responseId, {
        signal,
        timeoutMs: 3e5
      })) {
        lastMapped = this.mapResponseView(view, params.promptContext ?? "");
        onSnapshot(lastMapped);
      }
    }
    return lastMapped;
  }
  async cancelResponse(responseId) {
    const agent = this.createAgentClient();
    await agent.responses.cancel(responseId);
  }
};
var falAgentService = new FalAgentService();

// server/services/firestoreRepository.ts
import {
  FieldPath,
  FieldValue,
  Timestamp
} from "firebase-admin/firestore";
var MAX_BATCH_OPS = 400;
var MAX_CONVERSATIONS_SYNC = 50;
var MAX_PROJECTS_SYNC = 50;
var MAX_MESSAGES_PER_CONV = 200;
var FirestoreNotConfiguredError = class extends Error {
  statusCode = 503;
  code = "FIRESTORE_NOT_CONFIGURED";
  constructor(message = "Cloud Firestore is not configured on the server. Set FIREBASE_PROJECT_ID and Firebase Admin credentials (GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON).") {
    super(message);
    this.name = "FirestoreNotConfiguredError";
  }
};
function toIsoString(value, fallback) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value && typeof value === "object" && "toDate" in value) {
    try {
      return value.toDate().toISOString();
    } catch {
    }
  }
  if (typeof value === "string" && value.trim()) return value;
  return fallback ?? (/* @__PURE__ */ new Date()).toISOString();
}
function toTimestamp(value) {
  if (value instanceof Timestamp) return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) return Timestamp.fromMillis(ms);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return Timestamp.fromMillis(value);
  }
  return Timestamp.now();
}
function sanitizeMediaUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) return null;
  if (trimmed.startsWith("https://")) return trimmed.slice(0, 2048);
  return null;
}
function sanitizeMessageForFirestore(rawMsg, order) {
  const id = String(rawMsg.id ?? `msg_${order}`);
  const attachments = Array.isArray(rawMsg.attachments) ? rawMsg.attachments.slice(0, 10).map((att) => {
    const a = att ?? {};
    return {
      id: String(a.id ?? ""),
      uploadedId: typeof a.uploadedId === "string" ? a.uploadedId : null,
      falUrl: sanitizeMediaUrl(a.falUrl),
      name: typeof a.name === "string" ? a.name.slice(0, 160) : "image",
      type: a.type === "video" ? "video" : "image",
      mimeType: typeof a.mimeType === "string" ? a.mimeType.slice(0, 80) : "image/png",
      sizeBytes: typeof a.sizeBytes === "number" ? a.sizeBytes : 0,
      previewUrl: sanitizeMediaUrl(a.previewUrl) ?? "",
      uploadStatus: a.uploadStatus === "uploaded" || a.uploadStatus === "error" ? a.uploadStatus : "uploaded",
      uploadError: typeof a.uploadError === "string" ? a.uploadError.slice(0, 300) : null
    };
  }) : void 0;
  const mediaResults = Array.isArray(rawMsg.mediaResults) ? rawMsg.mediaResults.slice(0, 20).map((mr) => {
    const r = mr ?? {};
    return {
      id: String(r.id ?? ""),
      type: r.type === "video" ? "video" : "image",
      status: r.status === "queued" || r.status === "generating" || r.status === "completed" || r.status === "failed" ? r.status : "completed",
      url: sanitizeMediaUrl(r.url) ?? void 0,
      title: typeof r.title === "string" ? r.title.slice(0, 200) : "Untitled",
      prompt: typeof r.prompt === "string" ? r.prompt.slice(0, 1e4) : "",
      model: typeof r.model === "string" ? r.model.slice(0, 120) : "",
      width: typeof r.width === "number" ? r.width : void 0,
      height: typeof r.height === "number" ? r.height : void 0,
      durationSeconds: typeof r.durationSeconds === "number" ? r.durationSeconds : void 0,
      format: typeof r.format === "string" ? r.format.slice(0, 20) : void 0,
      createdAt: toIsoString(r.createdAt)
    };
  }) : void 0;
  const sanitized = {
    id,
    role: rawMsg.role === "user" ? "user" : "assistant",
    content: typeof rawMsg.content === "string" ? rawMsg.content.slice(0, 2e4) : "",
    order,
    timestamp: toIsoString(rawMsg.timestamp),
    status: rawMsg.status === "sending" || rawMsg.status === "error" ? rawMsg.status : "done",
    mode: rawMsg.mode === "agent" || rawMsg.mode === "standard" ? rawMsg.mode : null,
    modelUsed: typeof rawMsg.modelUsed === "string" ? rawMsg.modelUsed.slice(0, 120) : null,
    selectionReason: typeof rawMsg.selectionReason === "string" ? rawMsg.selectionReason.slice(0, 500) : null,
    warnings: Array.isArray(rawMsg.warnings) ? rawMsg.warnings.map((w) => String(w).slice(0, 300)).slice(0, 10) : [],
    responseId: typeof rawMsg.responseId === "string" ? rawMsg.responseId.slice(0, 120) : null,
    editSourceUrl: sanitizeMediaUrl(rawMsg.editSourceUrl),
    pendingInputs: Array.isArray(rawMsg.pendingInputs) ? rawMsg.pendingInputs.slice(0, 5) : [],
    createdAt: toTimestamp(rawMsg.timestamp)
  };
  if (attachments && attachments.length > 0) sanitized.attachments = attachments;
  if (mediaResults && mediaResults.length > 0) sanitized.mediaResults = mediaResults;
  return sanitized;
}
var BatchQueue = class {
  db;
  batch;
  count = 0;
  batches = [];
  constructor(db) {
    this.db = db;
    this.batch = db.batch();
  }
  ensureRoom() {
    if (this.count >= MAX_BATCH_OPS) {
      this.batches.push(this.batch);
      this.batch = this.db.batch();
      this.count = 0;
    }
  }
  set(ref, data, options) {
    this.ensureRoom();
    if (options) {
      this.batch.set(ref, data, options);
    } else {
      this.batch.set(ref, data);
    }
    this.count++;
  }
  delete(ref) {
    this.ensureRoom();
    this.batch.delete(ref);
    this.count++;
  }
  async commit() {
    if (this.count > 0) {
      this.batches.push(this.batch);
      this.count = 0;
    }
    for (const b of this.batches) {
      await b.commit();
    }
  }
};
var FirestoreRepository = class {
  provider = "firestore";
  getDb() {
    const db = getFirebaseAdminDb();
    if (!db) {
      throw new FirestoreNotConfiguredError();
    }
    return db;
  }
  userRef(db, uid) {
    return db.collection("users").doc(uid);
  }
  mapUserDoc(uid, data) {
    const rawType = data.accountType ?? data.provider;
    const accountType = rawType === "google" || rawType === "anonymous" ? rawType : "email";
    const displayName = String(data.displayName ?? data.name ?? (accountType === "anonymous" ? "Guest Creator" : "Creator"));
    const photoURL = sanitizeMediaUrl(data.photoURL ?? data.avatarUrl);
    const createdAt = toIsoString(data.createdAt);
    return {
      id: uid,
      uid,
      email: typeof data.email === "string" ? data.email : "",
      name: displayName,
      displayName,
      avatarUrl: photoURL,
      photoURL,
      provider: accountType,
      accountType,
      emailVerified: Boolean(data.emailVerified),
      onboardingCompleted: Boolean(data.onboardingCompleted),
      createdAt,
      updatedAt: toIsoString(data.updatedAt, createdAt)
    };
  }
  async getProfile(uid) {
    const db = this.getDb();
    const snap = await this.userRef(db, uid).get();
    if (!snap.exists) return null;
    return this.mapUserDoc(uid, snap.data() ?? {});
  }
  async upsertProfile(input) {
    const db = this.getDb();
    const ref = this.userRef(db, input.uid);
    const saved = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists ? snap.data() ?? {} : null;
      const nowServer = FieldValue.serverTimestamp();
      const nextDisplayName = input.displayName.trim() || String(existing?.displayName ?? "") || (input.accountType === "anonymous" ? "Guest Creator" : input.email.split("@")[0] || "Creator");
      const nextPhotoUrl = input.photoURL !== void 0 ? sanitizeMediaUrl(input.photoURL) : sanitizeMediaUrl(existing?.photoURL);
      const nextOnboarding = input.onboardingCompleted !== void 0 ? input.onboardingCompleted : Boolean(existing?.onboardingCompleted);
      const payload = {
        uid: input.uid,
        displayName: nextDisplayName.slice(0, 120),
        email: input.email ? input.email.trim().toLowerCase().slice(0, 200) : null,
        photoURL: nextPhotoUrl,
        accountType: input.accountType,
        emailVerified: input.emailVerified || Boolean(existing?.emailVerified),
        onboardingCompleted: nextOnboarding,
        updatedAt: nowServer
      };
      if (!existing) {
        payload.createdAt = nowServer;
      }
      tx.set(ref, payload, { merge: true });
      return {
        uid: input.uid,
        displayName: nextDisplayName.slice(0, 120),
        email: input.email ? input.email.trim().toLowerCase() : "",
        photoURL: nextPhotoUrl,
        accountType: input.accountType,
        emailVerified: Boolean(payload.emailVerified),
        onboardingCompleted: nextOnboarding,
        createdAt: existing?.createdAt ? toIsoString(existing.createdAt) : (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    });
    return this.mapUserDoc(input.uid, saved);
  }
  async getPreferences(uid) {
    const db = this.getDb();
    const snap = await this.userRef(db, uid).collection("preferences").doc("default").get();
    if (!snap.exists) return null;
    const d = snap.data() ?? {};
    const theme = d.theme === "light" || d.theme === "system" ? d.theme : "dark";
    const animationIntensity = d.animationIntensity === "off" || d.animationIntensity === "gentle" ? d.animationIntensity : "subtle";
    return {
      theme,
      seasonalThemeEnabled: typeof d.seasonalThemeEnabled === "boolean" ? d.seasonalThemeEnabled : true,
      animationIntensity,
      reducedMotion: Boolean(d.reducedMotion),
      winterModeEnabled: Boolean(d.winterModeEnabled),
      favoriteTemplateIds: Array.isArray(d.favoriteTemplateIds) ? d.favoriteTemplateIds.map(String).slice(0, 100) : [],
      recentTemplateIds: Array.isArray(d.recentTemplateIds) ? d.recentTemplateIds.map(String).slice(0, 30) : [],
      defaultModel: typeof d.defaultModel === "string" ? d.defaultModel : "auto",
      defaultAspectRatio: typeof d.defaultAspectRatio === "string" ? d.defaultAspectRatio : "1:1",
      defaultQuality: d.defaultQuality === "draft" || d.defaultQuality === "high" ? d.defaultQuality : "standard",
      defaultResolution: d.defaultResolution === "2K" || d.defaultResolution === "4K" ? d.defaultResolution : "1K",
      language: typeof d.language === "string" ? d.language : "English",
      notificationsEnabled: d.notificationsEnabled !== void 0 ? Boolean(d.notificationsEnabled) : true,
      rememberLastUsed: d.rememberLastUsed !== void 0 ? Boolean(d.rememberLastUsed) : true,
      updatedAt: toIsoString(d.updatedAt)
    };
  }
  async savePreferences(uid, patch) {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection("preferences").doc("default");
    const existing = await this.getPreferences(uid);
    const merged = {
      theme: patch.theme ?? existing?.theme ?? "dark",
      seasonalThemeEnabled: patch.seasonalThemeEnabled ?? existing?.seasonalThemeEnabled ?? true,
      animationIntensity: patch.animationIntensity ?? existing?.animationIntensity ?? "subtle",
      reducedMotion: patch.reducedMotion ?? existing?.reducedMotion ?? false,
      winterModeEnabled: patch.winterModeEnabled ?? existing?.winterModeEnabled ?? false,
      favoriteTemplateIds: Array.isArray(patch.favoriteTemplateIds) ? patch.favoriteTemplateIds.map((s) => String(s).slice(0, 80)).slice(0, 100) : existing?.favoriteTemplateIds ?? [],
      recentTemplateIds: Array.isArray(patch.recentTemplateIds) ? patch.recentTemplateIds.map((s) => String(s).slice(0, 80)).slice(0, 30) : existing?.recentTemplateIds ?? [],
      defaultModel: (patch.defaultModel ?? existing?.defaultModel ?? "auto").slice(0, 120),
      defaultAspectRatio: (patch.defaultAspectRatio ?? existing?.defaultAspectRatio ?? "1:1").slice(0, 20),
      defaultQuality: patch.defaultQuality ?? existing?.defaultQuality ?? "standard",
      defaultResolution: patch.defaultResolution ?? existing?.defaultResolution ?? "1K",
      language: (patch.language ?? existing?.language ?? "English").slice(0, 40),
      notificationsEnabled: patch.notificationsEnabled ?? existing?.notificationsEnabled ?? true,
      rememberLastUsed: patch.rememberLastUsed ?? existing?.rememberLastUsed ?? true
    };
    await ref.set(
      {
        ...merged,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
    return {
      ...merged,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async getUserProjects(uid) {
    const db = this.getDb();
    const snap = await this.userRef(db, uid).collection("projects").orderBy("updatedAt", "desc").limit(100).get();
    return snap.docs.map((doc) => {
      const d = doc.data();
      const name = String(d.name ?? d.title ?? "Untitled Project");
      return {
        id: doc.id,
        name,
        title: String(d.title ?? name),
        description: String(d.description ?? ""),
        projectType: typeof d.projectType === "string" ? d.projectType : "collection",
        status: d.status === "archived" ? "archived" : "active",
        itemIds: Array.isArray(d.itemIds) ? d.itemIds.map(String) : [],
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt)
      };
    });
  }
  async createProject(uid, input) {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection("projects");
    const ref = input.id ? col.doc(input.id) : col.doc();
    const name = input.name.trim().slice(0, 120) || "Untitled Project";
    const description = (input.description ?? "").trim().slice(0, 500);
    const projectType = (input.projectType ?? "collection").slice(0, 50);
    const itemIds = Array.isArray(input.itemIds) ? input.itemIds.map(String).slice(0, 200) : [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await ref.set({
      id: ref.id,
      name,
      title: name,
      description,
      projectType,
      status: "active",
      itemIds,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return {
      id: ref.id,
      name,
      title: name,
      description,
      projectType,
      status: "active",
      itemIds,
      createdAt: nowIso,
      updatedAt: nowIso
    };
  }
  async updateProject(uid, projectId, patch) {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection("projects").doc(projectId);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const existing = snap.data() ?? {};
    const update = {
      updatedAt: FieldValue.serverTimestamp()
    };
    if (typeof patch.name === "string" && patch.name.trim()) {
      const nextName2 = patch.name.trim().slice(0, 120);
      update.name = nextName2;
      update.title = nextName2;
    }
    if (typeof patch.description === "string") {
      update.description = patch.description.trim().slice(0, 500);
    }
    if (patch.status === "active" || patch.status === "archived") {
      update.status = patch.status;
    }
    if (Array.isArray(patch.itemIds)) {
      update.itemIds = patch.itemIds.map(String).slice(0, 200);
    }
    await ref.set(update, { merge: true });
    const nextName = String(update.name ?? existing.name ?? existing.title ?? "Untitled Project");
    return {
      id: projectId,
      name: nextName,
      title: nextName,
      description: String(update.description ?? existing.description ?? ""),
      projectType: typeof existing.projectType === "string" ? existing.projectType : "collection",
      status: (update.status ?? existing.status) === "archived" ? "archived" : "active",
      itemIds: Array.isArray(update.itemIds) ? update.itemIds : Array.isArray(existing.itemIds) ? existing.itemIds.map(String) : [],
      createdAt: toIsoString(existing.createdAt),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async deleteProject(uid, projectId) {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection("projects").doc(projectId);
    const snap = await ref.get();
    if (!snap.exists) return false;
    await ref.delete();
    return true;
  }
  async replaceUserProjects(uid, projects) {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection("projects");
    const existingSnap = await col.select().get();
    const incoming = projects.slice(0, MAX_PROJECTS_SYNC);
    const incomingIds = new Set(incoming.map((p) => p.id));
    const queue = new BatchQueue(db);
    for (const doc of existingSnap.docs) {
      if (!incomingIds.has(doc.id)) {
        queue.delete(doc.ref);
      }
    }
    for (const proj of incoming) {
      const name = proj.name.trim().slice(0, 120) || "Untitled Project";
      queue.set(
        col.doc(proj.id),
        {
          id: proj.id,
          name,
          title: proj.title?.trim().slice(0, 120) || name,
          description: (proj.description ?? "").trim().slice(0, 500),
          projectType: (proj.projectType ?? "collection").slice(0, 50),
          status: proj.status === "archived" ? "archived" : "active",
          itemIds: Array.isArray(proj.itemIds) ? proj.itemIds.map(String).slice(0, 200) : [],
          createdAt: toTimestamp(proj.createdAt),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    await queue.commit();
  }
  async getUserConversations(uid, options) {
    const db = this.getDb();
    const pageSize = Math.min(Math.max(options?.limit ?? 30, 1), 50);
    let query = this.userRef(db, uid).collection("conversations").orderBy("updatedAt", "desc").orderBy(FieldPath.documentId(), "desc").limit(pageSize + 1);
    if (options?.cursor) {
      const cursorDoc = await this.userRef(db, uid).collection("conversations").doc(options.cursor).get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }
    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = await Promise.all(
      pageDocs.map(async (doc) => {
        const d = doc.data();
        const msgSnap = await doc.ref.collection("messages").orderBy("order", "asc").limit(MAX_MESSAGES_PER_CONV).get();
        const messages = msgSnap.docs.map((m) => {
          const md = m.data();
          const { createdAt: _createdAt, order: _order, ...rest } = md;
          return {
            ...rest,
            id: m.id,
            timestamp: toIsoString(md.timestamp)
          };
        });
        return {
          id: doc.id,
          title: String(d.title ?? "Untitled Chat"),
          falConversationId: typeof d.falConversationId === "string" ? d.falConversationId : void 0,
          projectId: typeof d.projectId === "string" ? d.projectId : void 0,
          updatedAt: toIsoString(d.updatedAt),
          messages
        };
      })
    );
    return {
      items,
      hasMore,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1]?.id ?? null : null
    };
  }
  async deleteConversation(uid, conversationId) {
    const db = this.getDb();
    const convRef = this.userRef(db, uid).collection("conversations").doc(conversationId);
    const snap = await convRef.get();
    if (!snap.exists) return false;
    const msgSnap = await convRef.collection("messages").select().get();
    const queue = new BatchQueue(db);
    for (const msgDoc of msgSnap.docs) {
      queue.delete(msgDoc.ref);
    }
    queue.delete(convRef);
    await queue.commit();
    return true;
  }
  async replaceUserConversations(uid, conversations) {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection("conversations");
    const existingSnap = await col.select().get();
    const incoming = conversations.slice(0, MAX_CONVERSATIONS_SYNC);
    const incomingIds = new Set(incoming.map((c) => c.id));
    const queue = new BatchQueue(db);
    for (const doc of existingSnap.docs) {
      if (!incomingIds.has(doc.id)) {
        const msgSnap = await doc.ref.collection("messages").select().get();
        for (const msgDoc of msgSnap.docs) {
          queue.delete(msgDoc.ref);
        }
        queue.delete(doc.ref);
      }
    }
    const genCol = this.userRef(db, uid).collection("generations");
    for (const conv of incoming) {
      const convRef = col.doc(conv.id);
      const rawMessages = Array.isArray(conv.data.messages) ? conv.data.messages.slice(0, MAX_MESSAGES_PER_CONV) : [];
      const lastMsg = rawMessages[rawMessages.length - 1];
      const lastPreview = typeof lastMsg?.content === "string" ? lastMsg.content.slice(0, 500) : "";
      queue.set(
        convRef,
        {
          id: conv.id,
          title: conv.title.slice(0, 160) || "Untitled Chat",
          falConversationId: typeof conv.data.falConversationId === "string" ? conv.data.falConversationId.slice(0, 120) : null,
          projectId: typeof conv.data.projectId === "string" ? conv.data.projectId.slice(0, 120) : null,
          messageCount: rawMessages.length,
          lastMessagePreview: lastPreview,
          createdAt: toTimestamp(conv.createdAt ?? conv.updatedAt),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
      const existingMsgs = await convRef.collection("messages").select().get();
      const incomingMsgIds = /* @__PURE__ */ new Set();
      rawMessages.forEach((rawMsg, index) => {
        const sanitized = sanitizeMessageForFirestore(rawMsg, index);
        const msgId = String(sanitized.id);
        incomingMsgIds.add(msgId);
        queue.set(convRef.collection("messages").doc(msgId), sanitized);
        const mediaResults = Array.isArray(sanitized.mediaResults) ? sanitized.mediaResults : [];
        for (const mr of mediaResults) {
          const genId = typeof mr.id === "string" ? mr.id.trim() : "";
          if (!genId) continue;
          const resultUrl = sanitizeMediaUrl(mr.url);
          const editSource = sanitizeMediaUrl(sanitized.editSourceUrl);
          queue.set(
            genCol.doc(genId),
            {
              id: genId,
              prompt: typeof mr.prompt === "string" ? mr.prompt.slice(0, 1e4) : "",
              title: typeof mr.title === "string" ? mr.title.slice(0, 200) : "Untitled",
              generationType: mr.type === "video" ? "video" : editSource ? "edit" : "image",
              model: typeof mr.model === "string" ? mr.model.slice(0, 120) : "",
              resultUrl,
              conversationId: conv.id,
              projectId: typeof conv.data.projectId === "string" ? conv.data.projectId : null,
              width: typeof mr.width === "number" ? mr.width : null,
              height: typeof mr.height === "number" ? mr.height : null,
              format: typeof mr.format === "string" ? mr.format.slice(0, 20) : null,
              status: mr.status === "queued" || mr.status === "generating" || mr.status === "failed" ? mr.status : "completed",
              createdAt: toTimestamp(mr.createdAt),
              updatedAt: FieldValue.serverTimestamp()
            },
            { merge: true }
          );
        }
      });
      for (const oldMsg of existingMsgs.docs) {
        if (!incomingMsgIds.has(oldMsg.id)) {
          queue.delete(oldMsg.ref);
        }
      }
    }
    await queue.commit();
  }
  async saveGeneration(uid, record) {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection("generations").doc(record.id);
    await ref.set(
      {
        id: record.id,
        prompt: record.prompt.slice(0, 1e4),
        title: record.title.slice(0, 200),
        generationType: record.generationType,
        model: record.model.slice(0, 120),
        resultUrl: sanitizeMediaUrl(record.resultUrl),
        conversationId: record.conversationId ?? null,
        projectId: record.projectId ?? null,
        width: record.width ?? null,
        height: record.height ?? null,
        format: record.format ?? null,
        status: record.status,
        createdAt: toTimestamp(record.createdAt),
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  }
  async listGenerations(uid, options) {
    const db = this.getDb();
    const pageSize = Math.min(Math.max(options?.limit ?? 24, 1), 100);
    let query = this.userRef(db, uid).collection("generations");
    if (options?.projectId) {
      query = query.where("projectId", "==", options.projectId);
    }
    query = query.orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc").limit(pageSize + 1);
    if (options?.cursor) {
      const cursorDoc = await this.userRef(db, uid).collection("generations").doc(options.cursor).get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }
    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        prompt: String(d.prompt ?? ""),
        title: String(d.title ?? "Untitled"),
        generationType: d.generationType === "video" || d.generationType === "edit" ? d.generationType : "image",
        model: String(d.model ?? ""),
        resultUrl: sanitizeMediaUrl(d.resultUrl),
        conversationId: typeof d.conversationId === "string" ? d.conversationId : null,
        projectId: typeof d.projectId === "string" ? d.projectId : null,
        width: typeof d.width === "number" ? d.width : null,
        height: typeof d.height === "number" ? d.height : null,
        format: typeof d.format === "string" ? d.format : null,
        status: d.status === "queued" || d.status === "generating" || d.status === "failed" ? d.status : "completed",
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt)
      };
    });
    return {
      items,
      hasMore,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1]?.id ?? null : null
    };
  }
  /**
   * Deletes ONLY the authenticated user's conversations and nested messages.
   * Preserves user profile, preferences, account, and saved projects.
   */
  async clearUserConversations(uid) {
    const db = this.getDb();
    const convCol = this.userRef(db, uid).collection("conversations");
    const convSnap = await convCol.select().get();
    if (convSnap.empty) return 0;
    const queue = new BatchQueue(db);
    for (const convDoc of convSnap.docs) {
      const msgSnap = await convDoc.ref.collection("messages").select().get();
      for (const msgDoc of msgSnap.docs) {
        queue.delete(msgDoc.ref);
      }
      queue.delete(convDoc.ref);
    }
    await queue.commit();
    return convSnap.size;
  }
  /**
   * Permanently deletes all Firestore data belonging to the authenticated user:
   * conversations + messages, projects, generations, preferences, and user profile doc.
   */
  async deleteAllUserData(uid) {
    const db = this.getDb();
    const userDocRef = this.userRef(db, uid);
    const queue = new BatchQueue(db);
    const convSnap = await userDocRef.collection("conversations").select().get();
    for (const convDoc of convSnap.docs) {
      const msgSnap = await convDoc.ref.collection("messages").select().get();
      for (const msgDoc of msgSnap.docs) {
        queue.delete(msgDoc.ref);
      }
      queue.delete(convDoc.ref);
    }
    for (const subColName of ["projects", "generations", "preferences"]) {
      const subSnap = await userDocRef.collection(subColName).select().get();
      for (const doc of subSnap.docs) {
        queue.delete(doc.ref);
      }
    }
    queue.delete(userDocRef);
    await queue.commit();
  }
};
var firestoreRepository = new FirestoreRepository();

// server/services/repository.ts
function getStudioRepository() {
  return firestoreRepository;
}
function getRepositoryStatus() {
  const status = getFirebaseAdminStatus();
  return {
    provider: "firestore",
    persistentCloud: status.firestoreReady,
    credentialSource: status.credentialSource
  };
}

// server/routes/agent.ts
var agentRouter = Router();
function sendSseEvent(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}
`);
  res.write(`data: ${JSON.stringify(data)}

`);
}
function initSse(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
}
function formatErrorPayload(error) {
  return formatApiError(error, "Unexpected error while invoking fal Agent SDK.");
}
agentRouter.get("/status", (_req, res) => {
  res.json(falAgentService.getStatus());
});
agentRouter.post("/chat", requireFirebaseAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "A non-empty prompt is required."
    });
    return;
  }
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  try {
    const result = await falAgentService.runAgentTurn(
      body,
      controller.signal
    );
    res.json(result);
  } catch (error) {
    if (controller.signal.aborted) return;
    const err = formatErrorPayload(error);
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message
    });
  }
});
agentRouter.post("/stream", requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser.uid;
  const body = req.body;
  if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "A non-empty prompt is required."
    });
    return;
  }
  initSse(res);
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });
  try {
    const finalSnapshot = await falAgentService.streamAgentTurn(
      body,
      (snapshot) => {
        sendSseEvent(res, "snapshot", snapshot);
      },
      controller.signal
    );
    if (finalSnapshot && getFirebaseAdminStatus().firestoreReady && finalSnapshot.artifacts.length > 0) {
      const repo = getStudioRepository();
      await Promise.allSettled(
        finalSnapshot.artifacts.map(
          (artifact) => repo.saveGeneration(uid, {
            id: artifact.id,
            prompt: artifact.prompt || body.prompt.trim(),
            title: artifact.title,
            generationType: artifact.type === "video" ? "video" : "image",
            model: artifact.model || String(body.model ?? "auto"),
            resultUrl: artifact.url ?? null,
            conversationId: typeof body.conversationId === "string" ? body.conversationId : null,
            projectId: null,
            width: artifact.width ?? null,
            height: artifact.height ?? null,
            format: artifact.format ?? null,
            status: artifact.status === "failed" ? "failed" : "completed",
            createdAt: artifact.createdAt || (/* @__PURE__ */ new Date()).toISOString()
          })
        )
      );
    }
    sendSseEvent(res, "done", finalSnapshot ?? { completed: true });
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const err = formatErrorPayload(error);
      sendSseEvent(res, "error", { error: err.code, message: err.message });
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});
agentRouter.post("/answer", requireFirebaseAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body.responseId !== "string" || !body.responseId.trim() || typeof body.inputRequestId !== "string" || !body.inputRequestId.trim() || !body.answer) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "responseId, inputRequestId, and answer are required."
    });
    return;
  }
  initSse(res);
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });
  try {
    const finalSnapshot = await falAgentService.answerPendingInput(
      {
        responseId: body.responseId,
        inputRequestId: body.inputRequestId,
        answer: body.answer,
        promptContext: body.promptContext
      },
      (snapshot) => {
        sendSseEvent(res, "snapshot", snapshot);
      },
      controller.signal
    );
    sendSseEvent(res, "done", finalSnapshot ?? { completed: true });
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const err = formatErrorPayload(error);
      sendSseEvent(res, "error", { error: err.code, message: err.message });
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});
agentRouter.post("/cancel", requireFirebaseAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body.responseId !== "string" || !body.responseId.trim()) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "responseId is required."
    });
    return;
  }
  try {
    await falAgentService.cancelResponse(body.responseId);
    res.json({ cancelled: true, responseId: body.responseId });
  } catch (error) {
    const err = formatErrorPayload(error);
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message
    });
  }
});

// server/routes/assistant.ts
import { Router as Router2 } from "express";

// server/services/creativeAssistantService.ts
function getTemporalContext(clientDateIso) {
  const parsed = clientDateIso ? new Date(clientDateIso) : /* @__PURE__ */ new Date();
  const now = Number.isNaN(parsed.getTime()) ? /* @__PURE__ */ new Date() : parsed;
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  const formattedDate = `${monthNames[currentMonth - 1]} ${currentDay}, ${currentYear}`;
  const upcomingNewYear = currentMonth === 1 && currentDay <= 15 ? currentYear : currentYear + 1;
  return { formattedDate, currentYear, currentMonth, upcomingNewYear };
}
var VALID_INTENTS = /* @__PURE__ */ new Set([
  "general_chat",
  "brainstorming",
  "image_generation",
  "image_edit",
  "prompt_improvement",
  "image_variation",
  "follow_up",
  "template_discovery"
]);
var SYSTEM_PROMPT = `You are StudioPilot's Creative Director & Natural Language Understanding (NLU) Assistant.
You maintain natural, intelligent, multi-turn conversation continuity with the user\u2014just like Gemini or ChatGPT\u2014while deciding whether to reply conversationally, modify the current image, or generate a brand-new image.

Supported intents:
- "general_chat": greetings, thanks, feedback ("looks great", "nice"), or questions about the current design (e.g., "why gold?", "what font is this?", "suggest 3 captions for this poster", "what dress code should I write?"). Respond naturally and helpfully using the conversation context. Set shouldGenerateImage: false, shouldEditImage: false.
- "brainstorming": asking for creative ideas, concepts, campaign directions, or wording without asking to render yet. Set shouldGenerateImage: false, shouldEditImage: false.
- "template_discovery": asking to browse pre-made templates. Set shouldGenerateImage: false, shouldEditImage: false.
- "prompt_improvement": asking to rewrite or refine prompt text without generating an image yet. Set shouldGenerateImage: false, shouldEditImage: false.
- "image_generation": requesting to create a BRAND-NEW image or switching to a completely different subject/topic (e.g., "now make a birthday poster", "create a logo for my cafe", "generate an Ambedkar poster"). Set shouldGenerateImage: true, shouldEditImage: false.
- "image_edit": requesting to modify, refine, or update the CURRENT/PREVIOUS image (e.g., "change background to royal blue", "make the text gold", "add 9:00 PM", "remove the glass", "change 2025 to 2027"). Set shouldGenerateImage: true, shouldEditImage: true.
- "image_variation": requesting variations or alternate styles of the CURRENT/PREVIOUS image. Set shouldGenerateImage: true, shouldEditImage: true when a previous image exists.
- "follow_up": any concise follow-up referring to the CURRENT/PREVIOUS image (e.g., "make it warmer", "darker", "more luxury", "zoom out", "add fireworks", "try again with minimal style"). Set shouldGenerateImage: true, shouldEditImage: true when a previous image exists.

CRITICAL NLU CONTINUITY RULES:
1. Same Image vs. New Image: Look carefully at the conversation history and "Previous generated image available".
   - If the user refers to, tweaks, adds to, removes from, or restyles what was just generated ("make it...", "add...", "change the...", "instead of...", "put...", "use..."), classify as "follow_up" or "image_edit" with shouldEditImage: true so the EXISTING picture is modified!
   - If the user introduces a clearly new subject/occasion unrelated to editing the previous picture ("now make a...", "create a new...", "generate a..."), classify as "image_generation" with shouldEditImage: false.
   - If the user is chatting, thanking, or asking a question without requesting a visual render/edit, classify as "general_chat" or "brainstorming" with shouldGenerateImage: false.
2. Conversational Reply: ALWAYS write a warm, concise, human "assistantReply" that directly addresses what the user asked (e.g., confirming the exact edit made, answering their question, or introducing the new design).
3. Temporal & Date Reasoning: ALWAYS check "Current date" and "Upcoming New Year". If the user asks for a New Year / New Year's Eve poster, invitation, or greeting without specifying a year, ALWAYS use the upcoming New Year (e.g., in December 2026, New Year MUST be "2027" \u2014 NEVER 2024 or 2025).
4. Recognizable Subjects & Places:
   - Historical/cultural figures (e.g., Dr. B. R. Ambedkar): authentic, dignified, respectful portrait/poster composition with accurate attire, posture, and symbolism.
   - Historical entities (e.g., "Titanic"): authentic 1912 RMS Titanic four-funnel ocean liner.
   - Geographic locations (e.g., "Vizag RK Beach"): Ramakrishna Beach in Visakhapatnam, India, Bay of Bengal shoreline.
5. Aesthetic Art Direction (NEVER generic white-background stock clipart!):
   - Always craft rich, editorial, museum/agency-grade visuals with atmospheric depth, natural or studio lighting, tactile surfaces (e.g., deep indigo silk, warm sandstone, midnight obsidian, brushed gold, sunlit botanicals), and harmonious color grading.
   - NEVER leave the background as plain sterile white clipart unless the user explicitly asks for a white background.
   - Avoid childish cartoons, stock-vector explosions, or cluttered layouts.
6. Personalized Names & Exact Typography:
   - Whenever the user includes a recipient name, brand, date, or custom message (e.g., "greetings to vinsi", "invite for Priya", "cafe Aroma"), you MUST put the exact text in quotes inside enhancedPrompt (e.g., 'Display refined, legible typography reading "Happy Holi" with a warm personal dedication "To Vinsi"').
7. Never output SVG code or markup; always plan real AI image generation.
8. When editing ("shouldEditImage": true), write "enhancedPrompt" as a clear modification instruction that preserves the existing image's subject/composition while applying the requested changes.

Respond ONLY with valid JSON matching this exact shape (no markdown fences):
{
  "intent": "<one of the 8 intents>",
  "shouldGenerateImage": boolean,
  "shouldEditImage": boolean,
  "assistantReply": "Friendly, concise, natural response to the user.",
  "enhancedPrompt": "Carefully planned visual prompt string or null if not generating/editing/improving.",
  "suggestedAspectRatio": "1:1 | 4:5 | 3:4 | 16:9 | 9:16 | 3:2 | 2:3 | 21:9 | null",
  "suggestedTemplateKeywords": ["optional", "keywords"],
  "planningNotes": {
    "subject": "...",
    "entities": ["..."],
    "location": "...",
    "lighting": "...",
    "composition": "..."
  }
}`;
function parseJsonResponse(raw) {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
function normalizeLlmPlan(parsed, provider, req) {
  const intent = parsed.intent && VALID_INTENTS.has(parsed.intent) ? parsed.intent : req.hasAttachments || req.hasEditSource ? "image_edit" : "image_generation";
  const nonGenIntents = /* @__PURE__ */ new Set([
    "general_chat",
    "brainstorming",
    "template_discovery",
    "prompt_improvement"
  ]);
  const shouldGenerateImage = nonGenIntents.has(intent) ? false : Boolean(parsed.shouldGenerateImage);
  const canEdit = Boolean(
    req.hasAttachments || req.hasEditSource || req.lastGeneratedImageUrl
  );
  const shouldEditImage = shouldGenerateImage && canEdit && (Boolean(parsed.shouldEditImage) || intent === "image_edit" || intent === "follow_up" || intent === "image_variation");
  return {
    intent,
    shouldGenerateImage,
    shouldEditImage,
    assistantReply: typeof parsed.assistantReply === "string" && parsed.assistantReply.trim() ? parsed.assistantReply.trim() : shouldGenerateImage ? "Creating your image now." : "How can I help you create today?",
    enhancedPrompt: typeof parsed.enhancedPrompt === "string" && parsed.enhancedPrompt.trim() ? parsed.enhancedPrompt.trim() : shouldGenerateImage ? req.message.trim() : null,
    suggestedAspectRatio: typeof parsed.suggestedAspectRatio === "string" && parsed.suggestedAspectRatio !== "null" ? parsed.suggestedAspectRatio : null,
    suggestedTemplateKeywords: Array.isArray(parsed.suggestedTemplateKeywords) ? parsed.suggestedTemplateKeywords.map(String).slice(0, 6) : [],
    planningNotes: parsed.planningNotes && typeof parsed.planningNotes === "object" ? parsed.planningNotes : null,
    usedLlm: true,
    provider
  };
}
function buildSemanticNlpPrompt(rawText, temporal) {
  const cleaned = rawText.replace(/^(please\s+)?(can you\s+|could you\s+)?(create|generate|make|design|draw|render|build)\s+(me\s+)?(an?\s+)?/i, "").trim();
  const lower = rawText.toLowerCase();
  const hasExplicitYear = /\b20\d{2}\b/.test(rawText);
  if (/\b(new\s*year|nye|happy\s*new\s*year)\b/i.test(lower)) {
    const targetYear = hasExplicitYear ? rawText.match(/\b(20\d{2})\b/)[1] : String(temporal.upcomingNewYear);
    const isInvite = /\b(invitation|invite|party|celebration|gala|event)\b/i.test(lower);
    const enhancedPrompt = isInvite ? `Luxury modern editorial New Year's Eve ${targetYear} party invitation poster design, deep midnight obsidian and brushed champagne gold palette, subtle architectural light rays and soft golden bokeh, refined serif headline typography reading "NEW YEAR'S EVE ${targetYear}" with clean minimalist event details layout below, sophisticated adult celebration aesthetic, balanced negative space, crisp print-ready graphic design, no childish clipart, no cartoon illustrations, no outdated years.` : `Refined modern editorial New Year ${targetYear} poster design, deep midnight navy and warm champagne gold accents, atmospheric festive light bokeh, crisp minimalist typography reading "HAPPY NEW YEAR ${targetYear}", balanced composition, high-craft studio graphic design, no childish clipart, no outdated years.`;
    return {
      enhancedPrompt,
      suggestedAspectRatio: "4:5",
      planningNotes: {
        subject: `New Year ${targetYear} ${isInvite ? "Party Invitation" : "Poster"}`,
        entities: [`Year ${targetYear}`],
        lighting: "Warm champagne gold bokeh against deep midnight ambient lighting",
        composition: "Vertical 4:5 editorial layout with clean typographic hierarchy"
      }
    };
  }
  if (/\b(invitation|invite)\b/i.test(lower)) {
    const isBirthday = /\bbirthday\b/i.test(lower);
    const isWedding = /\b(wedding|marriage|engagement)\b/i.test(lower);
    const styleDesc = isWedding ? "timeless ivory, warm gold foil, and botanical fine-art editorial aesthetic" : isBirthday ? "chic modern celebration aesthetic with warm ambient studio lighting, subtle metallic accents, and refined typography" : "sophisticated modern editorial event aesthetic with rich dark-and-gold or warm minimalist styling";
    return {
      enhancedPrompt: `High-craft modern ${cleaned} design, ${styleDesc}, crisp legible headline typography, structured minimalist event details hierarchy, balanced margins and negative space, studio-grade print quality, no childish clipart, no cartoon graphics, no watermarks.`,
      suggestedAspectRatio: "4:5",
      planningNotes: {
        subject: cleaned,
        lighting: "Warm editorial studio lighting",
        composition: "Vertical 4:5 invitation layout with clear typographic hierarchy"
      }
    };
  }
  if (/\b(poster|flyer|banner|advertisement|ad\b|instagram|promotional|promo|greeting)\b/i.test(lower)) {
    const isSocial = /\b(instagram|social|square)\b/i.test(lower);
    const aspect = isSocial ? "1:1" : "4:5";
    return {
      enhancedPrompt: `Professional high-craft graphic design for ${cleaned}: modern editorial art direction, rich tactile lighting and depth, crisp legible headline typography with clean visual hierarchy, cohesive color palette, balanced negative space, commercial studio quality, no childish clipart, no clutter, no watermarks.`,
      suggestedAspectRatio: aspect,
      planningNotes: {
        subject: cleaned,
        lighting: "Controlled commercial studio lighting",
        composition: `${aspect} editorial poster composition with focal clarity`
      }
    };
  }
  if (/\b(logo|brand mark|monogram|emblem)\b/i.test(lower)) {
    return {
      enhancedPrompt: `Minimalist modern brand identity concept for ${cleaned}: clean geometric vector-inspired precision, strong silhouette, balanced negative space, presented on a refined matte neutral backdrop, timeless professional branding, no clutter, no mockup watermarks.`,
      suggestedAspectRatio: "1:1",
      planningNotes: {
        subject: cleaned,
        composition: "Centered 1:1 minimalist brand mark"
      }
    };
  }
  return {
    enhancedPrompt: `${rawText.trim()}, photorealistic editorial art direction, natural cinematic lighting, rich surface texture and depth, crisp focal clarity, balanced composition, no watermarks or artifacts.`,
    suggestedAspectRatio: null,
    planningNotes: {
      subject: cleaned || rawText.trim(),
      lighting: "Natural cinematic lighting",
      composition: "Balanced editorial framing"
    }
  };
}
function buildGuardrailPlan(req) {
  const text = req.message.trim();
  const lower = text.toLowerCase();
  const temporal = getTemporalContext(req.clientDateIso);
  const hasPreviousImage = Boolean(
    req.hasAttachments || req.hasEditSource || req.lastGeneratedImageUrl
  );
  const compact = text.replace(/[^a-z0-9]/gi, "");
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const isGreeting = !req.hasAttachments && !req.hasEditSource && (/^(hi+|hey+|hello+|helo+|hlo+|good\s*(morning|afternoon|evening|night)|namaste|vanakkam|salaam|greetings|sup|what'?s\s*up|howdy)[!,.\s?]*$/i.test(
    lower
  ) || /^(hi+|hey+|hello+)\s+(there|bro|buddy|friend|studio|studiopilot|ai|bot|assistant|team|everyone)[!,.\s?]*$/i.test(
    lower
  ));
  if (isGreeting) {
    return {
      intent: "general_chat",
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply: "Hey! Welcome to StudioPilot \u2014 your creative studio.\n\nShare your idea in simple words and tap **Enhance** or **Generate** directly. What are we creating today?",
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [req.season ?? "winter", "diwali"],
      planningNotes: null,
      usedLlm: false,
      provider: "guardrail"
    };
  }
  const isSmallTalkOrTest = !req.hasAttachments && !req.hasEditSource && (/^(how are you|how r u|who are you|what is this|what can you do|what do you do|help|help me|guide me|how to use|thanks|thank you|thx|ty|great|awesome|cool|nice|good|bye|ok|okay|fine|sure|test|testing|demo|sample|abc|xyz|nothing|none|lol|ping|hola)[!,.\s?]*$/i.test(
    lower
  ) || /^(asdf|qwer|zxcv)/i.test(compact) || compact.length <= 2 || /^(.)\1{2,}$/i.test(compact) || /^\d+$/.test(compact) || wordCount === 1 && compact.length >= 4 && !/[aeiouy]/i.test(compact));
  if (isSmallTalkOrTest) {
    return {
      intent: "general_chat",
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply: "I'm StudioPilot \u2014 ready whenever inspiration strikes.\n\nShare a clear scene, occasion, or visual concept to generate an image, tap **Enhance** in the chat box to expand a short idea, or browse **Explore Templates** to start from a curated design.",
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: ["templates"],
      planningNotes: null,
      usedLlm: false,
      provider: "guardrail"
    };
  }
  const asksForIdeas = !req.hasAttachments && !req.hasEditSource && /\b(give me .*ideas?|brainstorm|suggest .*ideas?|what should i (create|make|generate)|creative ideas?|write a prompt|improve (this|my) prompt)\b/i.test(
    lower
  ) && !/\b(generate the image|render it now)\b/i.test(lower);
  if (asksForIdeas) {
    const season = req.season ?? "winter";
    const seasonIdeas = season === "monsoon" ? [
      "A traditional Kerala hut beside a tranquil rain-filled backwater lake.",
      "A wooden boat drifting silently through lush green monsoon hills."
    ] : season === "summer" ? [
      "Warm minimalist desert sand dunes at golden hour.",
      "A serene modern coastal summer resort bathed in soft morning light."
    ] : [
      "A peaceful wooden boat floating on a misty winter mountain lake.",
      "A calm architectural pine cabin illuminated gently at blue-hour dawn."
    ];
    return {
      intent: "brainstorming",
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply: `Here are a few creative directions to explore:

\u2022 ${seasonIdeas[0]}
\u2022 ${seasonIdeas[1]}
\u2022 A refined Diwali greeting design with warm brass diyas on deep indigo silk.
\u2022 A minimalist luxury product shot resting on dark honed stone.

Type any idea in the chat box and tap **Enhance** or **Generate** directly.`,
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [season, "diwali", "minimal"],
      planningNotes: null,
      usedLlm: false,
      provider: "guardrail"
    };
  }
  const startsFreshCreation = /^(create|generate|make|draw|design)\s+(a\s+)?(new\s+)?(poster|image|logo|banner|invitation|portrait|photo|picture|flyer)\b/i.test(
    lower
  ) && !/\b(this|that|it|previous|same|existing)\b/i.test(lower);
  const looksLikeFollowUpEdit = hasPreviousImage && !startsFreshCreation && (/\b(make|change|replace|remove|add|put|update|modify|edit|refine|adjust|fix|more|less|warmer|cooler|brighter|darker|zoom|background|lighting|sky|color|colour|text|font|title|date|year|time|venue|variation|variations|try again|instead|without|keep)\b/i.test(
    lower
  ) || wordCount <= 6);
  if (looksLikeFollowUpEdit) {
    const isVariation = /\bvariation/i.test(lower);
    const editPrompt = req.lastGeneratedPrompt ? `Modify the existing image (${req.lastGeneratedPrompt.slice(0, 280)}) with this update: ${text}. Keep the overall subject, layout, and quality cohesive while applying the requested change cleanly.` : text;
    return {
      intent: isVariation ? "image_variation" : "image_edit",
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: `Updating your design: ${text}`,
      enhancedPrompt: editPrompt,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [],
      planningNotes: {
        subject: "Follow-up modification",
        composition: "Preserves previous image composition while applying requested edit"
      },
      usedLlm: false,
      provider: "guardrail"
    };
  }
  const isEdit = Boolean(req.hasAttachments || req.hasEditSource);
  if (isEdit) {
    return {
      intent: hasPreviousImage ? "image_edit" : "image_generation",
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: "Editing your image...",
      enhancedPrompt: text,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [],
      planningNotes: null,
      usedLlm: false,
      provider: "guardrail"
    };
  }
  const semantic = buildSemanticNlpPrompt(text, temporal);
  return {
    intent: "image_generation",
    shouldGenerateImage: true,
    shouldEditImage: false,
    assistantReply: "Creating your design...",
    enhancedPrompt: semantic.enhancedPrompt,
    suggestedAspectRatio: semantic.suggestedAspectRatio,
    suggestedTemplateKeywords: [],
    planningNotes: semantic.planningNotes,
    usedLlm: false,
    provider: "guardrail"
  };
}
function formatUserContext(req) {
  const temporal = getTemporalContext(req.clientDateIso);
  const recentHistory = (req.history ?? []).slice(-6).map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}${h.hasImage ? " [produced an image]" : ""}`).join("\n");
  return [
    `Current date: ${temporal.formattedDate} (Current year: ${temporal.currentYear}, Upcoming New Year: ${temporal.upcomingNewYear})`,
    `Current season: ${req.season ?? "unknown"}`,
    `Has attached reference images: ${Boolean(req.hasAttachments)}`,
    `Explicitly editing source image: ${Boolean(req.hasEditSource)}`,
    `Previous generated image available: ${Boolean(req.lastGeneratedImageUrl)}`,
    req.lastGeneratedPrompt ? `Last generated prompt: "${req.lastGeneratedPrompt}"` : "",
    recentHistory ? `
Recent conversation:
${recentHistory}` : "",
    `
Latest user message:
"${req.message.trim()}"`
  ].filter(Boolean).join("\n");
}
function buildGeminiContents(req) {
  const temporal = getTemporalContext(req.clientDateIso);
  const contents = [];
  for (const turn of (req.history ?? []).slice(-10)) {
    const role = turn.role === "assistant" ? "model" : "user";
    const text = role === "user" ? turn.content : [
      turn.content,
      turn.hasImage ? "[Generated/edited an image]" : "",
      turn.promptUsed ? `[Prompt used: "${turn.promptUsed.slice(0, 400)}"]` : ""
    ].filter(Boolean).join("\n");
    if (text.trim()) {
      contents.push({ role, parts: [{ text: text.trim() }] });
    }
  }
  const stateContext = [
    `[Context] Current date: ${temporal.formattedDate} (Current year: ${temporal.currentYear}, Upcoming New Year: ${temporal.upcomingNewYear})`,
    `Current season: ${req.season ?? "unknown"}`,
    `Has attached reference images: ${Boolean(req.hasAttachments)}`,
    `Explicitly editing source image: ${Boolean(req.hasEditSource)}`,
    `Previous generated image available: ${Boolean(req.lastGeneratedImageUrl)}`,
    req.lastGeneratedPrompt ? `Last generated prompt: "${req.lastGeneratedPrompt}"` : "",
    `
Latest user message:
"${req.message.trim()}"`
  ].filter(Boolean).join("\n");
  contents.push({ role: "user", parts: [{ text: stateContext }] });
  return contents;
}
async function callGemini(req) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const candidates = Array.from(
    new Set([
      process.env.GEMINI_MODEL?.trim(),
      "gemini-3.5-flash-lite",
      "gemini-flash-latest"
    ].filter((m) => Boolean(m)))
  );
  const contents = buildGeminiContents(req);
  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      signal: AbortSignal.timeout(1e4),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json"
        }
      })
    });
    if (response.status === 404) {
      continue;
    }
    if (!response.ok) {
      console.warn(`[CreativeAssistant] Gemini (${model}) returned HTTP ${response.status}`);
      return null;
    }
    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = parseJsonResponse(rawText);
    if (!parsed) return null;
    return normalizeLlmPlan(parsed, "gemini", req);
  }
  console.warn("[CreativeAssistant] All candidate Gemini models returned HTTP 404");
  return null;
}
async function callOpenAi(req) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    signal: AbortSignal.timeout(1e4),
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: formatUserContext(req) }
      ]
    })
  });
  if (!response.ok) {
    console.warn(`[CreativeAssistant] OpenAI returned HTTP ${response.status}`);
    return null;
  }
  const data = await response.json();
  const rawText = data.choices?.[0]?.message?.content ?? "";
  const parsed = parseJsonResponse(rawText);
  if (!parsed) return null;
  return normalizeLlmPlan(parsed, "openai", req);
}
var CreativeAssistantService = class {
  async planTurn(req) {
    const config = getServerConfig();
    if (config.reasoningProvider === "gemini") {
      try {
        const res = await callGemini(req);
        if (res) return res;
      } catch (err) {
        console.warn("[CreativeAssistant] Gemini call failed:", err);
      }
    } else if (config.reasoningProvider === "openai") {
      try {
        const res = await callOpenAi(req);
        if (res) return res;
      } catch (err) {
        console.warn("[CreativeAssistant] OpenAI call failed:", err);
      }
    }
    return buildGuardrailPlan(req);
  }
};
var creativeAssistantService = new CreativeAssistantService();

// server/routes/assistant.ts
var assistantRouter = Router2();
assistantRouter.post("/plan", requireFirebaseAuth, async (req, res) => {
  const body = req.body;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "A non-empty message is required."
    });
    return;
  }
  if (message.length > 4e3) {
    res.status(400).json({
      error: "MESSAGE_TOO_LONG",
      message: "Message exceeds the 4,000 character limit."
    });
    return;
  }
  try {
    const plan = await creativeAssistantService.planTurn({
      message,
      history: Array.isArray(body?.history) ? body.history.slice(-10) : [],
      hasAttachments: Boolean(body?.hasAttachments),
      hasEditSource: Boolean(body?.hasEditSource),
      lastGeneratedPrompt: typeof body?.lastGeneratedPrompt === "string" ? body.lastGeneratedPrompt.slice(0, 2e3) : null,
      lastGeneratedImageUrl: typeof body?.lastGeneratedImageUrl === "string" ? body.lastGeneratedImageUrl.slice(0, 2048) : null,
      clientDateIso: typeof body?.clientDateIso === "string" ? body.clientDateIso.slice(0, 64) : void 0,
      season: body?.season === "winter" || body?.season === "summer" || body?.season === "monsoon" ? body.season : void 0
    });
    res.json(plan);
  } catch (err) {
    console.error("[Assistant] Failed to plan turn:", err);
    res.status(500).json({
      error: "ASSISTANT_ERROR",
      message: "Could not process your request right now."
    });
  }
});

// server/routes/auth.ts
import { Router as Router3 } from "express";
var authRouter = Router3();
authRouter.get("/status", (_req, res) => {
  const config = getServerConfig();
  const adminStatus = getFirebaseAdminStatus();
  res.json({
    provider: "firebase",
    authConfigured: adminStatus.authReady,
    projectIdConfigured: Boolean(config.firebaseProjectId),
    firestoreReady: adminStatus.firestoreReady,
    dbProvider: "firestore",
    dbPersistentCloud: adminStatus.firestoreReady
  });
});
authRouter.get("/me", requireFirebaseAuth, async (req, res) => {
  const claims = req.authUser;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();
  try {
    let profile = await repo.getProfile(claims.uid);
    if (!profile) {
      profile = await repo.upsertProfile({
        uid: claims.uid,
        email: claims.email,
        displayName: claims.name,
        photoURL: claims.photoURL,
        accountType: claims.accountType,
        emailVerified: claims.emailVerified
      });
    } else if (profile.accountType === "anonymous" && claims.accountType !== "anonymous") {
      profile = await repo.upsertProfile({
        uid: claims.uid,
        email: claims.email,
        displayName: claims.name || profile.displayName,
        photoURL: claims.photoURL ?? profile.photoURL,
        accountType: claims.accountType,
        emailVerified: claims.emailVerified
      });
    }
    res.json({
      authenticated: true,
      user: profile,
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud
    });
  } catch (err) {
    if (err instanceof FirestoreNotConfiguredError) {
      res.status(503).json({
        error: err.code,
        message: err.message
      });
      return;
    }
    console.error("[Auth] Failed to load profile:", err);
    res.status(500).json({
      error: "PROFILE_LOAD_ERROR",
      message: "Could not load your account profile."
    });
  }
});
authRouter.patch("/profile", requireFirebaseAuth, async (req, res) => {
  const claims = req.authUser;
  const repo = getStudioRepository();
  const body = req.body;
  const requestedName = typeof body?.displayName === "string" && body.displayName.trim() ? body.displayName.trim() : typeof body?.name === "string" && body.name.trim() ? body.name.trim() : claims.name;
  try {
    const profile = await repo.upsertProfile({
      uid: claims.uid,
      email: claims.email,
      displayName: requestedName,
      photoURL: claims.photoURL,
      accountType: claims.accountType,
      emailVerified: claims.emailVerified,
      onboardingCompleted: typeof body?.onboardingCompleted === "boolean" ? body.onboardingCompleted : void 0
    });
    res.json({ user: profile });
  } catch (err) {
    if (err instanceof FirestoreNotConfiguredError) {
      res.status(503).json({
        error: err.code,
        message: err.message
      });
      return;
    }
    console.error("[Auth] Failed to update profile:", err);
    res.status(500).json({
      error: "PROFILE_UPDATE_ERROR",
      message: "Could not update your profile."
    });
  }
});
authRouter.delete("/account", requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser.uid;
  const repo = getStudioRepository();
  const adminStatus = getFirebaseAdminStatus();
  let firestoreDeleted = false;
  let authDeleted = false;
  try {
    if (adminStatus.firestoreReady) {
      await repo.deleteAllUserData(uid);
      firestoreDeleted = true;
    }
    const adminAuth = getFirebaseAdminAuth();
    if (adminAuth && adminStatus.credentialSource !== "none") {
      await adminAuth.deleteUser(uid);
      authDeleted = true;
    }
    if (!firestoreDeleted && !authDeleted) {
      res.status(503).json({
        error: "ACCOUNT_DELETE_REQUIRES_ADMIN",
        message: "Server Firebase Admin credentials are not configured yet. Configure GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON on the backend to enable permanent server-side deletion."
      });
      return;
    }
    res.json({
      ok: true,
      firestoreDeleted,
      authDeleted
    });
  } catch (err) {
    console.error("[Auth] Failed to delete account:", err);
    res.status(500).json({
      error: "ACCOUNT_DELETE_FAILED",
      message: "Could not permanently delete your account right now. Please try again."
    });
  }
});

// server/routes/health.ts
import { Router as Router4 } from "express";
var healthRouter = Router4();
healthRouter.get("/", (_req, res) => {
  const config = getServerConfig();
  const agentStatus = falAgentService.getStatus();
  const adminStatus = getFirebaseAdminStatus();
  res.json({
    status: "ok",
    service: "studiopilot-backend",
    phase: 2,
    agentSdkIntegrated: agentStatus.sdkIntegrated,
    falKeyConfigured: config.falKeyConfigured,
    reasoningConfigured: config.reasoningConfigured,
    reasoningProvider: config.reasoningProvider,
    authProvider: "firebase",
    authConfigured: adminStatus.authReady,
    dbProvider: "firestore",
    dbPersistentCloud: adminStatus.firestoreReady,
    authorizedModelsCount: AUTHORIZED_MODELS.length,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});

// server/routes/media.ts
import { Router as Router5 } from "express";
var mediaRouter = Router5();
var SAFE_EXTENSIONS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "webp", "gif"]);
mediaRouter.get("/download", requireFirebaseAuth, async (req, res) => {
  const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
  const rawFilename = typeof req.query.filename === "string" ? req.query.filename.trim() : "studiopilot-image.png";
  if (!rawUrl || !isAllowedFalMediaUrl(rawUrl)) {
    res.status(400).json({
      error: "INVALID_MEDIA_URL",
      message: "Only valid HTTPS fal.media URLs can be downloaded."
    });
    return;
  }
  const sanitizedBase = rawFilename.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 80);
  const extMatch = sanitizedBase.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch && SAFE_EXTENSIONS.has(extMatch[1].toLowerCase()) ? extMatch[1].toLowerCase() : "png";
  const baseWithoutExt = sanitizedBase.replace(/\.[a-zA-Z0-9]+$/, "") || "studiopilot-image";
  const safeFilename = `${baseWithoutExt}.${ext}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3e4);
  try {
    const upstream = await fetch(rawUrl, { signal: controller.signal });
    if (!upstream.ok) {
      res.status(502).json({
        error: "UPSTREAM_DOWNLOAD_FAILED",
        message: `Failed to fetch media (HTTP ${upstream.status}).`
      });
      return;
    }
    const contentType = upstream.headers.get("content-type") || "application/octet-stream";
    if (!contentType.startsWith("image/")) {
      res.status(415).json({
        error: "INVALID_MEDIA_TYPE",
        message: "Requested URL did not return an image."
      });
      return;
    }
    const arrayBuffer = await upstream.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
    res.setHeader("Content-Length", String(buffer.byteLength));
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(buffer);
  } catch (error) {
    res.status(502).json({
      error: "DOWNLOAD_ERROR",
      message: error instanceof Error && error.name === "AbortError" ? "Media download timed out." : "Could not download media file from CDN."
    });
  } finally {
    clearTimeout(timeout);
  }
});

// server/routes/models.ts
import crypto2 from "node:crypto";
import { Router as Router6 } from "express";

// server/services/falModelService.ts
import { ApiError as ApiError2, createFalClient as createFalClient3 } from "@fal-ai/client";
function inferFormat(contentType, fallback) {
  if (!contentType) return fallback;
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpeg";
  return fallback;
}
var FalModelService = class {
  activeJobs = /* @__PURE__ */ new Map();
  createClient() {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        "FAL_KEY is not configured on the server. Add a valid FAL_KEY to your .env file and restart the backend."
      );
    }
    return createFalClient3({ credentials: apiKey });
  }
  async cancelRequest(requestId) {
    const job = this.activeJobs.get(requestId);
    if (!job) return false;
    this.activeJobs.delete(requestId);
    try {
      const client = this.createClient();
      await client.queue.cancel(job.endpointId, { requestId: job.requestId });
      return true;
    } catch {
      return false;
    }
  }
  async streamImageGeneration(request, onSnapshot, signal) {
    const attachmentIds = Array.isArray(request.attachmentIds) ? request.attachmentIds.filter((id) => typeof id === "string" && id.trim().length > 0) : [];
    const sourceImageUrls = Array.isArray(request.sourceImageUrls) ? request.sourceImageUrls.filter((u) => typeof u === "string" && u.trim().length > 0) : [];
    const imageUrls = [];
    for (const url of sourceImageUrls) {
      if (!isAllowedFalMediaUrl(url)) {
        throw new ModelValidationError(
          "Source image URL must be a valid HTTPS fal.media URL."
        );
      }
      if (!imageUrls.includes(url)) {
        imageUrls.push(url);
      }
    }
    if (attachmentIds.length > 0) {
      const { found, missing } = storageService.resolveAttachmentIds(attachmentIds);
      for (const att of found) {
        if (!imageUrls.includes(att.falUrl)) {
          imageUrls.push(att.falUrl);
        }
      }
      if (missing.length > 0 && imageUrls.length === 0) {
        throw new ModelValidationError(
          `One or more reference attachments have expired or were lost after a server restart (${missing.length} missing). Please re-upload your image.`
        );
      }
    }
    const settings = normalizeSettings(request.settings);
    const isAutoMode = Boolean(request.autoMode) || !request.model || request.model === "auto";
    const primary = buildAuthorizedModelPayload({
      requestedModel: request.model,
      autoMode: request.autoMode,
      prompt: request.prompt,
      settings,
      imageUrls
    });
    const fallbackOrder = {
      "google/nano-banana-2.1": ["openai/gpt-image-2", "fal-ai/flux/dev", "fal-ai/flux/schnell"],
      "openai/gpt-image-2": ["google/nano-banana-2.1", "fal-ai/flux/dev", "fal-ai/flux/schnell"],
      "fal-ai/flux/dev": ["fal-ai/flux/schnell"],
      "fal-ai/flux/schnell": [],
      "openai/gpt-image-2/edit": ["google/nano-banana-2.1/edit"],
      "google/nano-banana-2.1/edit": imageUrls.length <= 16 ? ["openai/gpt-image-2/edit"] : []
    };
    const candidateModels = isAutoMode ? [primary.payload.modelId, ...fallbackOrder[primary.payload.modelId]] : [primary.payload.modelId];
    const client = this.createClient();
    const localJobKey = `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let lastError = null;
    for (let attemptIdx = 0; attemptIdx < candidateModels.length; attemptIdx++) {
      const subscribeTimeoutMs = process.env.VERCEL ? attemptIdx === 0 ? 4e4 : 18e3 : 15e4;
      const attemptModelId = candidateModels[attemptIdx];
      const isFallback = attemptIdx > 0;
      const { payload, selectionReason } = isFallback ? buildAuthorizedModelPayload({
        requestedModel: attemptModelId,
        autoMode: false,
        prompt: request.prompt,
        settings,
        imageUrls
      }) : primary;
      const spec = MODEL_SPECS[payload.modelId];
      let currentRequestId = localJobKey;
      let enqueuedRequestId = null;
      const activities = [
        {
          id: `act_route_${Date.now()}_${attemptIdx}`,
          label: isFallback ? "Fallback Model Selected" : spec.mode === "image-edit" ? "Image Edit Selected" : "Model Selected",
          detail: isFallback ? `Switched to ${spec.name} (${payload.modelId}) after previous model failed.` : `${spec.name} (${payload.modelId}) \u2014 ${selectionReason}`,
          status: "info",
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        },
        ...payload.warnings.map((warning, idx) => ({
          id: `act_warn_${Date.now()}_${idx}`,
          label: "Parameter Adjusted",
          detail: warning,
          status: "info",
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        }))
      ];
      onSnapshot({
        requestId: currentRequestId,
        mode: "standard",
        status: "queued",
        modelUsed: payload.modelId,
        selectionReason: isFallback ? `Fallback to ${spec.name} after ${MODEL_SPECS[candidateModels[attemptIdx - 1]].name} was unavailable.` : selectionReason,
        outputText: isFallback ? `Retrying with ${spec.name}...` : `Submitting ${spec.mode === "image-edit" ? "edit" : "generation"} job to ${spec.name}...`,
        artifacts: [],
        activities: [...activities],
        warnings: payload.warnings.length > 0 ? payload.warnings : void 0,
        error: null
      });
      if (signal?.aborted) {
        throw new Error("Request cancelled by user.");
      }
      const onAbort = () => {
        if (enqueuedRequestId) {
          void this.cancelRequest(enqueuedRequestId);
        }
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const result = await client.subscribe(
          payload.modelId,
          {
            input: payload.input,
            logs: true,
            timeout: subscribeTimeoutMs,
            onEnqueue: (requestId) => {
              enqueuedRequestId = requestId;
              currentRequestId = requestId;
              this.activeJobs.set(requestId, {
                endpointId: payload.modelId,
                requestId
              });
              if (signal?.aborted) {
                void this.cancelRequest(requestId);
                return;
              }
              activities.unshift({
                id: `act_enqueue_${requestId}`,
                label: "Queued on fal.ai",
                detail: `${spec.name} \xB7 Request ${requestId}`,
                status: "active",
                timestamp: (/* @__PURE__ */ new Date()).toISOString()
              });
              onSnapshot({
                requestId: currentRequestId,
                mode: "standard",
                status: "queued",
                modelUsed: payload.modelId,
                selectionReason,
                outputText: `Queued on ${spec.name} (${requestId})...`,
                artifacts: [],
                activities: activities.slice(0, 10),
                warnings: payload.warnings.length > 0 ? payload.warnings : void 0,
                error: null
              });
            },
            onQueueUpdate: (update) => {
              if (signal?.aborted) return;
              if (update.status === "IN_PROGRESS") {
                const latestLogs = "logs" in update && Array.isArray(update.logs) ? update.logs.map((l) => l.message).filter(Boolean) : [];
                const detail = latestLogs[latestLogs.length - 1] ?? `Running ${spec.name}...`;
                activities.unshift({
                  id: `act_prog_${Date.now()}`,
                  label: spec.mode === "image-edit" ? "Editing image" : "Generating image",
                  detail,
                  status: "active",
                  timestamp: (/* @__PURE__ */ new Date()).toISOString()
                });
                onSnapshot({
                  requestId: currentRequestId,
                  mode: "standard",
                  status: "in_progress",
                  modelUsed: payload.modelId,
                  selectionReason,
                  outputText: latestLogs.length > 0 ? `${spec.name}: ${detail}` : `${spec.mode === "image-edit" ? "Editing" : "Generating"} with ${spec.name}...`,
                  artifacts: [],
                  activities: activities.slice(0, 10),
                  warnings: payload.warnings.length > 0 ? payload.warnings : void 0,
                  error: null
                });
              }
            }
          }
        );
        if (enqueuedRequestId) {
          this.activeJobs.delete(enqueuedRequestId);
        }
        const data = result.data ?? {};
        const images = Array.isArray(data.images) ? data.images : [];
        const nsfwFlags = Array.isArray(data.has_nsfw_concepts) ? data.has_nsfw_concepts : [];
        const artifacts = images.map((img, idx) => {
          if (!img?.url) return null;
          const format = inferFormat(img.content_type, payload.resolvedFormat);
          const item = {
            id: `${result.requestId}_img_${idx}`,
            type: "image",
            status: "completed",
            url: img.url,
            title: spec.mode === "image-edit" ? `${spec.name} Edit` : `${spec.name} Image`,
            prompt: request.prompt.trim(),
            model: payload.modelId,
            width: typeof img.width === "number" ? img.width : void 0,
            height: typeof img.height === "number" ? img.height : void 0,
            format,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          return item;
        }).filter((item) => item !== null);
        if (artifacts.length === 0 && attemptIdx < candidateModels.length - 1) {
          lastError = new Error(`${spec.name} returned no images.`);
          continue;
        }
        const flaggedCount = nsfwFlags.filter(Boolean).length;
        const warnings = [...payload.warnings];
        if (isFallback) {
          warnings.push(
            `Primary model (${MODEL_SPECS[candidateModels[0]].name}) was unavailable; generated with ${spec.name}.`
          );
        }
        if (flaggedCount > 0) {
          warnings.push(
            `${flaggedCount} output image${flaggedCount === 1 ? " was" : "s were"} flagged by the safety checker.`
          );
        }
        activities.unshift({
          id: `act_done_${result.requestId}`,
          label: spec.mode === "image-edit" ? "Edit completed" : "Generation completed",
          detail: `Received ${artifacts.length} image${artifacts.length === 1 ? "" : "s"} from ${spec.name}.`,
          status: "done",
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        });
        const modelDescription = typeof data.description === "string" && data.description.trim() ? `

${data.description.trim()}` : "";
        const finalSnapshot = {
          requestId: result.requestId,
          mode: "standard",
          status: "completed",
          modelUsed: payload.modelId,
          selectionReason: isFallback ? `Fallback to ${spec.name} after primary model error.` : selectionReason,
          outputText: artifacts.length > 0 ? `${spec.mode === "image-edit" ? "Edited" : "Generated"} ${artifacts.length} image${artifacts.length === 1 ? "" : "s"} with ${spec.name}.${modelDescription}` : `Completed ${spec.name} request, but no image was returned.`,
          artifacts,
          activities: activities.slice(0, 10),
          warnings: warnings.length > 0 ? warnings : void 0,
          error: null
        };
        onSnapshot(finalSnapshot);
        return finalSnapshot;
      } catch (err) {
        lastError = err;
        if (signal?.aborted) {
          throw err;
        }
        if (err instanceof ModelValidationError || err instanceof AppConfigError) {
          throw err;
        }
        if (err instanceof ApiError2 && err.status === 401) {
          throw err;
        }
        const hasMoreFallbacks = attemptIdx < candidateModels.length - 1;
        if (!hasMoreFallbacks) {
          throw err;
        }
        const formatted = formatApiError(err, "Model request failed.");
        console.warn(
          `[FalModelService] ${payload.modelId} failed (${formatted.code}: ${formatted.message}); trying fallback model.`
        );
      } finally {
        signal?.removeEventListener("abort", onAbort);
        if (enqueuedRequestId) {
          this.activeJobs.delete(enqueuedRequestId);
        }
      }
    }
    throw lastError ?? new Error("Image generation failed across all available models.");
  }
};
var falModelService = new FalModelService();

// server/routes/models.ts
var modelsRouter = Router6();
function sendSseEvent2(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}
`);
  res.write(`data: ${JSON.stringify(data)}

`);
}
function initSse2(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
}
modelsRouter.get("/list", (_req, res) => {
  res.json({
    models: AUTHORIZED_MODEL_LIST
  });
});
modelsRouter.post("/cancel", requireFirebaseAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body.requestId !== "string" || !body.requestId.trim()) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "requestId is required."
    });
    return;
  }
  const cancelled = await falModelService.cancelRequest(body.requestId.trim());
  res.json({ cancelled, requestId: body.requestId.trim() });
});
modelsRouter.post("/stream", requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser.uid;
  const body = req.body;
  if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) {
    res.status(400).json({
      error: "INVALID_REQUEST",
      message: "A non-empty prompt is required."
    });
    return;
  }
  const lockHash = crypto2.createHash("sha256").update(
    JSON.stringify({
      uid,
      conv: body.conversationId ?? "",
      prompt: body.prompt.trim(),
      model: body.model ?? "auto",
      auto: Boolean(body.autoMode),
      atts: body.attachmentIds ?? [],
      srcs: body.sourceImageUrls ?? [],
      settings: body.settings ?? {}
    })
  ).digest("hex");
  if (!acquireDuplicateLock(lockHash)) {
    res.status(409).json({
      error: "DUPLICATE_REQUEST",
      message: "An identical request is already running. Please wait for it to finish."
    });
    return;
  }
  initSse2(res);
  const controller = new AbortController();
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(": ping\n\n");
    }
  }, 15e3);
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  try {
    const finalSnapshot = await falModelService.streamImageGeneration(
      body,
      (snapshot) => sendSseEvent2(res, "snapshot", snapshot),
      controller.signal
    );
    if (getFirebaseAdminStatus().firestoreReady && finalSnapshot.artifacts.length > 0) {
      const repo = getStudioRepository();
      const isEdit = Array.isArray(body.sourceImageUrls) && body.sourceImageUrls.length > 0 || Array.isArray(body.attachmentIds) && body.attachmentIds.length > 0;
      await Promise.allSettled(
        finalSnapshot.artifacts.map(
          (artifact) => repo.saveGeneration(uid, {
            id: artifact.id,
            prompt: artifact.prompt || body.prompt.trim(),
            title: artifact.title,
            generationType: artifact.type === "video" ? "video" : isEdit ? "edit" : "image",
            model: artifact.model || finalSnapshot.modelUsed || String(body.model ?? "auto"),
            resultUrl: artifact.url ?? null,
            conversationId: typeof body.conversationId === "string" ? body.conversationId : null,
            projectId: null,
            width: artifact.width ?? null,
            height: artifact.height ?? null,
            format: artifact.format ?? null,
            status: artifact.status === "failed" ? "failed" : "completed",
            createdAt: artifact.createdAt || (/* @__PURE__ */ new Date()).toISOString()
          })
        )
      );
    }
    sendSseEvent2(res, "done", finalSnapshot);
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const formatted = formatApiError(
        error,
        "Unexpected error while invoking fal.ai Standard Model API."
      );
      sendSseEvent2(res, "error", {
        error: formatted.code,
        message: formatted.message
      });
    }
    if (!res.writableEnded) {
      res.end();
    }
  } finally {
    clearInterval(heartbeat);
    releaseDuplicateLock(lockHash);
  }
});

// server/routes/uploads.ts
import { Router as Router7 } from "express";
import multer from "multer";
var ALLOWED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);
var MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
var MAX_FILES_PER_REQUEST = 5;
var upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new Error(
          `Unsupported file type: ${file.mimetype}. Supported image formats: JPEG, PNG, WEBP, GIF.`
        )
      );
      return;
    }
    cb(null, true);
  }
});
var uploadsRouter = Router7();
uploadsRouter.post(
  "/",
  requireFirebaseAuth,
  (req, res, next) => {
    upload.array("files", MAX_FILES_PER_REQUEST)(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
          res.status(status).json({
            error: err.code,
            message: err.code === "LIMIT_FILE_SIZE" ? "Image exceeds the 15 MB upload limit." : err.message
          });
          return;
        }
        res.status(400).json({
          error: "INVALID_FILE",
          message: err instanceof Error ? err.message : "Invalid image upload."
        });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    const files = req.files ?? [];
    if (files.length === 0) {
      res.status(400).json({
        error: "NO_FILES",
        message: "At least one supported image file (JPEG, PNG, WEBP, GIF) is required."
      });
      return;
    }
    try {
      const uploaded = await Promise.all(
        files.map(
          (file) => storageService.uploadImage({
            buffer: file.buffer,
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size
          })
        )
      );
      res.status(201).json({ attachments: uploaded });
    } catch (error) {
      const formatted = formatApiError(
        error,
        "Failed to upload reference image to fal storage."
      );
      console.error("[Uploads] Failed to upload reference:", formatted.message);
      res.status(formatted.statusCode === 500 ? 502 : formatted.statusCode).json({
        error: formatted.code,
        message: formatted.message
      });
    }
  }
);

// server/routes/workspace.ts
import { Router as Router8 } from "express";
var workspaceRouter = Router8();
function handleFirestoreError(res, err, code, message) {
  if (err instanceof FirestoreNotConfiguredError) {
    res.status(503).json({ error: err.code, message: err.message });
    return;
  }
  console.error(`[Workspace] ${code}:`, err);
  res.status(500).json({ error: code, message });
}
function isValidDocId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 120 && !value.includes("/");
}
workspaceRouter.use(requireFirebaseAuth);
workspaceRouter.get("/sync", async (req, res) => {
  const uid = req.authUser.uid;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();
  const limit = Number(req.query.conversationsLimit) || 30;
  const cursor = typeof req.query.conversationsCursor === "string" ? req.query.conversationsCursor.trim() : void 0;
  try {
    const [convPage, projects, preferences, genPage] = await Promise.all([
      repo.getUserConversations(uid, { limit, cursor }),
      repo.getUserProjects(uid),
      repo.getPreferences(uid),
      repo.listGenerations(uid, { limit: Number(req.query.generationsLimit) || 24 })
    ]);
    res.json({
      conversations: convPage.items,
      conversationsPage: {
        nextCursor: convPage.nextCursor,
        hasMore: convPage.hasMore
      },
      projects,
      preferences,
      generations: genPage.items,
      generationsPage: {
        nextCursor: genPage.nextCursor,
        hasMore: genPage.hasMore
      },
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "SYNC_READ_FAILED",
      "Could not load your saved workspace from Cloud Firestore."
    );
  }
});
workspaceRouter.put("/sync", async (req, res) => {
  const uid = req.authUser.uid;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();
  const body = req.body;
  try {
    const tasks = [];
    if (Array.isArray(body?.conversations)) {
      const rows = body.conversations.filter((c) => isValidDocId(c?.id)).slice(0, 50).map((c) => ({
        id: String(c.id),
        title: typeof c.title === "string" ? c.title.slice(0, 160) : "Untitled Chat",
        falConversationId: typeof c.falConversationId === "string" ? c.falConversationId : null,
        projectId: typeof c.projectId === "string" ? c.projectId : null,
        updatedAt: typeof c.updatedAt === "string" ? c.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
        data: c
      }));
      tasks.push(repo.replaceUserConversations(uid, rows));
    }
    if (Array.isArray(body?.projects)) {
      const rows = body.projects.filter((p) => isValidDocId(p?.id)).slice(0, 50).map((p) => ({
        id: String(p.id),
        name: typeof p.name === "string" ? p.name.slice(0, 120) : "Untitled Project",
        description: typeof p.description === "string" ? p.description.slice(0, 500) : "",
        projectType: typeof p.projectType === "string" ? p.projectType.slice(0, 50) : "collection",
        status: p.status === "archived" ? "archived" : "active",
        itemIds: Array.isArray(p.itemIds) ? p.itemIds.map(String).slice(0, 200) : [],
        createdAt: typeof p.createdAt === "string" ? p.createdAt : (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
      }));
      tasks.push(repo.replaceUserProjects(uid, rows));
    }
    if (body?.preferences && typeof body.preferences === "object") {
      tasks.push(repo.savePreferences(uid, body.preferences));
    }
    await Promise.all(tasks);
    res.json({
      ok: true,
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "SYNC_WRITE_FAILED",
      "Could not save your workspace changes to Cloud Firestore."
    );
  }
});
workspaceRouter.get("/projects", async (req, res) => {
  try {
    const projects = await getStudioRepository().getUserProjects(req.authUser.uid);
    res.json({ projects });
  } catch (err) {
    handleFirestoreError(res, err, "PROJECTS_READ_FAILED", "Could not load projects.");
  }
});
workspaceRouter.post("/projects", async (req, res) => {
  const body = req.body;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) {
    res.status(400).json({ error: "INVALID_REQUEST", message: "Project name is required." });
    return;
  }
  try {
    const project = await getStudioRepository().createProject(req.authUser.uid, {
      id: isValidDocId(body?.id) ? body.id : void 0,
      name,
      description: typeof body?.description === "string" ? body.description : "",
      projectType: typeof body?.projectType === "string" ? body.projectType : "collection",
      itemIds: Array.isArray(body?.itemIds) ? body.itemIds.map(String) : []
    });
    res.status(201).json({ project });
  } catch (err) {
    handleFirestoreError(res, err, "PROJECT_CREATE_FAILED", "Could not create project.");
  }
});
workspaceRouter.patch("/projects/:projectId", async (req, res) => {
  const { projectId } = req.params;
  if (!isValidDocId(projectId)) {
    res.status(400).json({ error: "INVALID_PROJECT_ID", message: "Invalid project ID." });
    return;
  }
  const body = req.body;
  try {
    const updated = await getStudioRepository().updateProject(req.authUser.uid, projectId, {
      name: typeof body?.name === "string" ? body.name : void 0,
      description: typeof body?.description === "string" ? body.description : void 0,
      status: body?.status === "active" || body?.status === "archived" ? body.status : void 0,
      itemIds: Array.isArray(body?.itemIds) ? body.itemIds.map(String) : void 0
    });
    if (!updated) {
      res.status(404).json({ error: "NOT_FOUND", message: "Project not found." });
      return;
    }
    res.json({ project: updated });
  } catch (err) {
    handleFirestoreError(res, err, "PROJECT_UPDATE_FAILED", "Could not update project.");
  }
});
workspaceRouter.delete("/projects/:projectId", async (req, res) => {
  const { projectId } = req.params;
  if (!isValidDocId(projectId)) {
    res.status(400).json({ error: "INVALID_PROJECT_ID", message: "Invalid project ID." });
    return;
  }
  try {
    const deleted = await getStudioRepository().deleteProject(req.authUser.uid, projectId);
    if (!deleted) {
      res.status(404).json({ error: "NOT_FOUND", message: "Project not found." });
      return;
    }
    res.json({ ok: true, id: projectId });
  } catch (err) {
    handleFirestoreError(res, err, "PROJECT_DELETE_FAILED", "Could not delete project.");
  }
});
workspaceRouter.get("/conversations", async (req, res) => {
  const limit = Number(req.query.limit) || 20;
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor.trim() : void 0;
  try {
    const page = await getStudioRepository().getUserConversations(req.authUser.uid, {
      limit,
      cursor
    });
    res.json({
      conversations: page.items,
      nextCursor: page.nextCursor,
      hasMore: page.hasMore
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "CONVERSATIONS_READ_FAILED",
      "Could not load conversations."
    );
  }
});
workspaceRouter.delete("/conversations", async (req, res) => {
  try {
    const deletedCount = await getStudioRepository().clearUserConversations(
      req.authUser.uid
    );
    res.json({ ok: true, deletedCount });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "CONVERSATIONS_CLEAR_FAILED",
      "Could not clear your chat history."
    );
  }
});
workspaceRouter.delete("/conversations/:conversationId", async (req, res) => {
  const { conversationId } = req.params;
  if (!isValidDocId(conversationId)) {
    res.status(400).json({ error: "INVALID_CONVERSATION_ID", message: "Invalid conversation ID." });
    return;
  }
  try {
    const deleted = await getStudioRepository().deleteConversation(
      req.authUser.uid,
      conversationId
    );
    if (!deleted) {
      res.status(404).json({ error: "NOT_FOUND", message: "Conversation not found." });
      return;
    }
    res.json({ ok: true, id: conversationId });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "CONVERSATION_DELETE_FAILED",
      "Could not delete conversation."
    );
  }
});
workspaceRouter.get("/generations", async (req, res) => {
  const limit = Number(req.query.limit) || 24;
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor.trim() : void 0;
  const projectId = typeof req.query.projectId === "string" && req.query.projectId.trim() ? req.query.projectId.trim() : void 0;
  try {
    const page = await getStudioRepository().listGenerations(req.authUser.uid, {
      limit,
      cursor,
      projectId
    });
    res.json({
      generations: page.items,
      nextCursor: page.nextCursor,
      hasMore: page.hasMore
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "GENERATIONS_READ_FAILED",
      "Could not load generation history."
    );
  }
});
workspaceRouter.get("/preferences", async (req, res) => {
  try {
    const preferences = await getStudioRepository().getPreferences(req.authUser.uid);
    res.json({ preferences });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "PREFERENCES_READ_FAILED",
      "Could not load preferences."
    );
  }
});
workspaceRouter.put("/preferences", async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== "object") {
    res.status(400).json({ error: "INVALID_REQUEST", message: "Preferences body required." });
    return;
  }
  try {
    const preferences = await getStudioRepository().savePreferences(
      req.authUser.uid,
      body
    );
    res.json({ preferences });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      "PREFERENCES_WRITE_FAILED",
      "Could not save preferences."
    );
  }
});

// server/app.ts
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var distDir = path.resolve(__dirname, "../dist");
function createStudioApp() {
  const config = getServerConfig();
  const app = express();
  const apiRateLimiter = createRateLimiter();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
  app.use(
    cors({
      origin: config.corsOrigins.length === 1 ? config.corsOrigins[0] : config.corsOrigins,
      credentials: true
    })
  );
  app.use(express.json({ limit: "4mb" }));
  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/workspace", workspaceRouter);
  app.use("/api/media", mediaRouter);
  app.use("/api/models", apiRateLimiter, modelsRouter);
  app.use("/api/agent", apiRateLimiter, agentRouter);
  app.use("/api/assistant", apiRateLimiter, assistantRouter);
  app.use("/api/uploads", apiRateLimiter, uploadsRouter);
  if (process.env.NODE_ENV === "production" && !process.env.VERCEL && fs2.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  app.use("/api", (_req, res) => {
    res.status(404).json({
      error: "NOT_FOUND",
      message: "API endpoint not found."
    });
  });
  app.use((err, _req, res, _next) => {
    if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
      if (res.headersSent) return;
      res.status(400).json({
        error: "INVALID_JSON",
        message: "Request body must be valid JSON."
      });
      return;
    }
    console.error("[StudioPilot Backend] Unhandled error:", err);
    if (res.headersSent) return;
    res.status(500).json({
      error: "INTERNAL_SERVER_ERROR",
      message: "An unexpected server error occurred."
    });
  });
  return app;
}
export {
  createStudioApp
};
