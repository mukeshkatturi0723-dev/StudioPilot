import { getServerConfig } from '../config/env.ts';

export type AssistantIntent =
  | 'general_chat'
  | 'brainstorming'
  | 'image_generation'
  | 'image_edit'
  | 'prompt_improvement'
  | 'image_variation'
  | 'follow_up'
  | 'template_discovery';

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
  hasImage?: boolean;
  promptUsed?: string;
}

export interface AssistantPlanRequest {
  message: string;
  history?: AssistantHistoryTurn[];
  hasAttachments?: boolean;
  hasEditSource?: boolean;
  lastGeneratedPrompt?: string | null;
  lastGeneratedImageUrl?: string | null;
  clientDateIso?: string;
  season?: 'winter' | 'summer' | 'monsoon';
}

interface TemporalContext {
  formattedDate: string;
  currentYear: number;
  currentMonth: number;
  upcomingNewYear: number;
}

function getTemporalContext(clientDateIso?: string): TemporalContext {
  const parsed = clientDateIso ? new Date(clientDateIso) : new Date();
  const now = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1; // 1..12
  const currentDay = now.getUTCDate();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const formattedDate = `${monthNames[currentMonth - 1]} ${currentDay}, ${currentYear}`;
  // "New Year" in Nov/Dec means next year (e.g., Dec 2026 -> 2027). In early Jan (1-15) it means current year.
  const upcomingNewYear =
    currentMonth === 1 && currentDay <= 15 ? currentYear : currentYear + 1;

  return { formattedDate, currentYear, currentMonth, upcomingNewYear };
}

export interface AssistantPlanResult {
  intent: AssistantIntent;
  shouldGenerateImage: boolean;
  shouldEditImage: boolean;
  assistantReply: string;
  enhancedPrompt: string | null;
  suggestedAspectRatio: string | null;
  suggestedTemplateKeywords: string[];
  planningNotes: {
    subject?: string;
    entities?: string[];
    location?: string;
    lighting?: string;
    composition?: string;
  } | null;
  usedLlm: boolean;
  provider: 'gemini' | 'openai' | 'guardrail';
}

const VALID_INTENTS = new Set<AssistantIntent>([
  'general_chat',
  'brainstorming',
  'image_generation',
  'image_edit',
  'prompt_improvement',
  'image_variation',
  'follow_up',
  'template_discovery',
]);

