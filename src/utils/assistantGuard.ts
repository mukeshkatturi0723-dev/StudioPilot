import type { AssistantIntent, SeasonId } from '../types/studio';

export interface LocalGuardResult {
  intent: AssistantIntent;
  shouldGenerateImage: boolean;
  shouldEditImage: boolean;
  assistantReply: string;
  suggestedTemplateKeywords: string[];
  showQuickActions: boolean;
}

const VISUAL_CREATION_VERBS =
  /\b(create|generate|make|draw|paint|design|render|illustrate|visualize|craft|build|produce|compose|show me|give me an? image|picture of|photo of|image of|poster of|banner for|logo for|card for|invite for|invitation for|wallpaper|thumbnail|portrait of|scene of|shot of|edit|change|replace|remove|add|turn|convert|transform|make it|brighter|darker|warmer|cooler|realistic|cinematic|background|variation|variations|regenerate|style)\b/i;

const VISUAL_SUBJECT_NOUNS =
  /\b(image|photo|photograph|poster|banner|flyer|card|invite|invitation|logo|illustration|painting|sketch|artwork|art|portrait|landscape|sunset|sunrise|mountain|lake|boat|beach|church|temple|house|hut|cabin|city|street|car|bike|product|bottle|coffee|cake|food|restaurant|cafe|diwali|sankranti|ugadi|holi|dussehra|ganesh|navratri|onam|vishu|eid|christmas|wedding|birthday|anniversary|graduation|festival|greeting|flower|sky|forest|ocean|desert|rain|monsoon|winter|summer|kerala|vizag|araku|hyderabad|india|anime|3d|minimal|luxury|editorial|vintage|futuristic|fantasy|architecture|fashion|watch|perfume|skincare)\b/i;

function isLikelyGibberish(text: string): boolean {
  const compact = text.replace(/[^a-z0-9]/gi, '');
  if (compact.length === 0) return true;
  if (/^(.)\1{2,}$/i.test(compact)) return true; // "aaa", "111", "hhh"
  if (/^\d+$/.test(compact)) return true; // "12345"
  if (compact.length <= 2) return true; // "hi", "ok", "yo", "ab"
  // Long string of consonants with no vowels like "asdfghjkl", "qwerty" (single token)
  const words = text.trim().split(/\s+/);
  if (words.length === 1 && compact.length >= 4 && !/[aeiouy]/i.test(compact)) {
    return true;
  }
  if (/^(asdf|qwer|zxcv|test|testing|demo|sample|abc|xyz|blah|hmm+|umm+|err+|lol|lmao|bruh|nah|nope|yep|yeah|yes|no|idk|nothing|none|anything|something|whatever|check|ping|hola|ciao)+[.!?]*$/i.test(compact)) {
    return true;
  }
  return false;
}

function getSeasonalInspirationLine(season: SeasonId): string {
  if (season === 'monsoon') {
    return 'a rain-kissed Kerala backwater house, or a serene monsoon dusk poster';
  }
  if (season === 'summer') {
    return 'golden-hour desert dunes, or a sunlit café campaign poster';
  }
  return 'a calm misty mountain lake, or a refined winter festival greeting';
}

/**
 * Deterministic client-side safety & creative-conversation guard.
 * Ensures greetings, small talk, questions, brainstorming requests, and random/test
 * messages ALWAYS receive a polished, helpful creative reply — and NEVER burn
 * image-generation credits by creating random images (even if the planner API is offline).
 */
