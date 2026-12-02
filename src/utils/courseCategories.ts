import { Course } from '../types';

export const UNASSIGNED_CATEGORY = 'Sin categoría';

export const DEFAULT_YEAR_CATEGORIES: string[] = [
  '1er Año',
  '2do Año',
  '3er Año',
  '4to Año',
  '5to Año',
  '6to Año',
  '7mo Año',
  'Otros',
];

// Alias for backwards compatibility
export const STANDARD_YEAR_CATEGORIES = DEFAULT_YEAR_CATEGORIES;

const ORDINAL_YEAR_LABELS: Record<number, string> = {
  1: '1er Año',
  2: '2do Año',
  3: '3er Año',
  4: '4to Año',
  5: '5to Año',
  6: '6to Año',
  7: '7mo Año',
  8: '8vo Año',
  9: '9no Año',
  10: '10mo Año',
  11: '11vo Año',
  12: '12vo Año',
};

const WORD_ORDINALS: [RegExp, number][] = [
  [/\bprimer(?:o|a)?\b/i, 1],
  [/\bsegund(?:o|a)\b/i, 2],
  [/\btercer(?:o|a)?\b/i, 3],
  [/\bcuart(?:o|a)\b/i, 4],
  [/\bquint(?:o|a)\b/i, 5],
  [/\bsext(?:o|a)\b/i, 6],
  [/\bs[eé]ptim(?:o|a)\b/i, 7],
];

/**
 * Infers a normalized year category (e.g. "4to Año", "5to Año") from a course name.
 */
export function inferCourseCategory(courseName: string): string {
  const name = (courseName || '').trim();
  if (!name) return 'Otros';

  const leadingMatch = name.match(
    /^\s*(\d{1,2})\s*(?:er|ro|do|to|mo|vo|no|ra|da|ta|ma|°|º|\.)?(?:\s+año)?(?=\s|$|[a-zA-Z])/i
  );
  if (leadingMatch && leadingMatch[1]) {
    const num = parseInt(leadingMatch[1], 10);
    if (num >= 1 && num <= 12 && ORDINAL_YEAR_LABELS[num]) {
      return ORDINAL_YEAR_LABELS[num];
    }
  }

  const anywhereMatch = name.match(/\b(\d{1,2})\s*(?:er|ro|do|to|mo|vo|no|°|º)\b/i);
  if (anywhereMatch && anywhereMatch[1]) {
    const num = parseInt(anywhereMatch[1], 10);
    if (num >= 1 && num <= 12 && ORDINAL_YEAR_LABELS[num]) {
      return ORDINAL_YEAR_LABELS[num];
    }
  }

  for (const [regex, num] of WORD_ORDINALS) {
    if (regex.test(name) && ORDINAL_YEAR_LABELS[num]) {
      return ORDINAL_YEAR_LABELS[num];
    }
  }

  return 'Otros';
}

/**
 * Returns the category of a course, falling back to automatic inference from its name.
 */
export function getCourseCategory(course: Pick<Course, 'name' | 'yearCategory'>): string {
  const explicit = course.yearCategory?.trim();
  if (explicit) return explicit;
  return inferCourseCategory(course.name);
}

/**
 * Extracts numeric year rank for natural sorting of categories.
 */
function getCategorySortRank(category: string): number {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'sin categoría' || normalized === 'sin categoria') {
    return 10000;
  }
  if (normalized === 'otros') {
    return 9999;
  }
  const numMatch = normalized.match(/^(\d{1,2})\b/);
  if (numMatch) {
    return parseInt(numMatch[1], 10);
  }
  for (const [regex, num] of WORD_ORDINALS) {
    if (regex.test(normalized)) {
      return num;
    }
  }
  return 5000;
}

export function sortCourseCategories(categories: string[]): string[] {
  const uniqueMap = new Map<string, string>();
  categories.forEach(cat => {
    const clean = cat.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, clean);
    }
  });

  return Array.from(uniqueMap.values()).sort((a, b) => {
    const rankA = getCategorySortRank(a);
    const rankB = getCategorySortRank(b);
    if (rankA !== rankB) return rankA - rankB;
    return a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true });
  });
}

/**
 * Builds the list of category selector options combining persisted managed categories
 * with course counts, plus "Sin categoría" if any course is assigned to it.
 */
export function getAvailableCategories(
  courses: Course[],
  managedCategories?: string[]
): { category: string; count: number }[] {
  const counts = new Map<string, number>();

  if (managedCategories) {
    managedCategories.forEach(cat => {
      const clean = cat.trim();
      if (clean && clean !== UNASSIGNED_CATEGORY) {
        counts.set(clean, 0);
      }
    });
  }

  courses.forEach(course => {
    const cat = getCourseCategory(course);
    if (managedCategories) {
      // If a course belongs to a managed category or "Sin categoría" (or an unlisted category), include it
      counts.set(cat, (counts.get(cat) || 0) + 1);
    } else {
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
  });

  const sortedKeys = sortCourseCategories(Array.from(counts.keys()));
  return sortedKeys.map(category => ({
    category,
    count: counts.get(category) || 0,
  }));
}
