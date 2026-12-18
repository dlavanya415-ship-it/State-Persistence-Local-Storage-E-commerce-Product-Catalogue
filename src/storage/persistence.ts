import type {
  DurableCatalogueState,
  SessionCatalogueState,
  StorageLoadResult,
  StorageSaveResult,
} from '../types/catalogue';
import {
  BOUNDS,
  isValidProductId,
  sanitizeStoredText,
  validateCategoryFilter,
  validatePositivePage,
  validateSortOrder,
} from '../validation/inputValidation';

export const STORAGE_SCHEMA_VERSION = 1;
export const DURABLE_STORAGE_KEY = 'meridian_catalogue_durable_v1';
export const SESSION_STORAGE_KEY = 'meridian_catalogue_session_v1';

export interface SafeStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(kind: 'local' | 'session'): SafeStorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    // Probe availability in restricted contexts
    const probeKey = '__meridian_probe__';
    store.setItem(probeKey, '1');
    store.removeItem(probeKey);
    return store;
  } catch {
    return null;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as {name?: string; code?: number};
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

export function createDefaultDurableState(): DurableCatalogueState {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    bookmarkedIds: [],
    selectedCategory: 'All',
    sortOrder: 'featured',
    updatedAt: Date.now(),
  };
}

export function createDefaultSessionState(): SessionCatalogueState {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    searchDraft: '',
    currentPage: 1,
    updatedAt: Date.now(),
  };
}

export function loadDurableState(
  storageOverride?: SafeStorageLike | null,
  maxBookmarks: number = BOUNDS.DEFAULT_MAX_BOOKMARKS
): StorageLoadResult<DurableCatalogueState> {
  const start = performance.now();
  const storage =
    storageOverride === undefined ? getBrowserStorage('local') : storageOverride;

  if (!storage) {
    return {
      state: createDefaultDurableState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: false,
      warning: 'Browser persistent storage is unavailable; using temporary session memory.',
      durationMs: performance.now() - start,
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(DURABLE_STORAGE_KEY);
  } catch {
    return {
      state: createDefaultDurableState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: false,
      warning: 'Unable to read persistent storage; using temporary session memory.',
      durationMs: performance.now() - start,
    };
  }

  if (raw === null || raw.trim() === '') {
    return {
      state: createDefaultDurableState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) {
      throw new Error('Invalid durable payload shape');
    }

    if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return {
        state: createDefaultDurableState(),
        recoveredFromCorruption: false,
        versionMismatch: true,
        storageAvailable: true,
        warning: 'Saved catalogue preferences used an older format and were safely reset.',
        durationMs: performance.now() - start,
      };
    }

    const boundedCap = Math.max(
      BOUNDS.MIN_BOOKMARKS,
      Math.min(BOUNDS.MAX_BOOKMARKS_CAP, maxBookmarks)
    );

    const validatedIds: string[] = [];
    const seen = new Set<string>();
    if (Array.isArray(parsed.bookmarkedIds)) {
      for (const candidate of parsed.bookmarkedIds) {
        if (validatedIds.length >= boundedCap) {
          break;
        }
        if (isValidProductId(candidate) && !seen.has(candidate)) {
          seen.add(candidate);
          validatedIds.push(candidate);
        }
      }
    }

    const state: DurableCatalogueState = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      bookmarkedIds: validatedIds,
      selectedCategory: validateCategoryFilter(parsed.selectedCategory),
      sortOrder: validateSortOrder(parsed.sortOrder),
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };

    return {
      state,
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  } catch {
    return {
      state: createDefaultDurableState(),
      recoveredFromCorruption: true,
      versionMismatch: false,
      storageAvailable: true,
      warning: 'Corrupted saved catalogue data was detected and safely reset to defaults.',
      durationMs: performance.now() - start,
    };
  }
}

