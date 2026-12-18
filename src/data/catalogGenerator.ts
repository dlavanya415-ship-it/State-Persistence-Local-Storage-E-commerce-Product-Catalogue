import type {
  CategoryFilter,
  Product,
  ProductCategory,
  SortOrder,
} from '../types/catalogue';
import {BOUNDS, PRODUCT_CATEGORIES} from '../validation/inputValidation';

const MATERIALS_BY_CATEGORY: Record<ProductCategory, readonly string[]> = {
  Lighting: [
    'Anodized Aluminum',
    'Spun Brass',
    'Opaline Glass',
    'Milled Steel',
    'Travertine Base',
  ],
  Audio: [
    'Brushed Aluminum',
    'American Walnut',
    'Damped Steel',
    'Acoustic Felt',
    'Machined Copper',
  ],
  Furniture: [
    'Solid White Oak',
    'Honed Travertine',
    'Powder-Coated Steel',
    'Smoked Ash',
    'Saddle Leather',
  ],
  Ceramics: [
    'Raw Stoneware',
    'Matte Porcelain',
    'Kiln-Fired Clay',
    'Basalt Glaze',
    'Speckled Chamotte',
  ],
  Instruments: [
    'Solid Brass',
    'Hard-Coat Titanium',
    'Bead-Blasted Steel',
    'Sapphire Crystal',
    'Carbon Composite',
  ],
};

const FINISHES: readonly string[] = [
  'Brushed Graphite',
  'Warm Chalk',
  'Raw Travertine',
  'Satin Nickel',
  'Matte Obsidian',
  'Natural Oiled',
  'Muted Slate',
  'Patinated Bronze',
];

const NOUNS_BY_CATEGORY: Record<ProductCategory, readonly string[]> = {
  Lighting: [
    'Cantilever Task Lamp',
    'Linear Pendant Luminaire',
    'Diffused Wall Sconce',
    'Weighted Table Light',
    'Architectural Floor Arc',
    'Precision Spot Fixture',
  ],
  Audio: [
    'Nearfield Studio Monitor',
    'Discrete Phono Preamp',
    'Reference Open Headphones',
    'Isolated Turntable Plinth',
    'Balanced DAC Console',
    'Acoustic Diffuser Panel',
  ],
  Furniture: [
    'Low-Slung Lounge Chair',
    'Monolith Side Table',
    'Modular Shelving Bay',
    'Trestle Drafting Desk',
    'Sculpted Gallery Bench',
    'Stacking Studio Stool',
  ],
  Ceramics: [
    'Tapered Pouring Carafe',
    'Thick-Walled Espresso Pair',
    'Fluted Serving Vessel',
    'Architectural Fruit Bowl',
    'Wheel-Thrown Tea Pitcher',
    'Kiln-Stamped Storage Jar',
  ],
  Instruments: [
    'Mechanical Interval Timer',
    'Vernier Studio Caliper',
    'Tactile Desk Control Deck',
    'Weighted Draftsman Rule',
    'Barometric Desk Gauge',
    'Precision Spring Scale',
  ],
};

