import {Bookmark, X} from 'lucide-react';
import {useEffect} from 'react';
import type {Product} from '../types/catalogue';
import {CATEGORY_IMAGES, StudioImage} from './ProductArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onClose: () => void;
}

export function ProductDetailModal({
  product,
  isBookmarked,
  onToggleBookmark,
  onClose,
}: ProductDetailModalProps) {
  useEffect(() => {
    if (!product) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) {
    return null;
  }

  const studioImage =
    CATEGORY_IMAGES[product.category] ??
    '/src/assets/images/hero_atelier_showcase_1797574139763.jpg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-zinc-950/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white border border-zinc-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#F4F4F5] aspect-[4/3] md:aspect-auto md:h-full">
          <StudioImage
            src={studioImage}
            alt={`${product.category} showcase for ${product.name}`}
            category={product.category}
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs text-zinc-500 flex items-center gap-2">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{product.sku}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="mt-3 font-display text-2xl font-semibold text-zinc-900 leading-tight">
              {product.name}
            </h2>

            <div className="mt-3 text-xl font-mono tabular-nums font-semibold text-zinc-900">
              ${product.price.toFixed(2)}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-zinc-600">
              {product.description}
            </p>

            <dl className="mt-6 border-t border-zinc-200 pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Material</dt>
                <dd className="font-medium text-zinc-900">{product.material}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Finish</dt>
                <dd className="font-medium text-zinc-900">{product.finish}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Edition Year</dt>
                <dd className="font-mono tabular-nums text-zinc-900">{product.year}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Client Rating</dt>
                <dd className="font-mono tabular-nums text-zinc-900">
                  {product.rating.toFixed(1)} / 5.0
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Availability</dt>
                <dd className="font-medium text-zinc-900">
                  {product.stock > 0 ? `${product.stock} units ready` : 'Made to order'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 pt-4 border-t border-zinc-100 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleBookmark(product.id)}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isBookmarked
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                  : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
              {isBookmarked ? 'Saved in Shortlist' : 'Save to Shortlist'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