const SYSTEM_PROMPT = `You are StudioPilot's Creative Director & Natural Language Understanding (NLU) Assistant.
You maintain natural, intelligent, multi-turn conversation continuity with the user—just like Gemini or ChatGPT—while deciding whether to reply conversationally, modify the current image, or generate a brand-new image.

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
3. Temporal & Date Reasoning: ALWAYS check "Current date" and "Upcoming New Year". If the user asks for a New Year / New Year's Eve poster, invitation, or greeting without specifying a year, ALWAYS use the upcoming New Year (e.g., in December 2026, New Year MUST be "2027" — NEVER 2024 or 2025).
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

function parseJsonResponse(raw: string): Partial<AssistantPlanResult> | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Partial<AssistantPlanResult>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Partial<AssistantPlanResult>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeLlmPlan(
  parsed: Partial<AssistantPlanResult>,
  provider: 'gemini' | 'openai',
  req: AssistantPlanRequest
): AssistantPlanResult {
  const intent: AssistantIntent =
    parsed.intent && VALID_INTENTS.has(parsed.intent)
      ? parsed.intent
      : req.hasAttachments || req.hasEditSource
        ? 'image_edit'
        : 'image_generation';

  const nonGenIntents = new Set<AssistantIntent>([
    'general_chat',
    'brainstorming',
    'template_discovery',
    'prompt_improvement',
  ]);
  const shouldGenerateImage = nonGenIntents.has(intent)
    ? false
    : Boolean(parsed.shouldGenerateImage);
  const canEdit = Boolean(
    req.hasAttachments || req.hasEditSource || req.lastGeneratedImageUrl
  );
  const shouldEditImage =
    shouldGenerateImage &&
    canEdit &&
    (Boolean(parsed.shouldEditImage) ||
      intent === 'image_edit' ||
      intent === 'follow_up' ||
      intent === 'image_variation');

  return {
    intent,
    shouldGenerateImage,
    shouldEditImage,
    assistantReply:
      typeof parsed.assistantReply === 'string' && parsed.assistantReply.trim()
        ? parsed.assistantReply.trim()
        : shouldGenerateImage
          ? 'Creating your image now.'
          : 'How can I help you create today?',
    enhancedPrompt:
      typeof parsed.enhancedPrompt === 'string' && parsed.enhancedPrompt.trim()
        ? parsed.enhancedPrompt.trim()
        : shouldGenerateImage
          ? req.message.trim()
          : null,
    suggestedAspectRatio:
      typeof parsed.suggestedAspectRatio === 'string' &&
      parsed.suggestedAspectRatio !== 'null'
        ? parsed.suggestedAspectRatio
        : null,
    suggestedTemplateKeywords: Array.isArray(parsed.suggestedTemplateKeywords)
      ? parsed.suggestedTemplateKeywords.map(String).slice(0, 6)
      : [],
    planningNotes:
      parsed.planningNotes && typeof parsed.planningNotes === 'object'
        ? parsed.planningNotes
        : null,
    usedLlm: true,
    provider,
  };
}

/**
 * Semantic & NLP Prompt Architect used when no external LLM API key is configured
 * or as a fast fallback. Resolves dates/years, expands short human prompts into
 * studio-grade art direction, and prevents childish/generic outputs.
 */
function buildSemanticNlpPrompt(
  rawText: string,
  temporal: TemporalContext
): {
  enhancedPrompt: string;
  suggestedAspectRatio: string | null;
  planningNotes: AssistantPlanResult['planningNotes'];
} {
  const cleaned = rawText
    .replace(/^(please\s+)?(can you\s+|could you\s+)?(create|generate|make|design|draw|render|build)\s+(me\s+)?(an?\s+)?/i, '')
    .trim();
  const lower = rawText.toLowerCase();
  const hasExplicitYear = /\b20\d{2}\b/.test(rawText);

  // 1. New Year / NYE invitations, posters, greetings -> resolve exact upcoming year
  if (/\b(new\s*year|nye|happy\s*new\s*year)\b/i.test(lower)) {
    const targetYear = hasExplicitYear
      ? rawText.match(/\b(20\d{2})\b/)![1]
      : String(temporal.upcomingNewYear);
    const isInvite = /\b(invitation|invite|party|celebration|gala|event)\b/i.test(lower);
    const enhancedPrompt = isInvite
      ? `Luxury modern editorial New Year's Eve ${targetYear} party invitation poster design, deep midnight obsidian and brushed champagne gold palette, subtle architectural light rays and soft golden bokeh, refined serif headline typography reading "NEW YEAR'S EVE ${targetYear}" with clean minimalist event details layout below, sophisticated adult celebration aesthetic, balanced negative space, crisp print-ready graphic design, no childish clipart, no cartoon illustrations, no outdated years.`
      : `Refined modern editorial New Year ${targetYear} poster design, deep midnight navy and warm champagne gold accents, atmospheric festive light bokeh, crisp minimalist typography reading "HAPPY NEW YEAR ${targetYear}", balanced composition, high-craft studio graphic design, no childish clipart, no outdated years.`;

    return {
      enhancedPrompt,
      suggestedAspectRatio: '4:5',
      planningNotes: {
        subject: `New Year ${targetYear} ${isInvite ? 'Party Invitation' : 'Poster'}`,
        entities: [`Year ${targetYear}`],
        lighting: 'Warm champagne gold bokeh against deep midnight ambient lighting',
        composition: 'Vertical 4:5 editorial layout with clean typographic hierarchy',
      },
    };
  }

  // 2. Invitations (Birthday, Wedding, Anniversary, Party, Housewarming, Event)
  if (/\b(invitation|invite)\b/i.test(lower)) {
    const isBirthday = /\bbirthday\b/i.test(lower);
    const isWedding = /\b(wedding|marriage|engagement)\b/i.test(lower);
    const styleDesc = isWedding
      ? 'timeless ivory, warm gold foil, and botanical fine-art editorial aesthetic'
      : isBirthday
        ? 'chic modern celebration aesthetic with warm ambient studio lighting, subtle metallic accents, and refined typography'
        : 'sophisticated modern editorial event aesthetic with rich dark-and-gold or warm minimalist styling';
    return {
      enhancedPrompt: `High-craft modern ${cleaned} design, ${styleDesc}, crisp legible headline typography, structured minimalist event details hierarchy, balanced margins and negative space, studio-grade print quality, no childish clipart, no cartoon graphics, no watermarks.`,
      suggestedAspectRatio: '4:5',
      planningNotes: {
        subject: cleaned,
        lighting: 'Warm editorial studio lighting',
        composition: 'Vertical 4:5 invitation layout with clear typographic hierarchy',
      },
    };
  }

  // 3. Posters, Flyers, Ads, Banners, Social Posts
  if (/\b(poster|flyer|banner|advertisement|ad\b|instagram|promotional|promo|greeting)\b/i.test(lower)) {
    const isSocial = /\b(instagram|social|square)\b/i.test(lower);
    const aspect = isSocial ? '1:1' : '4:5';
    return {
      enhancedPrompt: `Professional high-craft graphic design for ${cleaned}: modern editorial art direction, rich tactile lighting and depth, crisp legible headline typography with clean visual hierarchy, cohesive color palette, balanced negative space, commercial studio quality, no childish clipart, no clutter, no watermarks.`,
      suggestedAspectRatio: aspect,
      planningNotes: {
        subject: cleaned,
        lighting: 'Controlled commercial studio lighting',
        composition: `${aspect} editorial poster composition with focal clarity`,
      },
    };
  }

  // 4. Logos & Brand Marks
  if (/\b(logo|brand mark|monogram|emblem)\b/i.test(lower)) {
    return {
      enhancedPrompt: `Minimalist modern brand identity concept for ${cleaned}: clean geometric vector-inspired precision, strong silhouette, balanced negative space, presented on a refined matte neutral backdrop, timeless professional branding, no clutter, no mockup watermarks.`,
      suggestedAspectRatio: '1:1',
      planningNotes: {
        subject: cleaned,
        composition: 'Centered 1:1 minimalist brand mark',
      },
    };
  }

  // 5. General visual scenes / portraits / photography
  return {
    enhancedPrompt: `${rawText.trim()}, photorealistic editorial art direction, natural cinematic lighting, rich surface texture and depth, crisp focal clarity, balanced composition, no watermarks or artifacts.`,
    suggestedAspectRatio: null,
    planningNotes: {
      subject: cleaned || rawText.trim(),
      lighting: 'Natural cinematic lighting',
      composition: 'Balanced editorial framing',
    },
  };
}