const SERIES_PREFIXES: readonly string[] = [
  'Soren',
  'Kanso',
  'Vesper',
  'Nordic',
  'Monolith',
  'Atelier',
  'Aalto',
  'Bauer',
  'Tecton',
  'Datum',
  'Caliber',
  'Kuro',
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CatalogGenerationResult {
  products: Product[];
  generationMs: number;
}

/**
 * Deterministically generates bounded product records (default 20,000)
 * and measures exact generation latency using performance.now().
 */
export function generateCatalogue(
  requestedCount: number = BOUNDS.DEFAULT_RECORD_COUNT
): CatalogGenerationResult {
  const safeCount = Math.max(
    BOUNDS.MIN_RECORD_COUNT,
    Math.min(BOUNDS.MAX_RECORD_COUNT, Math.floor(requestedCount))
  );

  const start = performance.now();
  const rand = createSeededRandom(20261217);
  const products: Product[] = new Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const index = i + 1;
    const category = PRODUCT_CATEGORIES[i % PRODUCT_CATEGORIES.length];
    const materials = MATERIALS_BY_CATEGORY[category];
    const nouns = NOUNS_BY_CATEGORY[category];

    const series = SERIES_PREFIXES[Math.floor(rand() * SERIES_PREFIXES.length)];
    const noun = nouns[Math.floor(rand() * nouns.length)];
    const material = materials[Math.floor(rand() * materials.length)];
    const finish = FINISHES[Math.floor(rand() * FINISHES.length)];
    const editionNumber = 100 + (i % 900);

    const basePrice =
      category === 'Furniture'
        ? 420
        : category === 'Audio'
          ? 340
          : category === 'Lighting'
            ? 210
            : category === 'Instruments'
              ? 160
              : 65;

    const price = Number((basePrice + rand() * basePrice * 2.4).toFixed(2));
    const rating = Number((3.8 + rand() * 1.2).toFixed(1));
    const stock = Math.floor(rand() * 48);
    const year = 2022 + (i % 5);
    const featured = i < 120 || rand() < 0.08;

    const paddedId = String(index).padStart(5, '0');
    const categoryCode = category.slice(0, 3).toUpperCase();

    products[i] = {
      id: `PRD-${paddedId}`,
      sku: `MA-${categoryCode}-${paddedId}`,
      name: `${series} ${noun} No. ${editionNumber}`,
      category,
      material,
      finish,
      price,
      rating: Math.min(5.0, rating),
      stock,
      year,
      description: `Small-batch ${material.toLowerCase()} piece finished in ${finish.toLowerCase()}, calibrated for architectural workspaces and daily tactile utility.`,
      featured,
    };
  }

  return {
    products,
    generationMs: performance.now() - start,
  };
}

export interface CatalogueQueryOptions {
  category: CategoryFilter;
  searchQuery: string;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
  bookmarkedOnly?: boolean;
  bookmarkedSet?: ReadonlySet<string>;
}

export interface CatalogueQueryResult {
  items: Product[];
  totalFiltered: number;
  totalPages: number;
  clampedPage: number;
  filterSortMs: number;
  paginationMs: number;
}

export function queryCatalogue(
  products: readonly Product[],
  options: CatalogueQueryOptions
): CatalogueQueryResult {
  const filterStart = performance.now();
  const normalizedQuery = options.searchQuery.trim().toLowerCase();
  const hasQuery = normalizedQuery.length > 0;
  const useCategory = options.category !== 'All';
  const useBookmarks = Boolean(options.bookmarkedOnly);
  const bookmarkedSet = options.bookmarkedSet;

  const filtered: Product[] = [];
  for (let i = 0; i < products.length; i++) {
    const item = products[i];
    if (useBookmarks && (!bookmarkedSet || !bookmarkedSet.has(item.id))) {
      continue;
    }
    if (useCategory && item.category !== options.category) {
      continue;
    }
    if (hasQuery) {
      const matched =
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.sku.toLowerCase().includes(normalizedQuery) ||
        item.material.toLowerCase().includes(normalizedQuery) ||
        item.finish.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery);
      if (!matched) {
        continue;
      }
    }
    filtered.push(item);
  }

  switch (options.sortOrder) {
    case 'price-asc':
      filtered.sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
      break;
    case 'price-desc':
      filtered.sort((a, b) => b.price - a.price || a.id.localeCompare(b.id));
      break;
    case 'rating-desc':
      filtered.sort((a, b) => b.rating - a.rating || b.price - a.price);
      break;
    case 'name-asc':
      filtered.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      break;
    case 'featured':
    default:
      filtered.sort((a, b) => {
        if (a.featured !== b.featured) {
          return a.featured ? -1 : 1;
        }
        return a.id.localeCompare(b.id);
      });
      break;
  }

  const filterSortMs = performance.now() - filterStart;

  const pageStart = performance.now();
  const safePageSize = Math.max(
    BOUNDS.MIN_PAGE_SIZE,
    Math.min(BOUNDS.MAX_PAGE_SIZE, Math.floor(options.pageSize))
  );
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / safePageSize));
  const clampedPage = Math.max(1, Math.min(totalPages, Math.floor(options.page || 1)));
  const sliceStart = (clampedPage - 1) * safePageSize;
  const items = filtered.slice(sliceStart, sliceStart + safePageSize);
  const paginationMs = performance.now() - pageStart;

  return {
    items,
    totalFiltered,
    totalPages,
    clampedPage,
    filterSortMs,
    paginationMs,
  };
}
