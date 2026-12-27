import { CREATIVE_TEMPLATES, type CreativeTemplate } from '../data/templates';
import type { MediaResult, SeasonId } from '../types/studio';
import { getUpcomingOccasions, SEASONS } from './season';

export interface RecommendedTemplate {
  template: CreativeTemplate;
  reason: string;
  signal: 'season' | 'festival' | 'interest' | 'favorite' | 'recent';
  score: number;
}

interface RecommendationInput {
  season: SeasonId;
  creations: MediaResult[];
  favoriteTemplateIds: string[];
  recentTemplateIds: string[];
  limit?: number;
}

const INTEREST_KEYWORDS: Array<{
  pattern: RegExp;
  boostCategories: string[];
  boostOccasions: string[];
  label: string;
}> = [
  {
    pattern: /\b(business|brand|product|ad|advert|campaign|promo|marketing|shop|store|launch|logo|corporate|skincare|watch|perfume|cafe|restaurant|coffee|bakery)\b/i,
    boostCategories: ['Others', 'Design'],
    boostOccasions: ['Business', 'Corporate'],
    label: 'Matches your brand & business focus',
  },
  {
    pattern: /\b(diwali|sankranti|ugadi|holi|dussehra|ganesh|navratri|onam|vishu|eid|pongal|shivaratri|ram navami|baisakhi|festival|greeting|wishes|rangoli|diya|muggu)\b/i,
    boostCategories: ['Festival'],
    boostOccasions: ['Diwali', 'Sankranti', 'Ugadi', 'Holi', 'Onam', 'Ganesh Chaturthi', 'Navratri'],
    label: 'Inspired by your festival designs',
  },
  {
    pattern: /\b(wedding|birthday|anniversary|engagement|reception|baby|graduation|farewell|housewarming|party|invite|invitation|celebrat)\b/i,
    boostCategories: ['Celebrations'],
    boostOccasions: ['Wedding', 'Birthday', 'Engagement', 'Anniversary', 'Housewarming'],
    label: 'Matches your celebration projects',
  },
  {
    pattern: /\b(lake|mountain|boat|rain|monsoon|kerala|backwater|desert|dune|sunset|nature|landscape|travel|winter|summer|cabin|forest|interior|architecture)\b/i,
    boostCategories: ['Design', 'Others'],
    boostOccasions: ['Winter', 'Summer', 'Monsoon', 'Travel', 'Design'],
    label: 'Matches your visual & landscape style',
  },
  {
    pattern: /\b(abstract|minimal|silk|glass|background|aesthetic|editorial|fashion|portrait|fantasy)\b/i,
    boostCategories: ['Design', 'Others'],
    boostOccasions: ['Design', 'Architecture', 'Fantasy', 'Fashion', 'Portraits'],
    label: 'Matches your creative aesthetic',
  },
];

/**
 * Internal deterministic Template Recommendation Agent.
 * Scoped strictly to the authenticated user's own history, favorites, recents,
 * local seasonal calendar, and upcoming Indian festivals. Never random.
 */