export function saveDurableState(
  state: DurableCatalogueState,
  storageOverride?: SafeStorageLike | null,
  maxBookmarks: number = BOUNDS.DEFAULT_MAX_BOOKMARKS
): StorageSaveResult {
  const start = performance.now();
  const storage =
    storageOverride === undefined ? getBrowserStorage('local') : storageOverride;

  if (!storage) {
    return {
      ok: false,
      quotaExceeded: false,
      storageAvailable: false,
      warning: 'Persistent storage is disabled; changes remain active for this session only.',
      durationMs: performance.now() - start,
    };
  }

  const boundedCap = Math.max(
    BOUNDS.MIN_BOOKMARKS,
    Math.min(BOUNDS.MAX_BOOKMARKS_CAP, maxBookmarks)
  );

  const sanitizedIds: string[] = [];
  const seen = new Set<string>();
  for (const id of state.bookmarkedIds) {
    if (sanitizedIds.length >= boundedCap) {
      break;
    }
    if (isValidProductId(id) && !seen.has(id)) {
      seen.add(id);
      sanitizedIds.push(id);
    }
  }

  // Strictly persist non-PII, non-secret domain preferences only.
  const payload: DurableCatalogueState = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    bookmarkedIds: sanitizedIds,
    selectedCategory: validateCategoryFilter(state.selectedCategory),
    sortOrder: validateSortOrder(state.sortOrder),
    updatedAt: Date.now(),
  };

  try {
    storage.setItem(DURABLE_STORAGE_KEY, JSON.stringify(payload));
    return {
      ok: true,
      quotaExceeded: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  } catch (error) {
    const quota = isQuotaError(error);
    return {
      ok: false,
      quotaExceeded: quota,
      storageAvailable: !quota ? false : true,
      warning: quota
        ? 'Browser storage quota was reached; changes are retained in memory.'
        : 'Unable to write to persistent storage; changes are retained in memory.',
      durationMs: performance.now() - start,
    };
  }
}

export function loadSessionState(
  storageOverride?: SafeStorageLike | null
): StorageLoadResult<SessionCatalogueState> {
  const start = performance.now();
  const storage =
    storageOverride === undefined ? getBrowserStorage('session') : storageOverride;

  if (!storage) {
    return {
      state: createDefaultSessionState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: false,
      warning: 'Per-tab session storage is unavailable; using memory fallback.',
      durationMs: performance.now() - start,
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return {
      state: createDefaultSessionState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: false,
      warning: 'Unable to access tab session storage; using memory fallback.',
      durationMs: performance.now() - start,
    };
  }

  if (raw === null || raw.trim() === '') {
    return {
      state: createDefaultSessionState(),
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) {
      throw new Error('Invalid session payload shape');
    }

    if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return {
        state: createDefaultSessionState(),
        recoveredFromCorruption: false,
        versionMismatch: true,
        storageAvailable: true,
        warning: 'Tab session draft used an outdated schema and was safely reset.',
        durationMs: performance.now() - start,
      };
    }

    const state: SessionCatalogueState = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      searchDraft: sanitizeStoredText(parsed.searchDraft, BOUNDS.MAX_QUERY_LENGTH),
      currentPage: validatePositivePage(parsed.currentPage),
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };

    return {
      state,
      recoveredFromCorruption: false,
      versionMismatch: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  } catch {
    return {
      state: createDefaultSessionState(),
      recoveredFromCorruption: true,
      versionMismatch: false,
      storageAvailable: true,
      warning: 'Corrupted tab session draft was detected and safely reset.',
      durationMs: performance.now() - start,
    };
  }
}

export function saveSessionState(
  state: SessionCatalogueState,
  storageOverride?: SafeStorageLike | null
): StorageSaveResult {
  const start = performance.now();
  const storage =
    storageOverride === undefined ? getBrowserStorage('session') : storageOverride;

  if (!storage) {
    return {
      ok: false,
      quotaExceeded: false,
      storageAvailable: false,
      warning: 'Tab session storage is unavailable; keeping state in memory.',
      durationMs: performance.now() - start,
    };
  }

  const payload: SessionCatalogueState = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    searchDraft: sanitizeStoredText(state.searchDraft, BOUNDS.MAX_QUERY_LENGTH),
    currentPage: validatePositivePage(state.currentPage),
    updatedAt: Date.now(),
  };

  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    return {
      ok: true,
      quotaExceeded: false,
      storageAvailable: true,
      warning: null,
      durationMs: performance.now() - start,
    };
  } catch (error) {
    const quota = isQuotaError(error);
    return {
      ok: false,
      quotaExceeded: quota,
      storageAvailable: !quota ? false : true,
      warning: quota
        ? 'Tab session storage quota exceeded; draft state remains active in memory.'
        : 'Unable to save tab session state; draft state remains active in memory.',
      durationMs: performance.now() - start,
    };
  }
}

export function clearPersistedStates(
  localOverride?: SafeStorageLike | null,
  sessionOverride?: SafeStorageLike | null
): void {
  const local = localOverride === undefined ? getBrowserStorage('local') : localOverride;
  const session =
    sessionOverride === undefined ? getBrowserStorage('session') : sessionOverride;
  try {
    local?.removeItem(DURABLE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
  try {
    session?.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
