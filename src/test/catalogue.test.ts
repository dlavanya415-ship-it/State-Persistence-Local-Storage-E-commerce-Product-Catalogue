import {describe, expect, it} from 'vitest';
import {resolveAppConfig} from '../config/env';
import {generateCatalogue, queryCatalogue} from '../data/catalogGenerator';
import {
  DURABLE_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
  clearPersistedStates,
  loadDurableState,
  loadSessionState,
  saveDurableState,
  saveSessionState,
  type SafeStorageLike,
} from '../storage/persistence';
import {BOUNDS, validateSearchInput} from '../validation/inputValidation';

function createMemoryStorage(): SafeStorageLike & {store: Map<string, string>} {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('State persistence round-trip and fault tolerance', () => {
  it('persists and restores durable state in localStorage and transient state in sessionStorage', () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();

    const saveD = saveDurableState(
      {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        bookmarkedIds: ['PRD-00001', 'PRD-00245'],
        selectedCategory: 'Lighting',
        sortOrder: 'price-asc',
        updatedAt: 1000,
      },
      local
    );
    expect(saveD.ok).toBe(true);

    const saveS = saveSessionState(
      {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        searchDraft: 'anodized',
        currentPage: 4,
        updatedAt: 1000,
      },
      session
    );
    expect(saveS.ok).toBe(true);

    const loadedD = loadDurableState(local);
    expect(loadedD.recoveredFromCorruption).toBe(false);
    expect(loadedD.state.bookmarkedIds).toEqual(['PRD-00001', 'PRD-00245']);
    expect(loadedD.state.selectedCategory).toBe('Lighting');
    expect(loadedD.state.sortOrder).toBe('price-asc');

    const loadedS = loadSessionState(session);
    expect(loadedS.recoveredFromCorruption).toBe(false);
    expect(loadedS.state.searchDraft).toBe('anodized');
    expect(loadedS.state.currentPage).toBe(4);

    clearPersistedStates(local, session);
    expect(local.store.size).toBe(0);
    expect(session.store.size).toBe(0);
  });

  it('recovers gracefully from corrupted JSON in both localStorage and sessionStorage', () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem(DURABLE_STORAGE_KEY, '{corrupted_json: [1, 2');
    session.setItem(SESSION_STORAGE_KEY, 'not-valid-json<<<');

    const loadedD = loadDurableState(local);
    expect(loadedD.recoveredFromCorruption).toBe(true);
    expect(loadedD.state.bookmarkedIds).toEqual([]);
    expect(loadedD.state.selectedCategory).toBe('All');
    expect(loadedD.warning).toBeTruthy();

    const loadedS = loadSessionState(session);
    expect(loadedS.recoveredFromCorruption).toBe(true);
    expect(loadedS.state.searchDraft).toBe('');
    expect(loadedS.state.currentPage).toBe(1);
    expect(loadedS.warning).toBeTruthy();
  });

  it('resets safely when schemaVersion mismatches', () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem(
      DURABLE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 99,
        bookmarkedIds: ['PRD-00001'],
        selectedCategory: 'Audio',
        sortOrder: 'price-desc',
      })
    );
    session.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 0,
        searchDraft: 'walnut',
        currentPage: 8,
      })
    );

    const loadedD = loadDurableState(local);
    expect(loadedD.versionMismatch).toBe(true);
    expect(loadedD.state.bookmarkedIds).toEqual([]);
    expect(loadedD.state.selectedCategory).toBe('All');

    const loadedS = loadSessionState(session);
    expect(loadedS.versionMismatch).toBe(true);
    expect(loadedS.state.searchDraft).toBe('');
    expect(loadedS.state.currentPage).toBe(1);
  });

  it('handles QuotaExceededError and unavailable storage without throwing', () => {
    const quotaStorage: SafeStorageLike = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('Storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };

    const saveD = saveDurableState(
      {
        schemaVersion: 1,
        bookmarkedIds: ['PRD-00001'],
        selectedCategory: 'All',
        sortOrder: 'featured',
        updatedAt: Date.now(),
      },
      quotaStorage
    );
    expect(saveD.ok).toBe(false);
    expect(saveD.quotaExceeded).toBe(true);
    expect(saveD.warning).toBeTruthy();

    const saveS = saveSessionState(
      {
        schemaVersion: 1,
        searchDraft: 'lamp',
        currentPage: 2,
        updatedAt: Date.now(),
      },
      quotaStorage
    );
    expect(saveS.ok).toBe(false);
    expect(saveS.quotaExceeded).toBe(true);

    const disabledLoad = loadDurableState(null);
    expect(disabledLoad.storageAvailable).toBe(false);
    expect(disabledLoad.state.bookmarkedIds).toEqual([]);
  });
});

