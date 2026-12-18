import {RotateCcw, X} from 'lucide-react';
import {useEffect} from 'react';
import type {AppConfig} from '../config/env';
import type {BenchmarkMetrics} from '../types/catalogue';

interface BenchmarksModalProps {
  open: boolean;
  onClose: () => void;
  metrics: BenchmarkMetrics;
  config: AppConfig;
  storageMode: 'persistent' | 'memory-fallback';
  bookmarkCount: number;
  onResetStorage: () => void;
}

export function BenchmarksModal({
  open,
  onClose,
  metrics,
  config,
  storageMode,
  bookmarkCount,
  onResetStorage,
}: BenchmarksModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-zinc-950/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Catalogue performance benchmarks and storage diagnostics"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-zinc-200 rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              Runtime Benchmarks & Storage State
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Live performance.now() measurements across {metrics.totalRecords.toLocaleString()} products
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close benchmarks dialog"
            className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 mb-3">
              Measured Execution Timings
            </h3>
            <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-200 text-sm">
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-600">
                  Dataset Generation ({metrics.totalRecords.toLocaleString()} records)
                </span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {metrics.generationMs.toFixed(2)} ms
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-600">
                  Search, Category Filter & Sort ({metrics.filteredRecords.toLocaleString()} matched)
                </span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {metrics.filterSortMs.toFixed(2)} ms
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-600">Pagination Slice</span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {metrics.paginationMs.toFixed(2)} ms
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-600">
                  Durable localStorage Load / Save
                </span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {metrics.durableLoadMs.toFixed(2)} ms / {metrics.durableSaveMs.toFixed(2)} ms
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-600">
                  Per-Tab sessionStorage Load / Save
                </span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {metrics.sessionLoadMs.toFixed(2)} ms / {metrics.sessionSaveMs.toFixed(2)} ms
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-zinc-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-zinc-900">
                Externalized Bounds
              </h3>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Catalogue Scale</dt>
                  <dd className="font-mono tabular-nums text-zinc-900">
                    {config.recordCount.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Page Size</dt>
                  <dd className="font-mono tabular-nums text-zinc-900">
                    {config.pageSize} items
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Bookmark Limit</dt>
                  <dd className="font-mono tabular-nums text-zinc-900">
                    {bookmarkCount} / {config.maxBookmarks}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border border-zinc-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-zinc-900">
                Persistence Partition
              </h3>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Mode</dt>
                  <dd className="font-medium text-zinc-900">
                    {storageMode === 'persistent'
                      ? 'Browser Web Storage'
                      : 'In-Memory Fallback'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">localStorage</dt>
                  <dd className="text-zinc-700">Bookmarks, Category, Sort</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">sessionStorage</dt>
                  <dd className="text-zinc-700">Search Draft, Page</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-zinc-200 bg-[#FAFAFA] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onResetStorage}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Persisted State
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
