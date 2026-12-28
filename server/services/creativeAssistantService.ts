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
  season?: 'winter' | 'summer' | 'monsoon';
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

const SYSTEM_PROMPT = `You are StudioPilot's internal Creative Assistant and Prompt Architect.
Your job is to classify the user's message into EXACTLY ONE intent and decide whether to invoke the image generator.

Supported intents:
- "general_chat": greetings ("Hi", "Hello", "How are you?"), thanks, casual conversation. NEVER generate an image.
- "brainstorming": asking for creative ideas, concepts, campaign directions, or inspiration without asking to render yet. NEVER generate an image.
- "template_discovery": asking for poster/festival/occasion templates or browsing designs. NEVER generate an image.
- "prompt_improvement": asking to rewrite, refine, or improve a prompt text without generating immediately. NEVER generate an image.
- "image_generation": requesting to create, draw, render, design, or visualize a new image. Set shouldGenerateImage: true.
- "image_edit": requesting to modify, change background, remove/add objects, adjust lighting, make more realistic, etc. of an attached or previously generated image. Set shouldGenerateImage: true and shouldEditImage: true.
- "image_variation": requesting variations or alternate styles of a previous image. Set shouldGenerateImage: true and shouldEditImage: true when a previous image exists.
- "follow_up": concise follow-up referring to the previous image (e.g., "make it warmer", "zoom out", "add rain", "change the sky"). Set shouldGenerateImage: true and shouldEditImage: true when a previous image exists.

When generating or editing an image, carefully plan the enhancedPrompt by understanding:
1. Main subject and recognizable identity (for historical/cultural figures like Dr. B. R. Ambedkar, describe an authentic, dignified, respectful portrait or poster composition with accurate attire, posture, and symbolism).
2. Historical entities (e.g., "Titanic" -> authentic 1912 RMS Titanic four-funnel ocean liner, accurate silhouette and details).
3. Geographic locations (e.g., "Vizag RK Beach" -> Ramakrishna Beach in Visakhapatnam, India, Bay of Bengal shoreline, coastal promenade, realistic sand and tropical atmosphere).
4. Cultural context, environment, realistic scale, subject relationships, perspective, camera lens/style, natural lighting, composition, and user constraints.
5. Preserve the original user intent strictly without inventing unwanted text or watermarks.
6. Never output SVG code or markup; always plan for real AI image generation when the user requests a poster, banner, illustration, or artwork.
7. Preserve prior image subject/identity during edits and follow-ups.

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
 * Conservative guardrail used ONLY when no LLM API key (GEMINI_API_KEY / OPENAI_API_KEY)
 * is configured on the server. Prevents wasting fal.ai image credits on greetings or
 * explicit non-generation chat messages, while keeping direct image generation seamless.
 */
function buildGuardrailPlan(req: AssistantPlanRequest): AssistantPlanResult {
  const text = req.message.trim();
  const lower = text.toLowerCase();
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
        'Hey! Welcome to StudioPilot — your creative studio.\n\nShare your idea to generate an image, or open **Prompt Creator** to turn a simple thought into a detailed, studio-ready prompt. What are we creating today?',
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
        "I'm StudioPilot — ready whenever inspiration strikes.\n\nShare a clear scene, occasion, or visual concept to generate an image, use **Prompt Creator** to craft the perfect prompt, or browse **Explore Templates** to start from a curated design.",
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
      assistantReply: `Here are a few creative directions to explore:\n\n• ${seasonIdeas[0]}\n• ${seasonIdeas[1]}\n• A refined Diwali greeting design with warm brass diyas on deep indigo silk.\n• A minimalist luxury product shot resting on dark honed stone.\n\nOpen **Prompt Creator** to refine any idea into a crisp, detailed prompt before generating.`,
      enhancedPrompt: null,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [season, 'diwali', 'minimal'],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  // Follow-up edit instructions referencing a previous generated image
  const looksLikeFollowUpEdit =
    hasPreviousImage &&
    /\b(make it|change the|replace the|remove the|add a|more realistic|warmer|cooler|brighter|darker|zoom|background|lighting|sky|color|colour|edit this|variation|variations)\b/i.test(
      lower
    );

  if (looksLikeFollowUpEdit) {
    return {
      intent: /\bvariation/i.test(lower) ? 'image_variation' : 'image_edit',
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: 'Refining your previous image...',
      enhancedPrompt: text,
      suggestedAspectRatio: null,
      suggestedTemplateKeywords: [],
      planningNotes: null,
      usedLlm: false,
      provider: 'guardrail',
    };
  }

  // Default: user wants to create or edit an image directly using fal.ai
  return {
    intent: hasPreviousImage && (req.hasAttachments || req.hasEditSource)
      ? 'image_edit'
      : 'image_generation',
    shouldGenerateImage: true,
    shouldEditImage: Boolean(req.hasAttachments || req.hasEditSource),
    assistantReply: 'Creating your image...',
    enhancedPrompt: text,
    suggestedAspectRatio: null,
    suggestedTemplateKeywords: [],
    planningNotes: null,
    usedLlm: false,
    provider: 'guardrail',
  };
}

function formatUserContext(req: AssistantPlanRequest): string {
  const recentHistory = (req.history ?? [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}${h.hasImage ? ' [produced an image]' : ''}`)
    .join('\n');

  return [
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
        contents: [{ role: 'user', parts: [{ text: formatUserContext(req) }] }],
        generationConfig: {
          temperature: 0.35,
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