export function getRecommendedTemplates({
  season,
  creations,
  favoriteTemplateIds,
  recentTemplateIds,
  limit = 6,
}: RecommendationInput): RecommendedTemplate[] {
  const upcoming = getUpcomingOccasions().map((o) => o.toLowerCase());
  const favoriteSet = new Set(favoriteTemplateIds);
  const recentSet = new Set(recentTemplateIds);
  const seasonLabel = SEASONS[season].label;

  // 1. Analyze authenticated user's repeated creative interests (without exposing raw history)
  const interestScores = new Map<number, number>();
  const recentPrompts = creations.slice(0, 40).map((c) => `${c.title} ${c.prompt}`);
  for (const text of recentPrompts) {
    INTEREST_KEYWORDS.forEach((group, idx) => {
      if (group.pattern.test(text)) {
        interestScores.set(idx, (interestScores.get(idx) ?? 0) + 1);
      }
    });
  }

  // 2. Analyze favored & recently used categories/occasions
  const likedCategories = new Map<string, number>();
  const likedOccasions = new Map<string, number>();
  for (const tpl of CREATIVE_TEMPLATES) {
    if (favoriteSet.has(tpl.id)) {
      likedCategories.set(tpl.category, (likedCategories.get(tpl.category) ?? 0) + 3);
      if (tpl.occasion) {
        likedOccasions.set(tpl.occasion, (likedOccasions.get(tpl.occasion) ?? 0) + 3);
      }
    }
    if (recentSet.has(tpl.id)) {
      likedCategories.set(tpl.category, (likedCategories.get(tpl.category) ?? 0) + 1.5);
      if (tpl.occasion) {
        likedOccasions.set(tpl.occasion, (likedOccasions.get(tpl.occasion) ?? 0) + 1.5);
      }
    }
  }

  const scored: RecommendedTemplate[] = CREATIVE_TEMPLATES.map((template) => {
    let score = 0;
    let reason = `${seasonLabel} seasonal pick`;
    let signal: RecommendedTemplate['signal'] = 'season';

    const occLower = template.occasion?.toLowerCase() ?? '';
    const titleLower = template.title.toLowerCase();

    // Strong match for current local season
    if (occLower === season || titleLower.includes(season)) {
      score += 5.5;
      reason = `${seasonLabel} seasonal pick`;
      signal = 'season';
    } else if (template.category === 'Design') {
      score += 1.5;
    }

    // Upcoming Indian festivals & calendar occasions
    const upcomingIdx = upcoming.findIndex(
      (u) => occLower === u || titleLower.includes(u)
    );
    if (upcomingIdx >= 0) {
      const festivalBoost = 5 - upcomingIdx * 0.6;
      if (festivalBoost > score) {
        reason = template.occasion
          ? `Timely for ${template.occasion}`
          : 'Upcoming seasonal occasion';
        signal = 'festival';
      }
      score += festivalBoost;
    }

    // User's generation history interests
    INTEREST_KEYWORDS.forEach((group, idx) => {
      const hits = interestScores.get(idx) ?? 0;
      if (hits <= 0) return;
      const matchesCat = group.boostCategories.includes(template.category);
      const matchesOcc = Boolean(template.occasion && group.boostOccasions.includes(template.occasion));
      if (matchesCat || matchesOcc) {
        const boost = Math.min(6, hits * 1.4 + (matchesOcc ? 1.2 : 0));
        if (boost >= 2.2) {
          reason = group.label;
          signal = 'interest';
        }
        score += boost;
      }
    });

    // Affinity to favorited / recently used categories & occasions (discover NEW variants!)
    const catAffinity = likedCategories.get(template.category) ?? 0;
    const occAffinity = template.occasion ? (likedOccasions.get(template.occasion) ?? 0) : 0;
    if (!favoriteSet.has(template.id) && (catAffinity > 0 || occAffinity > 0)) {
      const affBoost = Math.min(5, catAffinity * 0.7 + occAffinity * 0.9);
      if (affBoost > 2.2 && signal === 'season') {
        reason = occAffinity > 0 ? `Another design for ${template.occasion}` : 'Inspired by your favorites';
        signal = 'favorite';
      }
      score += affBoost;
    }

    // Slight boost for visually rich non-duplicate photographic / modern luxury designs
    if (template.imageUrl) score += 0.6;
    if (template.variantLabel === 'Modern Luxury' || template.variantLabel === 'Minimal') {
      score += 0.35;
    }

    // Slightly de-prioritize exact templates already recently opened so users discover fresh ideas
    if (recentSet.has(template.id)) {
      score -= 1.2;
    }

    return { template, reason, signal, score };
  });

  // Sort deterministically & enforce occasion diversity (at most 2 from same occasion)
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.template.id.localeCompare(b.template.id);
  });

  const picked: RecommendedTemplate[] = [];
  const occasionCounts = new Map<string, number>();

  for (const item of scored) {
    if (picked.length >= limit) break;
    const occKey = item.template.occasion ?? item.template.id;
    const used = occasionCounts.get(occKey) ?? 0;
    if (used >= 1 && picked.length < limit - 1) continue;
    picked.push(item);
    occasionCounts.set(occKey, used + 1);
  }

  return picked;
}
