import type { SeasonId } from '../types/studio';

export interface SeasonDefinition {
  id: SeasonId;
  label: string;
  themeName: string;
  monthsLabel: string;
  tagline: string;
  description: string;
  swatches: {
    dark: [string, string, string, string];
    light: [string, string, string, string];
  };
}

export const SEASONS: Record<SeasonId, SeasonDefinition> = {
  winter: {
    id: 'winter',
    label: 'Winter',
    themeName: 'Mountain Lake',
    monthsLabel: 'November – February',
    tagline: 'Calm slate & morning mist',
    description: 'Cool slate blues, crisp graphite surfaces, and a quiet frosted top sheen.',
    swatches: {
      dark: ['#0b0e13', '#121720', '#1a2230', '#7ca6d8'],
      light: ['#f4f6f9', '#eaedf2', '#ffffff', '#35679b'],
    },
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    themeName: 'Golden Landscape',
    monthsLabel: 'March – June',
    tagline: 'Warm sand & soft sunlight',
    description: 'Refined warm espresso and muted amber accents with natural cream light mode.',
    swatches: {
      dark: ['#120f0c', '#1a1511', '#251e18', '#d2955a'],
      light: ['#f8f5f0', '#efe9e0', '#ffffff', '#a96228'],
    },
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon',
    themeName: 'Kerala Rainforest',
    monthsLabel: 'July – October',
    tagline: 'Deep teal & serene mist',
    description: 'Muted deep forest charcoal, soft rain-mist borders, and tranquil teal highlights.',
    swatches: {
      dark: ['#0a1110', '#101a19', '#172523', '#4da896'],
      light: ['#f2f6f5', '#e6eeec', '#ffffff', '#207264'],
    },
  },
};

export const SEASON_ORDER: SeasonId[] = ['winter', 'summer', 'monsoon'];

/**
 * Determines the active season strictly from the user's local calendar date:
 *  - Nov–Feb: Winter (Mountain Lake)
 *  - Mar–Jun: Summer (Golden Landscape)
 *  - Jul–Oct: Monsoon (Kerala Rainforest)
 */
export function getSeasonForDate(date: Date = new Date()): SeasonId {
  const month = date.getMonth(); // 0 = Jan ... 11 = Dec
  if (month === 10 || month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 5) return 'summer';
  return 'monsoon';
}

export function getCurrentSeasonDefinition(date: Date = new Date()): SeasonDefinition {
  return SEASONS[getSeasonForDate(date)];
}

export function isWinterSeason(date: Date = new Date()): boolean {
  return getSeasonForDate(date) === 'winter';
}

/**
 * Returns upcoming Indian festivals & occasions near the user's local month so
 * the internal recommendation agent can surface timely templates.
 */
export function getUpcomingOccasions(date: Date = new Date()): string[] {
  const month = date.getMonth();
  const calendar: Record<number, string[]> = {
    0: ['Sankranti', 'Pongal', 'New Year', 'Republic Day'],
    1: ['Ugadi', 'Holi', 'Wedding', 'Engagement'],
    2: ['Holi', 'Ugadi', 'Vishu', 'Eid'],
    3: ['Ugadi', 'Vishu', 'Eid', 'Summer'],
    4: ['Summer', 'Travel', 'Wedding', 'Graduation'],
    5: ['Summer', 'Monsoon', 'Travel'],
    6: ['Monsoon', 'Nature', 'Independence Day'],
    7: ['Onam', 'Ganesh Chaturthi', 'Independence Day', 'Monsoon'],
    8: ['Ganesh Chaturthi', 'Onam', 'Navratri', 'Dussehra'],
    9: ['Navratri', 'Dussehra', 'Diwali', 'Housewarming'],
    10: ['Diwali', 'Winter', 'Christmas', 'Wedding'],
    11: ['Christmas', 'New Year', 'Winter', 'Sankranti'],
  };
  return calendar[month] ?? ['Winter', 'Diwali', 'Nature'];
}
