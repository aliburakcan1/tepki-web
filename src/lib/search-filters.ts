export const FILTER_FIELDS = ['people', 'program', 'sport'] as const;
export type FilterField = typeof FILTER_FIELDS[number];
export type SearchFilters = Partial<Record<FilterField, string[]>>;
export interface FilterVocabulary {
  field: FilterField;
  items: { value: string; count: number }[];
  total: number;
  has_more: boolean;
}

export class InvalidSearchFilters extends Error {}

// Build-time flag; must stay off until the service's SEARCH_FILTERS_ENABLED is on.
export function searchFiltersEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SEARCH_FILTERS_ENABLED === 'true';
}

export function readSearchFilters(params: URLSearchParams): SearchFilters {
  const filters: SearchFilters = {};
  if (!searchFiltersEnabled()) return filters;
  for (const field of FILTER_FIELDS) {
    const values = params.getAll(field);
    if (values.length > 5) throw new InvalidSearchFilters('At most five labels per field');
    const cleaned = values.map(value => {
      if (value.length > 100) throw new InvalidSearchFilters('Filter label is too long');
      const label = value.normalize('NFC').trim().replace(/\s+/g, ' ');
      if (!label || label === '-') throw new InvalidSearchFilters('Filter label is empty');
      return label;
    });
    if (cleaned.length) filters[field] = [...new Set(cleaned)];
  }
  return filters;
}

export function hasSearchFilters(filters: SearchFilters): boolean {
  return FILTER_FIELDS.some(field => Boolean(filters[field]?.length));
}

export function writeSearchFilters(params: URLSearchParams, filters: SearchFilters): URLSearchParams {
  if (Object.keys(filters).some(key => !FILTER_FIELDS.some(field => field === key))) {
    throw new InvalidSearchFilters('Unknown filter field');
  }
  const next = new URLSearchParams(params);
  for (const field of FILTER_FIELDS) {
    if (filters[field] !== undefined && !Array.isArray(filters[field])) {
      throw new InvalidSearchFilters('Filter values must be arrays');
    }
    next.delete(field);
    for (const value of filters[field] ?? []) next.append(field, value);
  }
  next.delete('page');
  readSearchFilters(next);
  return next;
}

export function filterHref(field: FilterField, value: string): string {
  if (!searchFiltersEnabled()) return `/?query=${encodeURIComponent(value)}`;
  return `/?${writeSearchFilters(new URLSearchParams(), { [field]: [value] }).toString()}`;
}
