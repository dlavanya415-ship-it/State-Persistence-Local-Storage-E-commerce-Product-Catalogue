import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BenchmarksModal} from './components/BenchmarksModal';
import {
  CATEGORY_IMAGES,
  ProductCardVisual,
  StudioImage,
} from './components/ProductArtwork';
import {ProductDetailModal} from './components/ProductDetailModal';
import {SavedDrawer} from './components/SavedDrawer';
import {resolveAppConfig, type EnvSource} from './config/env';
import {generateCatalogue, queryCatalogue} from './data/catalogGenerator';
import {
  clearPersistedStates,
  createDefaultDurableState,
  createDefaultSessionState,
  loadDurableState,
  loadSessionState,
  saveDurableState,
  saveSessionState,
  type SafeStorageLike,
} from './storage/persistence';
import type {
  BenchmarkMetrics,
  CategoryFilter,
  DurableCatalogueState,
  Product,
  ProductCategory,
  SessionCatalogueState,
  SortOrder,
} from './types/catalogue';
import {
  BOUNDS,
  CATEGORY_FILTERS,
  validateSearchInput,
} from './validation/inputValidation';

const SPOTLIGHT_COLLECTIONS: readonly {
  category: ProductCategory;
  subtitle: string;
  image: string;
}[] = [
  {
    category: 'Lighting',
    subtitle: 'Cantilevered aluminum & brass luminaires',
    image:
      CATEGORY_IMAGES.Lighting ??
      '/src/assets/images/product_studio_lighting_1797574141016.jpg',
  },
  {
    category: 'Audio',
    subtitle: 'Nearfield monitors & walnut enclosures',
    image:
      CATEGORY_IMAGES.Audio ??
      '/src/assets/images/product_studio_audio_1797574141257.jpg',
  },
  {
    category: 'Ceramics',
    subtitle: 'Wheel-thrown stoneware & matte glazes',
    image:
      CATEGORY_IMAGES.Ceramics ??
      '/src/assets/images/product_studio_ceramics_1797574141214.jpg',
  },
  {
    category: 'Instruments',
    subtitle: 'Machined brass timers & studio calipers',
    image:
      CATEGORY_IMAGES.Instruments ??
      '/src/assets/images/product_studio_instruments_1797574142115.jpg',
  },
];

export interface AppProps {
  envOverride?: EnvSource;
  localStorageOverride?: SafeStorageLike | null;
  sessionStorageOverride?: SafeStorageLike | null;
}

