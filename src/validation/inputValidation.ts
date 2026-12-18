import type {CategoryFilter, ProductCategory, SortOrder} from '../types/catalogue';

export const BOUNDS = {
  MAX_QUERY_LENGTH: 80,
  MIN_APP_NAME_LENGTH: 2,
  MAX_APP_NAME_LENGTH: 60,
  MIN_RECORD_COUNT: 1,
  MAX_RECORD_COUNT: 100_000,
  DEFAULT_RECORD_COUNT: 20_000,
  MIN_PAGE_SIZE: 6,
  MAX_PAGE_SIZE: 100,
  DEFAULT_PAGE_SIZE: 24,
  MIN_BOOKMARKS: 1,
  MAX_BOOKMARKS_CAP: 1000,
  DEFAULT_MAX_BOOKMARKS: 250,
  MIN_PORT: 1024,
  MAX_PORT: 65535,
  DEFAULT_PORT: 3000,
} as const;

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'Lighting',
  'Audio',
  'Furniture',
  'Ceramics',
  'Instruments',
] as const;

export const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  'All',
  ...PRODUCT_CATEGORIES,
] as const;

export const SORT_ORDERS: readonly SortOrder[] = [
  'featured',
  'price-asc',
  'price-desc',
  'rating-desc',
  'name-asc',
] as const;

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\x00-\x1F\x7F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_GLOBAL_REGEX = /[\x00-\x1F\x7F]/g;
const HTML_BRACKET_REGEX = /[<>]/;
const HTML_BRACKET_GLOBAL_REGEX = /[<>]/g;
const PRODUCT_ID_REGEX = /^PRD-[0-9]{5,6}$/;

export interface InputSanitizationResult {
  valid: boolean;
  value: string;
  rejectedReason: string | null;
}

export function containsControlChars(value: string): boolean {
  return CONTROL_CHAR_REGEX.test(value);
}

export function containsHtmlBrackets(value: string): boolean {
  return HTML_BRACKET_REGEX.test(value);
}

export function stripUnsafeCharacters(value: string): string {
  return value
    .replace(CONTROL_CHAR_GLOBAL_REGEX, '')
    .replace(HTML_BRACKET_GLOBAL_REGEX, '');
}

/**
 * Strictly validates and normalizes user search input.
 * Rejects CR/LF/control characters and HTML angle brackets, and enforces max length.
 */
export function validateSearchInput(raw: unknown): InputSanitizationResult {
  if (typeof raw !== 'string') {
    return {
      valid: false,
      value: '',
      rejectedReason: 'Search query must be plain text.',
    };
  }

  if (containsControlChars(raw)) {
    return {
      valid: false,
      value: stripUnsafeCharacters(raw).slice(0, BOUNDS.MAX_QUERY_LENGTH),
      rejectedReason: 'Line breaks and control characters are not permitted.',
    };
  }

  if (containsHtmlBrackets(raw)) {
    return {
      valid: false,
      value: stripUnsafeCharacters(raw).slice(0, BOUNDS.MAX_QUERY_LENGTH),
      rejectedReason: 'Angle brackets (< and >) are not permitted in search queries.',
    };
  }

  if (raw.length > BOUNDS.MAX_QUERY_LENGTH) {
    return {
      valid: false,
      value: raw.slice(0, BOUNDS.MAX_QUERY_LENGTH),
      rejectedReason: `Search query is limited to ${BOUNDS.MAX_QUERY_LENGTH} characters.`,
    };
  }

  return {
    valid: true,
    value: raw,
    rejectedReason: null,
  };
}

/**
 * Sanitizes an untrusted persisted or restored text value without throwing.
 */
export function sanitizeStoredText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return stripUnsafeCharacters(raw).slice(0, maxLength);
}

export function isValidProductId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 16 &&
    !containsControlChars(value) &&
    !containsHtmlBrackets(value) &&
    PRODUCT_ID_REGEX.test(value)
  );
}

export function validateCategoryFilter(value: unknown): CategoryFilter {
  if (typeof value === 'string' && (CATEGORY_FILTERS as readonly string[]).includes(value)) {
    return value as CategoryFilter;
  }
  return 'All';
}

export function validateSortOrder(value: unknown): SortOrder {
  if (typeof value === 'string' && (SORT_ORDERS as readonly string[]).includes(value)) {
    return value as SortOrder;
  }
  return 'featured';
}

export function validatePositivePage(value: unknown, maxPage = 100_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    return 1;
  }
  if (value < 1) {
    return 1;
  }
  if (value > maxPage) {
    return maxPage;
  }
  return value;
}

export function clampBoundedInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number,
  label: string
): {value: number; warning: string | null} {
  if (raw === undefined || raw === null || raw === '') {
    return {value: fallback, warning: null};
  }
  const str = String(raw).trim();
  if (containsControlChars(str) || containsHtmlBrackets(str) || !/^-?\d+$/.test(str)) {
    return {
      value: fallback,
      warning: `${label} configuration value was invalid and reset to ${fallback}.`,
    };
  }
  const parsed = Number.parseInt(str, 10);
  if (!Number.isSafeInteger(parsed)) {
    return {
      value: fallback,
      warning: `${label} configuration value was out of safe bounds and reset to ${fallback}.`,
    };
  }
  if (parsed < min) {
    return {
      value: min,
      warning: `${label} was below minimum (${min}) and clamped to ${min}.`,
    };
  }
  if (parsed > max) {
    return {
      value: max,
      warning: `${label} exceeded maximum (${max}) and clamped to ${max}.`,
    };
  }
  return {value: parsed, warning: null};
}