describe('20,000-record scale, query performance, filtering, sorting, and pagination', () => {
  it('generates, filters, sorts, and paginates 20,000 product records with measured timings', () => {
    const {products, generationMs} = generateCatalogue(20_000);
    expect(products).toHaveLength(20_000);
    expect(products[0].id).toBe('PRD-00001');
    expect(products[19_999].id).toBe('PRD-20000');
    expect(generationMs).toBeGreaterThanOrEqual(0);
    expect(generationMs).toBeLessThan(2000);

    const ascResult = queryCatalogue(products, {
      category: 'Audio',
      searchQuery: 'walnut',
      sortOrder: 'price-asc',
      page: 1,
      pageSize: 24,
    });

    expect(ascResult.totalFiltered).toBeGreaterThan(0);
    expect(ascResult.items.length).toBeLessThanOrEqual(24);
    expect(ascResult.filterSortMs).toBeGreaterThanOrEqual(0);
    expect(ascResult.paginationMs).toBeGreaterThanOrEqual(0);

    for (let i = 1; i < ascResult.items.length; i++) {
      expect(ascResult.items[i].category).toBe('Audio');
      expect(ascResult.items[i].price).toBeGreaterThanOrEqual(
        ascResult.items[i - 1].price
      );
    }

    // Out-of-range page clamps safely to totalPages
    const clampedResult = queryCatalogue(products, {
      category: 'Lighting',
      searchQuery: '',
      sortOrder: 'price-desc',
      page: 999_999,
      pageSize: 24,
    });
    expect(clampedResult.clampedPage).toBe(clampedResult.totalPages);
    expect(clampedResult.items.length).toBeGreaterThan(0);
  });
});

describe('Input validation & externalized bounds security checks', () => {
  it('rejects CR/LF, control characters, and HTML angle brackets in search input', () => {
    const crlf = validateSearchInput('lamp\r\ninjected');
    expect(crlf.valid).toBe(false);
    expect(crlf.value).toBe('lampinjected');
    expect(crlf.rejectedReason).toContain('Line breaks');

    const ctrl = validateSearchInput('timer\x00\x07');
    expect(ctrl.valid).toBe(false);
    expect(ctrl.value).toBe('timer');

    const html = validateSearchInput('<script>alert(1)</script>');
    expect(html.valid).toBe(false);
    expect(html.value).toBe('scriptalert(1)/script');
    expect(html.rejectedReason).toContain('Angle brackets');

    const overLen = validateSearchInput('a'.repeat(BOUNDS.MAX_QUERY_LENGTH + 20));
    expect(overLen.valid).toBe(false);
    expect(overLen.value).toHaveLength(BOUNDS.MAX_QUERY_LENGTH);

    const valid = validateSearchInput('Solid Brass Timer');
    expect(valid.valid).toBe(true);
    expect(valid.value).toBe('Solid Brass Timer');
    expect(valid.rejectedReason).toBeNull();
  });

  it('strips invalid IDs and enforces bookmark upper bounds during persistence', () => {
    const local = createMemoryStorage();
    local.setItem(
      DURABLE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        bookmarkedIds: [
          'PRD-00001',
          '<script>',
          'PRD-00002\n',
          'PRD-00003',
          'PRD-00004',
        ],
        selectedCategory: 'InvalidCat',
        sortOrder: 'invalid-sort',
      })
    );

    const loaded = loadDurableState(local, 2);
    expect(loaded.state.bookmarkedIds).toEqual(['PRD-00001', 'PRD-00003']);
    expect(loaded.state.selectedCategory).toBe('All');
    expect(loaded.state.sortOrder).toBe('featured');
  });

  it('clamps out-of-range externalized environment settings and sanitizes appName', () => {
    const config = resolveAppConfig({
      VITE_APP_NAME: 'Atelier <Admin>\n',
      VITE_RECORD_COUNT: '9999999',
      VITE_PAGE_SIZE: '2',
      VITE_MAX_BOOKMARKS: '-5',
      VITE_DEV_PORT: '80',
    });

    expect(config.appName).toBe('Atelier Admin');
    expect(config.recordCount).toBe(BOUNDS.MAX_RECORD_COUNT);
    expect(config.pageSize).toBe(BOUNDS.MIN_PAGE_SIZE);
    expect(config.maxBookmarks).toBe(BOUNDS.MIN_BOOKMARKS);
    expect(config.devPort).toBe(BOUNDS.MIN_PORT);
    expect(config.configWarnings.length).toBe(5);
  });
});