export default function App({
  envOverride,
  localStorageOverride,
  sessionStorageOverride,
}: AppProps = {}) {
  const config = useMemo(() => resolveAppConfig(envOverride), [envOverride]);

  const catalogData = useMemo(
    () => generateCatalogue(config.recordCount),
    [config.recordCount]
  );

  const initialDurableLoad = useMemo(
    () => loadDurableState(localStorageOverride, config.maxBookmarks),
    [localStorageOverride, config.maxBookmarks]
  );

  const initialSessionLoad = useMemo(
    () => loadSessionState(sessionStorageOverride),
    [sessionStorageOverride]
  );

  const [durableState, setDurableState] = useState<DurableCatalogueState>(
    () => initialDurableLoad.state
  );
  const [sessionState, setSessionState] = useState<SessionCatalogueState>(
    () => initialSessionLoad.state
  );

  const [durableSaveMs, setDurableSaveMs] = useState<number>(0);
  const [sessionSaveMs, setSessionSaveMs] = useState<number>(0);
  const [storageMode, setStorageMode] = useState<'persistent' | 'memory-fallback'>(
    initialDurableLoad.storageAvailable && initialSessionLoad.storageAvailable
      ? 'persistent'
      : 'memory-fallback'
  );

  const [systemNotice, setSystemNotice] = useState<string | null>(() => {
    const firstWarning =
      initialDurableLoad.warning ??
      initialSessionLoad.warning ??
      config.configWarnings[0] ??
      null;
    return firstWarning;
  });

  const [inputWarning, setInputWarning] = useState<string | null>(null);
  const [bookmarkedOnly, setBookmarkedOnly] = useState<boolean>(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState<boolean>(false);
  const [benchmarksOpen, setBenchmarksOpen] = useState<boolean>(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  const isFirstDurableSync = useRef(true);
  const isFirstSessionSync = useRef(true);
  const catalogueRef = useRef<HTMLElement | null>(null);

  // Sync durable state changes to localStorage
  useEffect(() => {
    if (isFirstDurableSync.current) {
      isFirstDurableSync.current = false;
      return;
    }
    const res = saveDurableState(
      durableState,
      localStorageOverride,
      config.maxBookmarks
    );
    setDurableSaveMs(res.durationMs);
    if (!res.ok) {
      setStorageMode('memory-fallback');
      if (res.warning) {
        setSystemNotice(res.warning);
      }
    }
  }, [durableState, localStorageOverride, config.maxBookmarks]);

  // Sync per-tab transient state changes to sessionStorage
  useEffect(() => {
    if (isFirstSessionSync.current) {
      isFirstSessionSync.current = false;
      return;
    }
    const res = saveSessionState(sessionState, sessionStorageOverride);
    setSessionSaveMs(res.durationMs);
    if (!res.ok) {
      setStorageMode('memory-fallback');
      if (res.warning) {
        setSystemNotice(res.warning);
      }
    }
  }, [sessionState, sessionStorageOverride]);

  const bookmarkedSet = useMemo(
    () => new Set(durableState.bookmarkedIds),
    [durableState.bookmarkedIds]
  );

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const product of catalogData.products) {
      map.set(product.id, product);
    }
    return map;
  }, [catalogData.products]);

  const bookmarkedProducts = useMemo(() => {
    const list: Product[] = [];
    for (const id of durableState.bookmarkedIds) {
      const found = productById.get(id);
      if (found) {
        list.push(found);
      }
    }
    return list;
  }, [durableState.bookmarkedIds, productById]);

  const queryResult = useMemo(
    () =>
      queryCatalogue(catalogData.products, {
        category: durableState.selectedCategory,
        searchQuery: sessionState.searchDraft,
        sortOrder: durableState.sortOrder,
        page: sessionState.currentPage,
        pageSize: config.pageSize,
        bookmarkedOnly,
        bookmarkedSet,
      }),
    [
      catalogData.products,
      durableState.selectedCategory,
      sessionState.searchDraft,
      durableState.sortOrder,
      sessionState.currentPage,
      config.pageSize,
      bookmarkedOnly,
      bookmarkedSet,
    ]
  );

  // Clamp currentPage safely when filters shrink totalPages
  useEffect(() => {
    if (queryResult.clampedPage !== sessionState.currentPage) {
      setSessionState((prev) => ({
        ...prev,
        currentPage: queryResult.clampedPage,
        updatedAt: Date.now(),
      }));
    }
  }, [queryResult.clampedPage, sessionState.currentPage]);

  const metrics: BenchmarkMetrics = useMemo(
    () => ({
      generationMs: catalogData.generationMs,
      filterSortMs: queryResult.filterSortMs,
      paginationMs: queryResult.paginationMs,
      durableLoadMs: initialDurableLoad.durationMs,
      durableSaveMs,
      sessionLoadMs: initialSessionLoad.durationMs,
      sessionSaveMs,
      totalRecords: catalogData.products.length,
      filteredRecords: queryResult.totalFiltered,
    }),
    [
      catalogData.generationMs,
      catalogData.products.length,
      queryResult.filterSortMs,
      queryResult.paginationMs,
      queryResult.totalFiltered,
      initialDurableLoad.durationMs,
      durableSaveMs,
      initialSessionLoad.durationMs,
      sessionSaveMs,
    ]
  );

  const handleSearchChange = useCallback((rawValue: string) => {
    const check = validateSearchInput(rawValue);
    if (!check.valid) {
      setInputWarning(check.rejectedReason);
    } else {
      setInputWarning(null);
    }
    setSessionState((prev) => ({
      ...prev,
      searchDraft: check.value,
      currentPage: 1,
      updatedAt: Date.now(),
    }));
  }, []);

  const handleCategoryChange = useCallback((category: CategoryFilter) => {
    setDurableState((prev) => ({
      ...prev,
      selectedCategory: category,
      updatedAt: Date.now(),
    }));
    setSessionState((prev) => ({
      ...prev,
      currentPage: 1,
      updatedAt: Date.now(),
    }));
  }, []);

  const handleSortChange = useCallback((sortOrder: SortOrder) => {
    setDurableState((prev) => ({
      ...prev,
      sortOrder,
      updatedAt: Date.now(),
    }));
    setSessionState((prev) => ({
      ...prev,
      currentPage: 1,
      updatedAt: Date.now(),
    }));
  }, []);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(queryResult.totalPages, nextPage));
      setSessionState((prev) => ({
        ...prev,
        currentPage: clamped,
        updatedAt: Date.now(),
      }));
    },
    [queryResult.totalPages]
  );

  const handleToggleBookmark = useCallback(
    (productId: string) => {
      setDurableState((prev) => {
        const exists = prev.bookmarkedIds.includes(productId);
        if (exists) {
          return {
            ...prev,
            bookmarkedIds: prev.bookmarkedIds.filter((id) => id !== productId),
            updatedAt: Date.now(),
          };
        }
        if (prev.bookmarkedIds.length >= config.maxBookmarks) {
          setSystemNotice(
            `Bookmark limit reached (${config.maxBookmarks} items). Remove an item before saving another.`
          );
          return prev;
        }
        return {
          ...prev,
          bookmarkedIds: [productId, ...prev.bookmarkedIds],
          updatedAt: Date.now(),
        };
      });
    },
    [config.maxBookmarks]
  );

  const handleClearBookmarks = useCallback(() => {
    setDurableState((prev) => ({
      ...prev,
      bookmarkedIds: [],
      updatedAt: Date.now(),
    }));
    setBookmarkedOnly(false);
  }, []);

  const handleResetFilters = useCallback(() => {
    setInputWarning(null);
    setBookmarkedOnly(false);
    setDurableState((prev) => ({
      ...prev,
      selectedCategory: 'All',
      sortOrder: 'featured',
      updatedAt: Date.now(),
    }));
    setSessionState((prev) => ({
      ...prev,
      searchDraft: '',
      currentPage: 1,
      updatedAt: Date.now(),
    }));
  }, []);

  const handleResetAllStorage = useCallback(() => {
    clearPersistedStates(localStorageOverride, sessionStorageOverride);
    setDurableState(createDefaultDurableState());
    setSessionState(createDefaultSessionState());
    setBookmarkedOnly(false);
    setInputWarning(null);
    setSystemNotice('Saved preferences and tab state were cleared.');
  }, [localStorageOverride, sessionStorageOverride]);

  const scrollToCatalogue = useCallback(() => {
    catalogueRef.current?.scrollIntoView({behavior: 'smooth'});
  }, []);

  const startIndex =
    queryResult.totalFiltered === 0
      ? 0
      : (queryResult.clampedPage - 1) * config.pageSize + 1;
  const endIndex = Math.min(
    queryResult.totalFiltered,
    queryResult.clampedPage * config.pageSize
  );

  return (
    <div id="top" className="min-h-screen bg-[#FAFAFA] text-[#18181B] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
          >
            {config.appName}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600"
          >
            <a
              href="#catalogue"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Catalogue
            </a>
            <a
              href="#collections"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Collections
            </a>
            <a
              href="#architecture"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <button
              type="button"
              onClick={() => setBenchmarksOpen(true)}
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Benchmarks
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({durableState.bookmarkedIds.length})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Storefront Hero */}
        <section className="border-b border-zinc-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">
                  Architectural Objects & Studio Goods
                </p>
                <h1 className="mt-4 font-display text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.08] [text-wrap:balance]">
                  Precision objects for quiet workspaces.
                </h1>
                <p className="mt-5 text-base leading-relaxed text-zinc-600 max-w-md">
                  Browse {catalogData.products.length.toLocaleString()} indexed
                  editions across studio lighting, acoustic hardware, solid oak
                  furniture, ceramics, and brass instruments.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToCatalogue}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Browse Catalogue</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBenchmarksOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 bg-zinc-100 rounded-lg hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect Performance
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/9] lg:h-full w-full bg-[#F4F4F5] rounded-xl overflow-hidden border border-zinc-200">
                <StudioImage
                  src="/src/assets/images/hero_atelier_showcase_1797574139763.jpg"
                  alt="Solid oak studio desk with brushed aluminum task lamp and stoneware vessel"
                  category="Furniture"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Curated Category Spotlights */}
        <section id="collections" className="border-b border-zinc-200 bg-[#FAFAFA]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-zinc-900">
                  Studio Collections
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Select a department to filter the full catalogue.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {SPOTLIGHT_COLLECTIONS.map((col) => {
                const isSelected = durableState.selectedCategory === col.category;
                return (
                  <button
                    key={col.category}
                    type="button"
                    onClick={() => {
                      handleCategoryChange(col.category);
                      scrollToCatalogue();
                    }}
                    className={`group text-left bg-white border rounded-xl overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#F4F4F5] overflow-hidden">
                      <StudioImage
                        src={col.image}
                        alt={`${col.category} collection`}
                        category={col.category}
                        className="transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div className="p-4">
                      <div className="text-sm font-semibold text-zinc-900">
                        {col.category}
                      </div>
                      <div className="mt-1 text-xs text-zinc-500 leading-snug">
                        {col.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Full 20,000-Record Catalogue Section */}
        <section
          id="catalogue"
          ref={catalogueRef}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
            <div>
              <h2 className="font-display text-2xl font-semibold text-zinc-900">
                Complete Catalogue
              </h2>
              <p className="mt-1 text-sm text-zinc-600 font-mono tabular-nums">
                Showing {startIndex.toLocaleString()}–{endIndex.toLocaleString()} of{' '}
                {queryResult.totalFiltered.toLocaleString()} matching editions (
                {queryResult.filterSortMs.toFixed(2)} ms)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                aria-pressed={bookmarkedOnly}
                onClick={() => {
                  setBookmarkedOnly((prev) => !prev);
                  handlePageChange(1);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bookmarkedOnly
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved Only ({durableState.bookmarkedIds.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setBenchmarksOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Timings & Storage</span>
              </button>
            </div>
          </div>

          {/* Non-leaking storage/config/limit notice */}
          {systemNotice && (
            <div
              role="status"
              className="mt-5 px-4 py-3 bg-amber-50/70 border border-amber-200 rounded-lg flex items-center justify-between gap-4 text-sm text-amber-900"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{systemNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setSystemNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 text-amber-700 hover:text-amber-950 rounded transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 max-w-md">
              <label htmlFor="catalogue-search" className="sr-only">
                Search products by name, SKU, material, or finish
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="catalogue-search"
                  type="text"
                  value={sessionState.searchDraft}
                  maxLength={BOUNDS.MAX_QUERY_LENGTH + 4}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search 20,000 SKUs, materials, finishes..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
                {sessionState.searchDraft.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => handleSearchChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 rounded cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {inputWarning && (
                <p role="alert" className="mt-1.5 text-xs text-red-700">
                  {inputWarning}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Category Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Filter by category"
                className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto max-w-full"
              >
                {CATEGORY_FILTERS.map((cat) => {
                  const active = durableState.selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleCategoryChange(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Sort Order Select */}
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="catalogue-sort" className="text-xs text-zinc-500">
                  Sort
                </label>
                <select
                  id="catalogue-sort"
                  value={durableState.sortOrder}
                  onChange={(e) => handleSortChange(e.target.value as SortOrder)}
                  className="px-3 py-2 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating-desc">Highest Rated</option>
                  <option value="name-asc">Name: A to Z</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3-Column Product Grid */}
          {queryResult.items.length === 0 ? (
            <div className="mt-10 bg-white border border-zinc-200 rounded-xl p-12 text-center">
              <h3 className="font-display text-lg font-semibold text-zinc-900">
                No matching products found
              </h3>
              <p className="mt-2 text-sm text-zinc-600 max-w-md mx-auto">
                Adjust your search draft, category selection, or saved-only filter
                to view available editions.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {queryResult.items.map((product) => {
                const isSaved = bookmarkedSet.has(product.id);
                return (
                  <article
                    key={product.id}
                    className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedProduct(product)}
                      className="text-left block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] cursor-pointer"
                    >
                      <ProductCardVisual
                        category={product.category}
                        finish={product.finish}
                        sku={product.sku}
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                          <span className="truncate">
                            {product.category} · {product.material}
                          </span>
                          <span className="font-mono tabular-nums shrink-0">
                            {product.stock > 0 ? 'In Stock' : 'Made to Order'}
                          </span>
                        </div>

                        <h3 className="mt-2 text-base font-semibold text-zinc-900 leading-snug">
                          <button
                            type="button"
                            onClick={() => setInspectedProduct(product)}
                            className="text-left hover:text-[#1D4ED8] transition-colors cursor-pointer"
                          >
                            {product.name}
                          </button>
                        </h3>
                      </div>

                      <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-mono tabular-nums font-semibold text-zinc-900">
                          ${product.price.toFixed(2)}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectedProduct(product)}
                            className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 rounded-lg hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            aria-pressed={isSaved}
                            aria-label={
                              isSaved
                                ? `Remove ${product.name} from saved items`
                                : `Save ${product.name} to shortlist`
                            }
                            onClick={() => handleToggleBookmark(product.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isSaved
                                ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                                : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
                            }`}
                          >
                            <Bookmark
                              className="w-3.5 h-3.5"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                            <span>{isSaved ? 'Saved' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination Bar */}
          <div className="mt-10 pt-6 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-zinc-500 font-mono tabular-nums">
              Page {queryResult.clampedPage.toLocaleString()} of{' '}
              {queryResult.totalPages.toLocaleString()}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={queryResult.clampedPage <= 1}
                onClick={() => handlePageChange(queryResult.clampedPage - 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={queryResult.clampedPage >= queryResult.totalPages}
                onClick={() => handlePageChange(queryResult.clampedPage + 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Architecture & Persistence Split Overview */}
        <section
          id="architecture"
          className="border-t border-zinc-200 bg-white py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-10">
            <div>
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Durable vs. Per-Tab State Persistence
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Saved product bookmarks, active department filters, and sort
                preferences live in versioned <code className="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded">localStorage</code>{' '}
                so your shortlist survives browser restarts. Active search drafts
                and pagination position stay scoped to the current tab via{' '}
                <code className="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded">sessionStorage</code>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="font-semibold text-zinc-900">Input Safeguards</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  Control characters, line breaks, and HTML angle brackets are
                  strictly rejected before reaching filter state or web storage.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900">Graceful Fallback</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  Corrupted JSON payloads, outdated schema versions, or quota
                  limits automatically recover to bounded in-memory defaults.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-[#FAFAFA] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span>
            {config.appName} — {catalogData.products.length.toLocaleString()}-Record
            Catalogue
          </span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setBenchmarksOpen(true)}
              className="hover:text-zinc-900 transition-colors cursor-pointer"
            >
              Performance Benchmarks
            </button>
            <button
              type="button"
              onClick={handleResetAllStorage}
              className="hover:text-zinc-900 transition-colors cursor-pointer"
            >
              Reset Local State
            </button>
          </div>
        </div>
      </footer>

      <SavedDrawer
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        bookmarkedProducts={bookmarkedProducts}
        maxBookmarks={config.maxBookmarks}
        onRemoveBookmark={handleToggleBookmark}
        onClearAll={handleClearBookmarks}
        onInspectProduct={(product) => setInspectedProduct(product)}
      />

      <ProductDetailModal
        product={inspectedProduct}
        isBookmarked={
          inspectedProduct ? bookmarkedSet.has(inspectedProduct.id) : false
        }
        onToggleBookmark={handleToggleBookmark}
        onClose={() => setInspectedProduct(null)}
      />

      <BenchmarksModal
        open={benchmarksOpen}
        onClose={() => setBenchmarksOpen(false)}
        metrics={metrics}
        config={config}
        storageMode={storageMode}
        bookmarkCount={durableState.bookmarkedIds.length}
        onResetStorage={handleResetAllStorage}
      />
    </div>
  );
}
