import type { AspectRatioOption, AuthorizedModelId } from '../types/studio';

export type TemplateCategory = 'Design' | 'Festival' | 'Celebrations' | 'Others';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Design',
  'Festival',
  'Celebrations',
  'Others',
];

export type QuickOccasion =
  | 'All'
  | 'Design'
  | 'Festival'
  | 'Celebrations'
  | 'Business'
  | 'Others';

export interface CreativeTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  occasion: string;
  variantLabel: string;
  months?: number[];
  noText?: boolean;
  description: string;
  aspectRatio: AspectRatioOption;
  recommendedModel: 'auto' | AuthorizedModelId;
  imageUrl: string;
  /** Ready-to-edit starter prompt shown directly to the user so they can customize it easily */
  prompt: string;
  headline: string;
  subline: string;
  palette: [string, string, string];
  designStyle: string;
}

/**
 * Curated 22-template collection backed 100% by real self-hosted artwork in /public/templates/.
 * Organized strictly into 4 categories: Design, Festival, Celebrations, Others.
 */
export const CREATIVE_TEMPLATES: CreativeTemplate[] = [
  // ======================= A. DESIGN (6) =======================
  {
    id: 'des-architectural-calm',
    title: 'Slate Architectural Backdrop',
    category: 'Design',
    occasion: 'Design',
    variantLabel: 'No Text · Minimal',
    noText: true,
    description: 'Sculpted matte slate planes lit by cool morning directional light — pure visual composition.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/des-architectural-calm.jpg',
    headline: '',
    subline: '',
    palette: ['#0E1622', '#7FAEFD', '#1B2A40'],
    designStyle: 'Minimalist Architectural Background',
    prompt:
      'Minimalist architectural background of sculpted dark matte slate stone planes illuminated by soft cool morning directional light, subtle tactile grain, calm modern executive aesthetic, strictly no text, no watermark.',
  },
  {
    id: 'des-silk-waves',
    title: 'Silver-Blue Silk Waves',
    category: 'Design',
    occasion: 'Design',
    variantLabel: 'No Text · Luxury',
    noText: true,
    description: 'Flowing navy and icy silver-blue satin folds for luxury presentations and hero banners.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/des-silk-waves.jpg',
    headline: '',
    subline: '',
    palette: ['#0B1320', '#93C5FD', '#1E334E'],
    designStyle: 'Luxury Abstract Drapery',
    prompt:
      'Luxury abstract background of softly undulating deep navy and icy silver-blue silk fabric draped gracefully under gentle rim lighting, velvety reflections, clean uncluttered composition, strictly no text.',
  },
  {
    id: 'des-frosted-glass',
    title: 'Frosted Glass Refraction',
    category: 'Design',
    occasion: 'Design',
    variantLabel: 'No Text · Abstract',
    noText: true,
    description: 'Fluted architectural frosted glass refracting cool cobalt and soft pearl light.',
    aspectRatio: '4:5',
    recommendedModel: 'google/nano-banana-2.1',
    imageUrl: '/templates/des-frosted-glass.jpg',
    headline: '',
    subline: '',
    palette: ['#0E1726', '#60A5FA', '#E0F2FE'],
    designStyle: 'Contemporary Abstract Design',
    prompt:
      'Clean contemporary vertical background viewed through fluted frosted architectural glass refracting soft icy blue, deep slate, and subtle pearl light, delicate optical dispersion, strictly no text.',
  },
  {
    id: 'des-product-podium',
    title: 'Studio Product Podium',
    category: 'Design',
    occasion: 'Business',
    variantLabel: 'No Text · Stage',
    noText: true,
    description: 'Minimalist honed stone display plinth lit cleanly for any product or brand shot.',
    aspectRatio: '1:1',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/des-product-podium.jpg',
    headline: '',
    subline: '',
    palette: ['#101826', '#93C5FD', '#1F2E44'],
    designStyle: 'Commercial Stage Backdrop',
    prompt:
      'Commercial studio product photography stage featuring a minimal matte honed dark stone cylindrical podium against a calm cool slate backdrop, soft diffused key light and crisp rim highlight, place [your product] cleanly on the podium.',
  },
  {
    id: 'des-cafe-menu',
    title: 'Specialty Cafe & Menu',
    category: 'Design',
    occasion: 'Business',
    variantLabel: 'Cafe & Hospitality',
    description: 'Warm walnut pour-over coffee flat-lay with clean space for offers or menu headlines.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/des-cafe-menu-bg.jpg',
    headline: 'Morning Brew',
    subline: 'Craft Coffee & Bakery',
    palette: ['#1F1612', '#D4A373', '#3D2B22'],
    designStyle: 'Editorial Cafe Flat-Lay',
    prompt:
      'Create a warm, inviting cafe promotional poster for [Your Cafe Name] featuring an overhead dark walnut table with a ceramic pour-over coffee cup, latte art, roasted beans, and soft morning window shadows, with crisp headline space reading "[Your Offer or Cafe Name]".',
  },
  {
    id: 'des-skincare-luxury',
    title: 'Luxury Product Campaign',
    category: 'Design',
    occasion: 'Business',
    variantLabel: 'Commercial Ad',
    description: 'Editorial studio bottle photography on volcanic stone with soft rim lighting.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/product-skincare.jpg',
    headline: 'Pure Botanical',
    subline: 'Editorial Campaign',
    palette: ['#141418', '#D8B48A', '#282420'],
    designStyle: 'Luxury Studio Photography',
    prompt:
      'Minimalist luxury studio product photography of [your skincare / perfume bottle] resting on wet dark volcanic stone, soft warm rim lighting, delicate water droplets, shallow depth of field, clean upper space for brand title.',
  },

  // ======================= B. FESTIVAL (8) =======================
  {
    id: 'fest-diwali',
    title: 'Diwali Festival Poster',
    category: 'Festival',
    occasion: 'Diwali',
    variantLabel: 'Traditional Glow',
    months: [10, 11],
    description: 'Glowing earthen clay diyas, marigold petals & golden bokeh on deep indigo silk.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/diwali.jpg',
    headline: 'Happy Diwali',
    subline: 'Festival of Lights',
    palette: ['#131026', '#F59E0B', '#2E1E4A'],
    designStyle: 'Festive Editorial Poster',
    prompt:
      'Create a refined Diwali celebration poster for [my cafe / brand / family] featuring glowing hand-crafted earthen diyas and fresh marigold petals on deep midnight indigo silk, warm golden bokeh, and clean space for custom greeting text.',
  },
  {
    id: 'fest-sankranti',
    title: 'Makara Sankranti / Pongal',
    category: 'Festival',
    occasion: 'Sankranti',
    variantLabel: 'Harvest Sunrise',
    months: [1],
    description: 'Golden sunrise paddy fields, soaring kites, Pongal pot & traditional muggu rangoli.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/sankranti.jpg',
    headline: 'Happy Sankranti',
    subline: 'Harvest · Joy · Prosperity',
    palette: ['#7C2D12', '#FBBF24', '#EA580C'],
    designStyle: 'Photorealistic Harvest Poster',
    prompt:
      'Create a warm Makara Sankranti greeting poster for [my boutique / family] with golden sunrise over lush green paddy fields, colorful kites soaring, decorated clay pongal pot with white muggu rangoli, and clean upper sky for custom festival wishes.',
  },
  {
    id: 'fest-ugadi',
    title: 'Ugadi New Year Greeting',
    category: 'Festival',
    occasion: 'Ugadi',
    variantLabel: 'Emerald Silk',
    months: [3, 4],
    description: 'Mango leaf toran, ornate brass kalash & neem blossoms on rich emerald silk.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/ugadi.jpg',
    headline: 'Happy Ugadi',
    subline: 'Prosperous New Beginnings',
    palette: ['#0F3D22', '#EAB308', '#15803D'],
    designStyle: 'Luxury Traditional Still Life',
    prompt:
      'Design an elegant Ugadi New Year greeting poster featuring a fresh green mango leaf and marigold toran arch, ornate brass kalash, and neem blossoms on deep emerald silk with warm diya lighting and clean space for custom Telugu, Kannada, or English text.',
  },
  {
    id: 'fest-holi',
    title: 'Holi Celebration Poster',
    category: 'Festival',
    occasion: 'Holi',
    variantLabel: 'Artistic Gulal',
    months: [3],
    description: 'Graceful clouds of saffron, magenta & turquoise gulal on warm alabaster.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-holi.jpg',
    headline: 'Happy Holi',
    subline: 'Festival of Colours',
    palette: ['#FFFDF8', '#EC4899', '#06B6D4'],
    designStyle: 'Contemporary Colour Art',
    prompt:
      'Create an artistic Holi celebration poster for [my brand / event] with graceful clouds of saffron, magenta, and turquoise organic gulal powder frozen softly against a clean warm alabaster backdrop, balanced composition with space for custom text.',
  },
  {
    id: 'fest-ganesh',
    title: 'Ganesh Chaturthi Poster',
    category: 'Festival',
    occasion: 'Ganesh Chaturthi',
    variantLabel: 'Devotional Craft',
    months: [8, 9],
    description: 'Sculpted eco-friendly clay Ganesha framed by jasmine garlands & warm brass lamps.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/fest-ganesh.jpg',
    headline: 'Ganesh Chaturthi',
    subline: 'Peace & Wisdom',
    palette: ['#1E1410', '#F59E0B', '#3D2218'],
    designStyle: 'Serene Devotional Still',
    prompt:
      'Create a serene Ganesh Chaturthi greeting poster featuring an exquisitely sculpted eco-friendly clay Ganesha idol framed by fresh white jasmine garlands and soft brass lamp glow against muted temple stone, with clean upper space for wishes.',
  },
  {
    id: 'fest-onam',
    title: 'Onam Kerala Pookalam',
    category: 'Festival',
    occasion: 'Onam',
    variantLabel: 'Kasavu & Florals',
    months: [8, 9],
    description: 'Symmetrical fresh marigold & jasmine pookalam on traditional ivory kasavu weave.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-onam.jpg',
    headline: 'Happy Onam',
    subline: 'Harvest of Kerala',
    palette: ['#F9F6EE', '#CA8A04', '#166534'],
    designStyle: 'Kerala Heritage Flat-Lay',
    prompt:
      'Design a Kerala Onam greeting poster for [my store / family] featuring a symmetrical overhead fresh floral pookalam of marigold, jasmine, and rose petals on soft ivory kasavu cotton fabric with a delicate gold border and clean greeting space.',
  },
  {
    id: 'fest-eid',
    title: 'Eid Mubarak — Midnight Brass',
    category: 'Festival',
    occasion: 'Eid',
    variantLabel: 'Luxury Lantern',
    months: [3, 4, 6],
    description: 'Deep midnight teal velvet, hanging brass filigree lantern & gentle crescent glow.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-eid.jpg',
    headline: 'Eid Mubarak',
    subline: 'Peace & Blessings',
    palette: ['#0A1F24', '#DFB660', '#061317'],
    designStyle: 'Luxury Editorial Card',
    prompt:
      'Create a modern luxury Eid Mubarak poster on deep midnight teal velvet background with a delicate hanging brass filigree lantern casting subtle geometric light patterns and a soft crescent moon glow, leaving clean space for greeting text.',
  },
  {
    id: 'fest-dussehra',
    title: 'Dussehra & Navratri Arch',
    category: 'Festival',
    occasion: 'Dussehra',
    variantLabel: 'Royal Heritage',
    months: [10],
    description: 'Glowing temple sandstone archways, marigold garlands & warm brass diyas at dusk.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-dussehra.jpg',
    headline: 'Happy Dussehra',
    subline: 'Victory of Light',
    palette: ['#2E0D14', '#EAB308', '#1C080C'],
    designStyle: 'Royal Heritage Poster',
    prompt:
      'Create a dignified Dussehra / Navratri celebration poster for [my store / family] featuring glowing sandstone temple archways draped with fresh marigold garlands and warm brass diyas at twilight, with clean space for greeting text.',
  },
  {
    id: 'fest-christmas',
    title: 'Winter Holiday & Christmas',
    category: 'Festival',
    occasion: 'Christmas',
    variantLabel: 'Misty Lake Cabin',
    months: [12, 1],
    description: 'Peaceful timber cabin glowing softly beside a misty mountain lake & pines.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/fest-christmas.jpg',
    headline: 'Season’s Greetings',
    subline: 'Warm Wishes',
    palette: ['#0B1420', '#8EB4DC', '#1E3247'],
    designStyle: 'Cinematic Winter Landscape',
    prompt:
      'Create a serene winter holiday greeting card showing a calm misty mountain lake with a small wooden boat and a minimalist timber cabin glowing softly among pine trees at twilight, cool blue and silver tones, with clean space for your holiday message.',
  },
  {
    id: 'fest-newyear',
    title: 'New Year 2027 Gala & Invite',
    category: 'Festival',
    occasion: 'New Year',
    variantLabel: 'Midnight Gold',
    months: [12, 1],
    description: 'Midnight obsidian sky, champagne gold fireworks bokeh & warm architectural light.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-newyear.jpg',
    headline: 'Happy New Year 2027',
    subline: 'Celebrate the Future',
    palette: ['#090D16', '#E6C15A', '#1A2233'],
    designStyle: 'Luxury Midnight Gala',
    prompt:
      'Create a luxury New Year 2027 celebration & party invitation poster for [Event / Brand Name] on a deep midnight obsidian sky with subtle champagne gold fireworks bokeh and warm architectural light rays, leaving clean space for date, time, and venue.',
  },
  {
    id: 'fest-pongal',
    title: 'Happy Pongal — Harvest Morning',
    category: 'Festival',
    occasion: 'Pongal',
    variantLabel: 'Traditional Kolam',
    months: [1],
    description: 'Terracotta Pongal pot overflowing on banana leaf with sugarcane & morning kolam.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-pongal.jpg',
    headline: 'Happy Pongal',
    subline: 'Joy & Abundance',
    palette: ['#2B1B10', '#EAB308', '#3F6212'],
    designStyle: 'Warm Heritage Still-Life',
    prompt:
      'Create a warm traditional Pongal harvest greeting poster for [my family / store] featuring a decorated terracotta Pongal pot with turmeric leaves overflowing with sweet rice on a banana leaf, sugarcane stalks, and white kolam in golden morning sunlight.',
  },
  {
    id: 'fest-shivaratri',
    title: 'Maha Shivaratri — Sacred Lamps',
    category: 'Festival',
    occasion: 'Shivaratri',
    variantLabel: 'Temple Night',
    months: [2, 3],
    description: 'Carved stone temple steps, glowing brass oil lamps & calm moonlit sacred pond.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/fest-shivaratri.jpg',
    headline: 'Maha Shivaratri',
    subline: 'Peace & Devotion',
    palette: ['#0B132B', '#F59E0B', '#1C2541'],
    designStyle: 'Sacred Temple Twilight',
    prompt:
      'Create a serene Maha Shivaratri devotional greeting poster featuring ancient carved stone temple steps beside a calm reflective sacred pond lit by glowing brass oil lamps under deep indigo moonlight mist, leaving clean space for blessing text.',
  },

  // ======================= C. CELEBRATIONS (4) =======================
  {
    id: 'cel-birthday',
    title: 'Birthday Celebration Card',
    category: 'Celebrations',
    occasion: 'Birthday',
    variantLabel: 'Warm Minimal',
    description: 'Cream textured cotton paper lit by soft golden candlelight for milestone invites.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/cel-birthday.jpg',
    headline: 'Happy Birthday',
    subline: 'Celebrate Together',
    palette: ['#F9F5F0', '#B07B45', '#EAE0D2'],
    designStyle: 'Minimalist Editorial Invite',
    prompt:
      'Create a warm minimalist birthday invitation poster for [Name / Age] on cream textured cotton paper with soft golden candlelight glow, refined hairline framing, and clean space for date, time, and venue.',
  },
  {
    id: 'cel-wedding',
    title: 'Wedding & Engagement Invite',
    category: 'Celebrations',
    occasion: 'Wedding',
    variantLabel: 'Pearl & Jasmine',
    description: 'Warm pearl cotton backdrop framed by fresh white jasmine & sage olive sprigs.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/cel-wedding.jpg',
    headline: 'Save the Date',
    subline: 'Two Hearts, One Journey',
    palette: ['#F9F8F4', '#687D6B', '#E6E4DC'],
    designStyle: 'Romantic Botanical Invite',
    prompt:
      'Create a minimalist luxury wedding or engagement invitation backdrop on warm pearl cotton paper adorned with fresh white jasmine and sage olive sprigs under soft morning window light, with clean space for [Couple Names] and [Wedding Date].',
  },
  {
    id: 'cel-anniversary',
    title: 'Anniversary Keepsake',
    category: 'Celebrations',
    occasion: 'Anniversary',
    variantLabel: 'Romantic Silk',
    description: 'Warm ivory silk with delicate intertwined gold rings, rose petals & morning sun.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/cel-anniversary.jpg',
    headline: 'Happy Anniversary',
    subline: 'Together Always',
    palette: ['#F9F6EE', '#C59B47', '#EFE6D5'],
    designStyle: 'Romantic Keepsake Card',
    prompt:
      'Create a refined romantic anniversary greeting card on warm ivory silk with delicate intertwined gold rings, soft rose petals, and gentle golden-hour sunlight shadows, leaving clean space for [Couple Names] and [Year Milestone].',
  },
  {
    id: 'cel-housewarming',
    title: 'Housewarming Invitation',
    category: 'Celebrations',
    occasion: 'Housewarming',
    variantLabel: 'Warm Architectural',
    description: 'Sunlit arched wooden doorway with olive wreath & morning light on travertine.',
    aspectRatio: '4:5',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/cel-housewarming.jpg',
    headline: 'New Home',
    subline: 'Warmth & Welcome',
    palette: ['#F6F1E9', '#8C6239', '#E6DCCD'],
    designStyle: 'Warm Architectural Invite',
    prompt:
      'Create a warm minimalist housewarming invitation poster showing a sunlit arched wooden doorway with a fresh olive wreath and soft morning shadows across travertine stone, with clean space for [Family Name], [Date], and [Address].',
  },
  {
    id: 'cel-graduation',
    title: 'Graduation & Milestone',
    category: 'Celebrations',
    occasion: 'Graduation',
    variantLabel: 'Executive Navy',
    description: 'Deep matte navy canvas with warm golden bokeh honoring graduations & achievements.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/cel-graduation.jpg',
    headline: 'Congratulations',
    subline: 'Milestone Celebration',
    palette: ['#0F1929', '#DFB660', '#1B2D47'],
    designStyle: 'Editorial Milestone Card',
    prompt:
      'Create an elegant graduation or milestone celebration poster for [Graduate Name / Class] on deep matte navy canvas with subtle warm golden bokeh lights and minimalist architectural lines, leaving clean space for title and details.',
  },
  {
    id: 'cel-grand-opening',
    title: 'Grand Opening & Launch',
    category: 'Celebrations',
    occasion: 'Business',
    variantLabel: 'Gold Ribbon',
    description: 'Refined warm gold grand opening invitation for new cafes, boutiques & studios.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/shop-opening.jpg',
    headline: 'Grand Opening',
    subline: 'Join Us',
    palette: ['#181410', '#D4AF37', '#2B2218'],
    designStyle: 'Luxury Launch Poster',
    prompt:
      'Create a luxury grand opening invitation poster for [My New Cafe / Store Name] with brushed gold accents, warm ambient spotlighting, and crisp typography space for opening date, special offer, and location.',
  },

  // ======================= D. OTHERS (4) =======================
  {
    id: 'oth-titanic-vizag',
    title: 'Cinematic Scene — Titanic at Vizag',
    category: 'Others',
    occasion: 'Cinematic',
    variantLabel: 'Concept Visual',
    noText: true,
    description: 'Historic four-funnel ocean liner sailing offshore past Vizag RK Beach at twilight.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/oth-titanic-vizag.jpg',
    headline: '',
    subline: '',
    palette: ['#0B1422', '#7FAEFD', '#22364F'],
    designStyle: 'Cinematic Location Fusion',
    prompt:
      'Cinematic wide-angle photograph of [the historic RMS Titanic] sailing offshore past [Ramakrishna Beach in Visakhapatnam, India] along the Bay of Bengal at twilight, gentle coastal waves, warm dusk sky, authentic scale and sea mist.',
  },
  {
    id: 'oth-kerala-monsoon',
    title: 'Kerala Backwaters Monsoon',
    category: 'Others',
    occasion: 'Nature',
    variantLabel: 'Travel & Nature',
    noText: true,
    description: 'Traditional Kerala hut, coconut palms & wooden boat on calm rain-kissed water.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/oth-kerala-monsoon.jpg',
    headline: '',
    subline: '',
    palette: ['#0B1715', '#4EB39E', '#1E3C35'],
    designStyle: 'Atmospheric Landscape',
    prompt:
      'Traditional Kerala tiled-roof wooden hut beside a tranquil rain-filled backwater lake during monsoon, lush emerald coconut palms, small wooden boat gliding calmly across muted teal water, peaceful cinematic photography.',
  },
  {
    id: 'oth-travel-peaks',
    title: 'Mountain Lake & Boat',
    category: 'Others',
    occasion: 'Nature',
    variantLabel: 'Fine-Art Nature',
    noText: true,
    description: 'Peaceful wooden boat resting on a mirror-still misty alpine lake at dawn.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/oth-travel-peaks.jpg',
    headline: '',
    subline: '',
    palette: ['#0B141E', '#7EA8DC', '#1E3145'],
    designStyle: 'Zen Minimal Landscape',
    prompt:
      'Fine-art widescreen nature photograph of calm layered blue-grey mountain peaks above a mirror-still misty lake at first dawn light with a small wooden boat, crisp cool slate and silver palette, strictly no text.',
  },
  {
    id: 'oth-interior-zen',
    title: 'Minimalist Interior Concept',
    category: 'Others',
    occasion: 'Architecture',
    variantLabel: 'Interior Render',
    noText: true,
    description: 'Sunlit grey plaster, pale oak floor & travertine living space in morning light.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/oth-interior-zen.jpg',
    headline: '',
    subline: '',
    palette: ['#131B26', '#9BB7D4', '#263447'],
    designStyle: 'Architectural Visualization',
    prompt:
      'Photorealistic minimalist architectural living room interior featuring soft grey plaster walls, pale oak flooring, low linen sofa, travertine table, and calm morning window light casting crisp soft shadows.',
  },
  {
    id: 'oth-civic-campaign',
    title: 'Public Event & Civic Banner',
    category: 'Others',
    occasion: 'Business',
    variantLabel: 'Public & Event',
    description: 'Structured public awareness & community event poster layout with clear hierarchy.',
    aspectRatio: '4:5',
    recommendedModel: 'openai/gpt-image-2',
    imageUrl: '/templates/andhra-politics.jpg',
    headline: 'Community Event',
    subline: 'Public Initiative',
    palette: ['#0F172A', '#3B82F6', '#1E293B'],
    designStyle: 'Public Event Poster',
    prompt:
      'Clean professional public event and community awareness banner for [Event / Organization Name] with balanced modern layout, clear headline hierarchy, and uncluttered footer space for date and venue.',
  },
  {
    id: 'oth-cyber-city',
    title: 'Neon Cyberpunk Street',
    category: 'Others',
    occasion: 'Cinematic',
    variantLabel: 'Sci-Fi Cinematic',
    noText: true,
    description: 'Rain-slicked futuristic street with cyan & violet reflections in twilight mist.',
    aspectRatio: '16:9',
    recommendedModel: 'fal-ai/flux/dev',
    imageUrl: '/templates/oth-cyber-city.jpg',
    headline: '',
    subline: '',
    palette: ['#090D1A', '#22D3EE', '#8B5CF6'],
    designStyle: 'Futuristic Sci-Fi Photography',
    prompt:
      'Widescreen cinematic sci-fi photograph of a rain-slicked futuristic cyberpunk city street at twilight with sleek cyan and violet neon reflections on wet asphalt and monolithic architectural towers receding into atmospheric mist, strictly no text.',
  },
];

export function getTemplatesByOccasion(occasion: string): CreativeTemplate[] {
  const q = occasion.toLowerCase();
  return CREATIVE_TEMPLATES.filter((t) => t.occasion.toLowerCase() === q);
}

export function getUpcomingFestivalTemplates(date: Date = new Date(), limit = 4): CreativeTemplate[] {
  const m = date.getMonth() + 1;
  const nextM = m === 12 ? 1 : m + 1;
  const festivals = CREATIVE_TEMPLATES.filter((t) => t.category === 'Festival');
  const currentMonth = festivals.filter((t) => t.months?.includes(m));
  const nextMonth = festivals.filter((t) => !t.months?.includes(m) && t.months?.includes(nextM));
  const combined = [...currentMonth, ...nextMonth, ...festivals];
  const seen = new Set<string>();
  const out: CreativeTemplate[] = [];
  for (const tpl of combined) {
    if (out.length >= limit) break;
    if (seen.has(tpl.id)) continue;
    seen.add(tpl.id);
    out.push(tpl);
  }
  return out;
}
