import {useState} from 'react';
import type {ProductCategory} from '../types/catalogue';

export const CATEGORY_IMAGES: Partial<Record<ProductCategory, string>> = {
  Lighting: '/src/assets/images/product_studio_lighting_1797574141016.jpg',
  Audio: '/src/assets/images/product_studio_audio_1797574141257.jpg',
  Ceramics: '/src/assets/images/product_studio_ceramics_1797574141214.jpg',
  Instruments: '/src/assets/images/product_studio_instruments_1797574142115.jpg',
  Furniture: '/src/assets/images/hero_atelier_showcase_1797574139763.jpg',
};

const FINISH_COLORS: Record<string, string> = {
  'Brushed Graphite': '#52525B',
  'Warm Chalk': '#E7E5E4',
  'Raw Travertine': '#D6CFC2',
  'Satin Nickel': '#A1A1AA',
  'Matte Obsidian': '#27272A',
  'Natural Oiled': '#A47E58',
  'Muted Slate': '#64748B',
  'Patinated Bronze': '#785A3C',
};

export function StudioImage({
  src,
  alt,
  category,
  className = '',
}: {
  src: string;
  alt: string;
  category: ProductCategory;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full bg-[#F4F4F5] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <CategoryVector category={category} accent="#1D4ED8" />
        <span className="mt-2 text-xs text-zinc-500">{category} Edition</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

export function CategoryVector({
  category,
  accent = '#27272A',
}: {
  category: ProductCategory;
  accent?: string;
}) {
  switch (category) {
    case 'Lighting':
      return (
        <svg
          viewBox="0 0 160 120"
          className="w-32 h-24 text-zinc-800"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M44 98H116M80 98V56M80 56L56 32H104L80 56Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="40" r="6" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.5" />
          <line x1="62" y1="104" x2="98" y2="104" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'Audio':
      return (
        <svg
          viewBox="0 0 160 120"
          className="w-32 h-24 text-zinc-800"
          fill="none"
          aria-hidden="true"
        >
          <rect x="48" y="20" width="64" height="80" rx="4" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="42" r="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="74" r="17" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="74" r="5" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
        </svg>
      );
    case 'Furniture':
      return (
        <svg
          viewBox="0 0 160 120"
          className="w-32 h-24 text-zinc-800"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M42 64H118M48 64V96M112 64V96M52 64V36C52 30 56 26 62 26H98C104 26 108 30 108 36V64"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="56" y1="54" x2="104" y2="54" stroke={accent} strokeWidth="1.5" />
        </svg>
      );
    case 'Ceramics':
      return (
        <svg
          viewBox="0 0 160 120"
          className="w-32 h-24 text-zinc-800"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M66 24H94L90 36C98 44 104 56 104 72C104 86 96 96 80 96C64 96 56 86 56 72C56 56 62 44 70 36L66 24Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M95 42C108 42 112 56 104 66" stroke={accent} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'Instruments':
    default:
      return (
        <svg
          viewBox="0 0 160 120"
          className="w-32 h-24 text-zinc-800"
          fill="none"
          aria-hidden="true"
        >
          <rect x="44" y="24" width="72" height="72" rx="8" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="60" r="22" stroke="currentColor" strokeWidth="2" />
          <path d="M80 60L92 48" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <circle cx="80" cy="60" r="3" fill="currentColor" />
        </svg>
      );
  }
}

export function ProductCardVisual({
  category,
  finish,
  sku,
}: {
  category: ProductCategory;
  finish: string;
  sku: string;
}) {
  const swatchColor = FINISH_COLORS[finish] ?? '#52525B';

  return (
    <div className="relative aspect-[4/3] w-full bg-[#F4F4F5] overflow-hidden flex items-center justify-center">
      <CategoryVector category={category} accent={swatchColor} />
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums">
        <span>{sku}</span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
            style={{backgroundColor: swatchColor}}
            aria-hidden="true"
          />
          <span className="truncate max-w-[110px]">{finish}</span>
        </span>
      </div>
    </div>
  );
}
