import {Bookmark, Trash2, X} from 'lucide-react';
import {useEffect} from 'react';
import type {Product} from '../types/catalogue';

interface SavedDrawerProps {
  open: boolean;
  onClose: () => void;
  bookmarkedProducts: Product[];
  maxBookmarks: number;
  onRemoveBookmark: (id: string) => void;
  onClearAll: () => void;
  onInspectProduct: (product: Product) => void;
}

export function SavedDrawer({
  open,
  onClose,
  bookmarkedProducts,
  maxBookmarks,
  onRemoveBookmark,
  onClearAll,
  onInspectProduct,
}: SavedDrawerProps) {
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

  const totalValue = bookmarkedProducts.reduce((sum, item) => sum + item.price, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Saved items drawer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-zinc-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              Saved Items
            </h2>
            <p className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
              {bookmarkedProducts.length} / {maxBookmarks} saved in localStorage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved items drawer"
            className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-zinc-100">
          {bookmarkedProducts.length === 0 ? (
            <div className="py-16 text-center">
              <Bookmark className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="mt-3 text-sm font-medium text-zinc-900">
                No saved products yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                Bookmark pieces from the catalogue to keep a persistent shortlist
                across browser restarts.
              </p>
            </div>
          ) : (
            bookmarkedProducts.map((product) => (
              <div key={product.id} className="py-4 flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                    <span>{product.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{product.sku}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onInspectProduct(product);
                      onClose();
                    }}
                    className="mt-1 text-left text-sm font-semibold text-zinc-900 hover:text-[#1D4ED8] transition-colors truncate block max-w-full cursor-pointer"
                  >
                    {product.name}
                  </button>
                  <div className="mt-1 text-xs text-zinc-500">
                    {product.material} · {product.finish}
                  </div>
                  <div className="mt-2 text-sm font-mono tabular-nums font-medium text-zinc-900">
                    ${product.price.toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(product.id)}
                  aria-label={`Remove ${product.name} from saved items`}
                  className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-5 border-t border-zinc-200 bg-[#FAFAFA]">
          <div className="flex items-center justify-between text-sm mb-4">
            <span className="text-zinc-600">Estimated Shortlist Total</span>
            <span className="font-mono tabular-nums font-semibold text-zinc-900">
              ${totalValue.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClearAll}
              disabled={bookmarkedProducts.length === 0}
              className="px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear Saved
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
