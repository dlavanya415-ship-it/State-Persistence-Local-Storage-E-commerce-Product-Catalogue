export type ProductCategory =
  | 'Lighting'
  | 'Audio'
  | 'Furniture'
  | 'Ceramics'
  | 'Instruments';

export type CategoryFilter = 'All' | ProductCategory;

export type SortOrder =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'rating-desc'
  | 'name-asc';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  material: string;
  finish: string;
  price: number;
  rating: number;
  stock: number;
  year: number;
  description: string;
  featured: boolean;
}

export interface DurableCatalogueState {
  schemaVersion: number;
  bookmarkedIds: string[];
  selectedCategory: CategoryFilter;
  sortOrder: SortOrder;
  updatedAt: number;
}

export interface SessionCatalogueState {
  schemaVersion: number;
  searchDraft: string;
  currentPage: number;
  updatedAt: number;
}

export interface StorageLoadResult<T> {
  state: T;
  recoveredFromCorruption: boolean;
  versionMismatch: boolean;
  storageAvailable: boolean;
  warning: string | null;
  durationMs: number;
}

export interface StorageSaveResult {
  ok: boolean;
  quotaExceeded: boolean;
  storageAvailable: boolean;
  warning: string | null;
  durationMs: number;
}

export interface BenchmarkMetrics {
  generationMs: number;
  filterSortMs: number;
  paginationMs: number;
  durableLoadMs: number;
  durableSaveMs: number;
  sessionLoadMs: number;
  sessionSaveMs: number;
  totalRecords: number;
  filteredRecords: number;
}