export function evaluateLocalAssistantGuard(params: {
  message: string;
  hasAttachments: boolean;
  hasEditSource: boolean;
  hasPreviousImage: boolean;
  season: SeasonId;
}): LocalGuardResult | null {
  const text = params.message.trim();
  const lower = text.toLowerCase();
  const hasRef = params.hasAttachments || params.hasEditSource;
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  // Always allow direct requests with an attached or explicitly chosen edit image
  if (hasRef) {
    return null;
  }

  // 1. Greetings & warm welcomes
  const isGreeting =
    /^(hi+|hey+|hello+|helo+|hlo+|good\s*(morning|afternoon|evening|night)|namaste|vanakkam|salaam|greetings|sup|what'?s\s*up|howdy)[!,.\s?]*$/i.test(
      lower
    ) ||
    /^(hi+|hey+|hello+)\s+(there|bro|buddy|friend|studio|studiopilot|ai|bot|assistant|team|everyone)[!,.\s?]*$/i.test(
      lower
    );

  if (isGreeting) {
    return {
      intent: 'general_chat',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        `Hey! Welcome to StudioPilot — your creative studio.\n\n` +
        `Tell me what you'd like to create — try ${getSeasonalInspirationLine(params.season)} — or share a rough idea and I'll help bring it to life.\n\n` +
        `Tip: Open **Prompt Creator** to turn a simple thought into a polished, studio-ready prompt before generating.`,
      suggestedTemplateKeywords: [params.season, 'diwali'],
      showQuickActions: true,
    };
  }

  // 2. Casual conversation, capability questions, help, thanks, goodbyes
  const isSmallTalkOrMeta =
    /^(how are you|how r u|who are you|what is this|what can you do|what do you do|help|help me|guide me|how to use|how does this work|thanks|thank you|thx|ty|great|awesome|cool|nice|good|bye|goodbye|see you|ok|okay|fine|alright|sure|got it)[!,.\s?]*$/i.test(
      lower
    ) ||
    /\b(who made you|what model|are you human|what are you|how can i use|can you help)\b/i.test(
      lower
    );

  if (isSmallTalkOrMeta) {
    return {
      intent: 'general_chat',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        `I'm StudioPilot — built to help you turn ideas into crisp, studio-grade visuals.\n\n` +
        `Here's how to get the best results:\n` +
        `• Describe a scene, subject, lighting, or poster text right here\n` +
        `• Use **Prompt Creator** to expand a short thought into a refined prompt\n` +
        `• Browse **Explore** for ready-to-customize festival, celebration, and brand templates\n\n` +
        `Share your idea whenever you're ready!`,
      suggestedTemplateKeywords: ['templates'],
      showQuickActions: true,
    };
  }

  // 3. Brainstorming / asking for ideas or prompts
  const isBrainstorm =
    /\b(give me .*ideas?|creative ideas?|brainstorm|suggest .*ideas?|what should i (create|make|generate|design)|inspire me|show me ideas?|help me write a prompt|write a prompt for|create a prompt for|improve (this|my) prompt)\b/i.test(
      lower
    ) && !/\b(generate the image|render it now)\b/i.test(lower);

  if (isBrainstorm) {
    return {
      intent: /\bprompt\b/i.test(lower) ? 'prompt_improvement' : 'brainstorming',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        `Here are a few creative directions you can try right now:\n\n` +
        `• "Cinematic golden-hour view of Vizag RK Beach with calm waves and warm evening lights"\n` +
        `• "Minimalist luxury Diwali greeting with a single antique brass diya on deep indigo silk"\n` +
        `• "Editorial product photograph of a frosted glass perfume bottle on dark basalt stone"\n\n` +
        `Want to shape your own prompt step by step? Open **Prompt Creator** below, paste a quick idea, and send the polished prompt straight to chat.`,
      suggestedTemplateKeywords: [params.season, 'festival', 'product'],
      showQuickActions: true,
    };
  }

  // 4. Template browsing requests
  const isTemplateQuery =
    /\b(show|open|find|browse|list|where are)\b.*\b(template|templates|designs?|posters?)\b/i.test(
      lower
    ) && !/\b(of|for a|depicting|with)\b/i.test(lower);

  if (isTemplateQuery) {
    return {
      intent: 'template_discovery',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        `We have curated templates across Indian Festivals, Celebrations & Parties, Seasonal landscapes, Professional ads, and Creative styles — with multiple distinct designs for every major occasion.\n\n` +
        `Tap **Explore Templates** below to browse, favorite, or customize any design.`,
      suggestedTemplateKeywords: ['templates'],
      showQuickActions: true,
    };
  }

  // 5. Short random / gibberish / non-descriptive inputs (prevents wasting credits!)
  if (
    isLikelyGibberish(text) ||
    (wordCount <= 2 &&
      !params.hasPreviousImage &&
      !VISUAL_SUBJECT_NOUNS.test(lower) &&
      !VISUAL_CREATION_VERBS.test(lower))
  ) {
    return {
      intent: 'general_chat',
      shouldGenerateImage: false,
      shouldEditImage: false,
      assistantReply:
        `I'd love to help create something memorable, though I'll need a little more detail before generating an image.\n\n` +
        `Try sharing your subject, mood, or occasion — for example: *"A peaceful wooden boat on a misty mountain lake at sunrise"* or *"Modern Diwali poster for a boutique store."* You can also use **Prompt Creator** to craft a clear prompt in seconds.`,
      suggestedTemplateKeywords: [params.season],
      showQuickActions: true,
    };
  }

  // 6. Follow-up edits when a previous image exists in this chat
  if (
    params.hasPreviousImage &&
    /\b(make it|change the|replace the|remove the|add a|more realistic|warmer|cooler|brighter|darker|zoom|background|lighting|sky|color|colour|edit this|variation|variations|try again)\b/i.test(
      lower
    )
  ) {
    return {
      intent: /\bvariation/i.test(lower) ? 'image_variation' : 'image_edit',
      shouldGenerateImage: true,
      shouldEditImage: true,
      assistantReply: 'Refining your previous image...',
      suggestedTemplateKeywords: [],
      showQuickActions: false,
    };
  }

  // Clear visual generation request — let server planner & fal.ai run!
  return null;
}