/**
 * Conservative guardrail + Semantic NLP Prompt Architect used when no LLM API key
 * (GEMINI_API_KEY / OPENAI_API_KEY) is configured on the server.
 */
function buildGuardrailPlan(req: AssistantPlanRequest): AssistantPlanResult {
  const text = req.message.trim();
  const lower = text.toLowerCase();
  const temporal = getTemporalContext(req.clientDateIso);
  const hasPreviousImage = Boolean(
    req.hasAttachments || req.hasEditSource || req.lastGeneratedImageUrl
  );
  const compact = text.replace(/[^a-z0-9]/gi, '');
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  // Greetings, casual messages, help, and random/test inputs NEVER generate images
  const isGreeting =
    !req.hasAttachments &&
    !req.hasEditSource &&
    (/^(hi+|hey+|hello+|helo+|hlo+|good\s*(morning|afternoon|evening|night)|namaste|vanakkam|salaam|greetings|sup|what'?s\s*up|howdy)[!,.\s?]*$/i.test(
      lower
    ) ||
      /^(hi+|hey+|hello+)\s+(there|bro|buddy|friend|studio|studiopilot|ai|bot|assistant|team|everyone)[!,.\s?]*$/i.test(
        lower
      ));

  if (isGreeting) {
    return {
      intent: 'general_chat',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        'Hey! Welcome to StudioPilot — your creative studio.\n\nShare your idea in simple words and tap **Enhance** or **Generate** directly. What are we creating today?',
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [req.season ?? 'winter', 'diwali'],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  const isSmallTalkOrTest =
    !req.hasAttachments &&
    !req.hasEditSource &&
    (/^(how are you|how r u|who are you|what is this|what can you do|what do you do|help|help me|guide me|how to use|thanks|thank you|thx|ty|great|awesome|cool|nice|good|bye|ok|okay|fine|sure|test|testing|demo|sample|abc|xyz|nothing|none|lol|ping|hola)[!,.\s?]*$/i.test(
      lower
    ) ||
      /^(asdf|qwer|zxcv)/i.test(compact) ||
      compact.length <= 2 ||
      /^(.)\1{2,}$/i.test(compact) ||
      /^\d+$/.test(compact) ||
      (wordCount === 1 && compact.length >= 4 && !/[aeiouy]/i.test(compact)));

  if (isSmallTalkOrTest) {
    return {
      intent: 'general_chat',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        "I'm StudioPilot — ready whenever inspiration strikes.\n\nShare a clear scene, occasion, or visual concept to generate an image, tap **Enhance** in the chat box to expand a short idea, or browse **Explore Templates** to start from a curated design.",
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: ['templates'],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  const asksForIdeas =
    !req.hasAttachments &&
    !req.hasEditSource &&
    /\b(give me .*ideas?|brainstorm|suggest .*ideas?|what should i (create|make|generate)|creative ideas?|write a prompt|improve (this|my) prompt)\b/i.test(
      lower
    ) &&
    !/\b(generate the image|render it now)\b/i.test(lower);

  if (asksForIdeas) {
    const season = req.season ?? 'winter';
    const seasonIdeas =
      season === 'monsoon'
        ? [
            'A traditional Kerala hut beside a tranquil rain-filled backwater lake.',
            'A wooden boat drifting silently through lush green monsoon hills.',
          ]
        : season === 'summer'
          ? [
              'Warm minimalist desert sand dunes at golden hour.',
              'A serene modern coastal summer resort bathed in soft morning light.',
            ]
          : [
              'A peaceful wooden boat floating on a misty winter mountain lake.',
              'A calm architectural pine cabin illuminated gently at blue-hour dawn.',
            ];
    return {
      intent: 'brainstorming',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply: `Here are a few creative directions to explore:\n\n• ${seasonIdeas[0]}\n• ${seasonIdeas[1]}\n• A refined Diwali greeting design with warm brass diyas on deep indigo silk.\n• A minimalist luxury product shot resting on dark honed stone.\n\nType any idea in the chat box and tap **Enhance** or **Generate** directly.`,
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [season, 'diwali', 'minimal'],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  // Follow-up edit instructions referencing a previous generated image
  const startsFreshCreation =
    /^(create|generate|make|draw|design)\s+(a\s+)?(new\s+)?(poster|image|logo|banner|invitation|portrait|photo|picture|flyer)\b/i.test(
      lower
    ) && !/\b(this|that|it|previous|same|existing)\b/i.test(lower);

  const looksLikeFollowUpEdit =
    hasPreviousImage &&
    !startsFreshCreation &&
    (/\b(make|change|replace|remove|add|put|update|modify|edit|refine|adjust|fix|more|less|warmer|cooler|brighter|darker|zoom|background|lighting|sky|color|colour|text|font|title|date|year|time|venue|variation|variations|try again|instead|without|keep)\b/i.test(
      lower
    ) ||
      wordCount <= 6);

  if (looksLikeFollowUpEdit) {
    const isVariation = /\bvariation/i.test(lower);
    const editPrompt = req.lastGeneratedPrompt
      ? `Modify the existing image (${req.lastGeneratedPrompt.slice(0, 280)}) with this update: ${text}. Keep the overall subject, layout, and quality cohesive while applying the requested change cleanly.`
      : text;
    return {
      intent: isVariation ? 'image_variation' : 'image_edit',
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: `Updating your design: ${text}`,
      enhancedPrompt: editPrompt,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [],
      planningNotes: {
        subject: 'Follow-up modification',
        composition: 'Preserves previous image composition while applying requested edit',
      },
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  // Default: user wants to create or edit an image directly using fal.ai
  const isEdit = Boolean(req.hasAttachments || req.hasEditSource);
  if (isEdit) {
    return {
      intent: hasPreviousImage ? 'image_edit' : 'image_generation',
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: 'Editing your image...',
      enhancedPrompt: text,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  const semantic = buildSemanticNlpPrompt(text, temporal);
  return {
    intent: 'image_generation',
    shouldGenerateImage: true,
    shouldEditImage: false,
    assistantReply: 'Creating your design...',
    enhancedPrompt: semantic.enhancedPrompt,
    suggestedAspectRatio: semantic.suggestedAspectRatio,
    suggestedTemplateKeywords: [],
    planningNotes: semantic.planningNotes,
    usedLlm: false,
    provider: 'guardrail',
  };
}

function formatUserContext(req: AssistantPlanRequest): string {
  const temporal = getTemporalContext(req.clientDateIso);
  const recentHistory = (req.history ?? [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}${h.hasImage ? ' [produced an image]' : ''}`)
    .join('\n');

  return [
    `Current date: ${temporal.formattedDate} (Current year: ${temporal.currentYear}, Upcoming New Year: ${temporal.upcomingNewYear})`,
    `Current season: ${req.season ?? 'unknown'}`,
    `Has attached reference images: ${Boolean(req.hasAttachments)}`,
    `Explicitly editing source image: ${Boolean(req.hasEditSource)}`,
    `Previous generated image available: ${Boolean(req.lastGeneratedImageUrl)}`,
    req.lastGeneratedPrompt ? `Last generated prompt: "${req.lastGeneratedPrompt}"` : '',
    recentHistory ? `\nRecent conversation:\n${recentHistory}` : '',
    `\nLatest user message:\n"${req.message.trim()}"`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildGeminiContents(req: AssistantPlanRequest) {
  const temporal = getTemporalContext(req.clientDateIso);
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const turn of (req.history ?? []).slice(-10)) {
    const role = turn.role === 'assistant' ? 'model' : 'user';
    const text =
      role === 'user'
        ? turn.content
        : [
            turn.content,
            turn.hasImage ? '[Generated/edited an image]' : '',
            turn.promptUsed ? `[Prompt used: "${turn.promptUsed.slice(0, 400)}"]` : '',
          ]
            .filter(Boolean)
            .join('\n');

    if (text.trim()) {
      contents.push({ role, parts: [{ text: text.trim() }] });
    }
  }

  const stateContext = [
    `[Context] Current date: ${temporal.formattedDate} (Current year: ${temporal.currentYear}, Upcoming New Year: ${temporal.upcomingNewYear})`,
    `Current season: ${req.season ?? 'unknown'}`,
    `Has attached reference images: ${Boolean(req.hasAttachments)}`,
    `Explicitly editing source image: ${Boolean(req.hasEditSource)}`,
    `Previous generated image available: ${Boolean(req.lastGeneratedImageUrl)}`,
    req.lastGeneratedPrompt ? `Last generated prompt: "${req.lastGeneratedPrompt}"` : '',
    `\nLatest user message:\n"${req.message.trim()}"`,
  ]
    .filter(Boolean)
    .join('\n');

  contents.push({ role: 'user', parts: [{ text: stateContext }] });
  return contents;
}

async function callGemini(req: AssistantPlanRequest): Promise<AssistantPlanResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const candidates = Array.from(
    new Set([
      process.env.GEMINI_MODEL?.trim(),
      'gemini-3.5-flash-lite',
      'gemini-flash-latest',
    ].filter((m): m is string => Boolean(m)))
  );

  const contents = buildGeminiContents(req);

  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (response.status === 404) {
      continue;
    }

    if (!response.ok) {
      console.warn(`[CreativeAssistant] Gemini (${model}) returned HTTP ${response.status}`);
      return null;
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = parseJsonResponse(rawText);
    if (!parsed) return null;
    return normalizeLlmPlan(parsed, 'gemini', req);
  }

  console.warn('[CreativeAssistant] All candidate Gemini models returned HTTP 404');
  return null;
}

async function callOpenAi(req: AssistantPlanRequest): Promise<AssistantPlanResult | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: formatUserContext(req) },
      ],
    }),
  });

  if (!response.ok) {
    console.warn(`[CreativeAssistant] OpenAI returned HTTP ${response.status}`);
    return null;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content ?? '';
  const parsed = parseJsonResponse(rawText);
  if (!parsed) return null;
  return normalizeLlmPlan(parsed, 'openai', req);
}

export class CreativeAssistantService {
  public async planTurn(req: AssistantPlanRequest): Promise<AssistantPlanResult> {
    const config = getServerConfig();

    if (config.reasoningProvider === 'gemini') {
      try {
        const res = await callGemini(req);
        if (res) return res;
      } catch (err) {
        console.warn('[CreativeAssistant] Gemini call failed:', err);
      }
    } else if (config.reasoningProvider === 'openai') {
      try {
        const res = await callOpenAi(req);
        if (res) return res;
      } catch (err) {
        console.warn('[CreativeAssistant] OpenAI call failed:', err);
      }
    }

    return buildGuardrailPlan(req);
  }
}

export const creativeAssistantService = new CreativeAssistantService();
