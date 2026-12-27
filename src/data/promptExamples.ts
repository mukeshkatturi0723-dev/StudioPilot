import type { AspectRatioOption, SeasonId } from '../types/studio';

export type PromptExampleGroup =
  | 'winter'
  | 'summer'
  | 'monsoon'
  | 'festivals'
  | 'creative';

export interface CuratedPromptExample {
  id: string;
  group: PromptExampleGroup;
  label: string;
  shortText: string;
  fullPrompt: string;
  aspectRatio: AspectRatioOption;
}

export const PROMPT_EXAMPLES: CuratedPromptExample[] = [
  // WINTER
  {
    id: 'win-1',
    group: 'winter',
    label: 'Winter',
    shortText: 'A peaceful wooden boat on a misty mountain lake.',
    fullPrompt:
      'A peaceful wooden rowboat drifting gently on a glassy mountain lake at dawn, soft silver mist hovering above calm water, layered pine-covered peaks in the distance, cool blue and muted white winter light, serene editorial landscape photography, subtle depth, no harsh shadows.',
    aspectRatio: '16:9',
  },
  {
    id: 'win-2',
    group: 'winter',
    label: 'Winter',
    shortText: 'A cinematic winter cabin surrounded by pine trees.',
    fullPrompt:
      'A minimalist timber cabin nestled among tall snow-dusted pine trees overlooking a calm fjord, warm amber light glowing gently from floor-to-ceiling windows, crisp blue twilight sky, cinematic wide-angle architectural photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'win-3',
    group: 'winter',
    label: 'Winter',
    shortText: 'A beautiful nature-inspired landscape.',
    fullPrompt:
      'Calm morning light filtering through delicate frosted tree branches onto a quiet stone garden beside still water, soft neutral grey and pale sky blue palette, tranquil Zen minimalist photography.',
    aspectRatio: '4:5',
  },

  // SUMMER
  {
    id: 'sum-1',
    group: 'summer',
    label: 'Summer',
    shortText: 'A peaceful desert landscape at golden hour.',
    fullPrompt:
      'Sweeping minimalist desert sand dunes sculpted by soft wind at golden hour, warm beige and muted terracotta shadows curving gently across the horizon, calm clear amber sky, fine-art landscape photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'sum-2',
    group: 'summer',
    label: 'Summer',
    shortText: 'A modern tropical summer resort.',
    fullPrompt:
      'A serene modern architectural summer resort villa with natural travertine stone, infinity pool reflecting soft morning sunlight, gentle linen curtains and palm shadows, calm earthy palette, editorial travel photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'sum-3',
    group: 'summer',
    label: 'Summer',
    shortText: 'A cinematic sunset over sand dunes.',
    fullPrompt:
      'Wide cinematic sunset over peaceful rolling sand dunes, subtle golden sand drifting along a curved ridge, soft warm peach and cream sky gradient, serene minimalist composition.',
    aspectRatio: '16:9',
  },

  // MONSOON
  {
    id: 'mon-1',
    group: 'monsoon',
    label: 'Monsoon',
    shortText: 'A traditional Kerala hut beside a rain-filled lake.',
    fullPrompt:
      'A traditional Kerala tiled-roof wooden hut resting beside a tranquil rain-filled backwater lake, lush emerald coconut palms and tropical ferns, soft monsoon mist over distant green hills, gentle ripples from light rainfall, peaceful cinematic photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'mon-2',
    group: 'monsoon',
    label: 'Monsoon',
    shortText: 'A wooden boat floating through lush green backwaters.',
    fullPrompt:
      'A handcrafted wooden Kettuvallam boat gliding silently through lush emerald Kerala backwaters under a soft overcast monsoon sky, overhanging tropical branches, subtle rain rings on deep teal water, calm editorial photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'mon-3',
    group: 'monsoon',
    label: 'Monsoon',
    shortText: 'A cinematic monsoon landscape.',
    fullPrompt:
      'Misty layered Western Ghats hills during monsoon, silver rain clouds draping over lush deep green tea terraces, a narrow winding path glistening softly with rain, tranquil atmospheric landscape.',
    aspectRatio: '16:9',
  },

  // INDIAN FESTIVALS
  {
    id: 'ind-1',
    group: 'festivals',
    label: 'Festival',
    shortText: 'A premium Diwali greeting design.',
    fullPrompt:
      'A refined luxury Diwali greeting design featuring glowing hand-crafted brass diyas and delicate marigold petals arranged on deep midnight indigo silk, soft warm golden bokeh in the background, generous clean negative space for a custom greeting headline.',
    aspectRatio: '4:5',
  },
  {
    id: 'ind-2',
    group: 'festivals',
    label: 'Festival',
    shortText: 'A colourful Holi celebration poster.',
    fullPrompt:
      'An artistic Holi celebration poster with graceful clouds of saffron, magenta, turquoise, and yellow organic gulal powder frozen softly against a clean warm alabaster backdrop, balanced editorial composition with clear space for festival typography.',
    aspectRatio: '4:5',
  },
  {
    id: 'ind-3',
    group: 'festivals',
    label: 'Festival',
    shortText: 'A traditional Sankranti festival illustration.',
    fullPrompt:
      'A refined Makara Sankranti festival illustration depicting golden morning sunlight over green paddy fields, a decorated clay Pongal pot with white muggu rangoli and sugarcane stalks in the foreground, colorful kites drifting calmly in the upper sky.',
    aspectRatio: '4:5',
  },
  {
    id: 'ind-4',
    group: 'festivals',
    label: 'Festival',
    shortText: 'A beautiful Ugadi greeting.',
    fullPrompt:
      'An elegant Ugadi New Year greeting design with a fresh green mango leaf and marigold toran arch framing an ornate brass kalash, delicate neem blossoms, and a bowl of Ugadi pachadi on soft emerald silk with refined warm-gold negative space.',
    aspectRatio: '4:5',
  },
  {
    id: 'ind-5',
    group: 'festivals',
    label: 'Festival',
    shortText: 'A Ganesh Chaturthi celebration poster.',
    fullPrompt:
      'A serene Ganesh Chaturthi celebration poster showcasing an exquisitely sculpted clay Ganesha idol framed by warm jasmine garlands, soft brass lamp glow, and muted temple stone backdrop, respectful editorial lighting with clean typography space.',
    aspectRatio: '4:5',
  },

  // CREATIVE
  {
    id: 'cre-1',
    group: 'creative',
    label: 'Architecture',
    shortText: 'Futuristic architecture.',
    fullPrompt:
      'Futuristic organic minimalist architecture blending curved warm concrete, floor-to-ceiling glass, and indoor botanical courtyards suspended beside a calm reflective pool, soft overcast morning light, architectural digest photography.',
    aspectRatio: '16:9',
  },
  {
    id: 'cre-2',
    group: 'creative',
    label: 'Portrait',
    shortText: 'Cinematic portraits.',
    fullPrompt:
      'Cinematic natural-light editorial portrait in a quiet minimalist studio, soft directional window lighting casting gentle sculpted shadows, neutral stone backdrop, natural skin texture, shallow depth of field, medium format photography.',
    aspectRatio: '4:5',
  },
  {
    id: 'cre-3',
    group: 'creative',
    label: 'Brand Ad',
    shortText: 'Luxury brand advertisements.',
    fullPrompt:
      'Ultra-refined luxury watch advertisement resting on dark honed basalt stone beside a single subtle water droplet and warm rim lighting, deep minimalist shadows, generous clean space for brand wordmark, commercial studio photography.',
    aspectRatio: '4:5',
  },
  {
    id: 'cre-4',
    group: 'creative',
    label: 'Product',
    shortText: 'Professional product photography.',
    fullPrompt:
      'Professional minimalist product photography of a matte ceramic perfume bottle placed on warm travertine stone with soft leafy morning shadows across a linen backdrop, crisp natural lighting, editorial campaign aesthetic.',
    aspectRatio: '1:1',
  },
  {
    id: 'cre-5',
    group: 'creative',
    label: 'Fantasy',
    shortText: 'Fantasy environments.',
    fullPrompt:
      'A serene fantasy sanctuary built upon floating mossy limestone cliffs connected by slender stone bridges above a tranquil sea of morning clouds, cascading gentle waterfalls, soft golden dawn light, painterly cinematic concept art.',
    aspectRatio: '16:9',
  },
  {
    id: 'cre-6',
    group: 'creative',
    label: 'Poster',
    shortText: 'Social media posters.',
    fullPrompt:
      'Clean contemporary social media poster layout for a weekend acoustic music evening, moody warm stage lighting silhouette, understated serif editorial typography area, textured charcoal paper finish, balanced margins.',
    aspectRatio: '4:5',
  },
];

export function getPrioritizedPromptExamples(season: SeasonId): CuratedPromptExample[] {
  const seasonalFirst = PROMPT_EXAMPLES.filter((p) => p.group === season);
  const festivals = PROMPT_EXAMPLES.filter((p) => p.group === 'festivals');
  const creative = PROMPT_EXAMPLES.filter((p) => p.group === 'creative');
  const otherSeasons = PROMPT_EXAMPLES.filter(
    (p) =>
      (p.group === 'winter' || p.group === 'summer' || p.group === 'monsoon') &&
      p.group !== season
  );

  // Interleave seasonal + festival + creative so rotation always feels varied and inspiring
  const mixed: CuratedPromptExample[] = [];
  const maxLen = Math.max(seasonalFirst.length, festivals.length, creative.length);
  for (let i = 0; i < maxLen; i++) {
    if (seasonalFirst[i]) mixed.push(seasonalFirst[i]);
    if (creative[i]) mixed.push(creative[i]);
    if (festivals[i]) mixed.push(festivals[i]);
  }
  return [...mixed, ...otherSeasons];
}
