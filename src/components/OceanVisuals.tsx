import React from 'react';
import { WasteCategoryId } from '../data/oceanCurriculum';

/**
 * 類別一（日常塑膠垃圾）專屬海龜與塑膠袋/寶特瓶水下情境 SVG 插畫
 * 也作為所有圖片載入失敗時的優雅備援視覺（Zero-Broken-Image Policy）
 */
export const CategoryFallbackArtwork: React.FC<{
  categoryId: WasteCategoryId;
  title: string;
}> = ({ categoryId, title }) => {
  if (categoryId === 'plastic') {
    return (
      <svg
        viewBox="0 0 640 480"
        className="w-full h-full object-cover bg-[#082F49]"
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id="oceanGradPlastic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="45%" stopColor="#0369A1" />
            <stop offset="100%" stopColor="#082F49" />
          </linearGradient>
          <linearGradient id="sunRay" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bagGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        <rect width="640" height="480" fill="url(#oceanGradPlastic)" />
        {/* 陽光水下光束 */}
        <polygon points="80,0 210,0 320,480 140,480" fill="url(#sunRay)" />
        <polygon points="270,0 390,0 530,480 370,480" fill="url(#sunRay)" />
        {/* 水面波紋 */}
        <path
          d="M0 36 Q 80 18 160 34 T 320 32 T 480 36 T 640 28 L 640 0 L 0 0 Z"
          fill="#E0F2FE"
          fillOpacity="0.22"
        />
        {/* 遠景海龜剪影 */}
        <g transform="translate(88, 185) rotate(-12)" opacity="0.9">
          <ellipse cx="74" cy="48" rx="46" ry="30" fill="#0F766E" stroke="#5EEAD4" strokeWidth="2" />
          <path d="M116 40 Q145 30 148 48 Q145 64 116 56 Z" fill="#14B8A6" />
          <path d="M52 24 Q24 -6 14 14 Q28 32 48 34 Z" fill="#0D9488" />
          <path d="M56 72 Q34 102 22 86 Q34 68 50 66 Z" fill="#0D9488" />
          <circle cx="134" cy="44" r="3" fill="#082F49" />
          <path d="M46 42 L74 34 L100 42 L94 60 L54 60 Z" fill="none" stroke="#99F6E4" strokeOpacity="0.45" strokeWidth="2" />
        </g>
        {/* 宛如水母漂浮的透明塑膠袋 */}
        <g transform="translate(305, 118)">
          <path
            d="M35 20 C35 0, 95 0, 95 20 L108 92 C92 104, 78 86, 65 100 C52 86, 38 104, 22 92 Z"
            fill="url(#bagGrad)"
            stroke="#E0F2FE"
            strokeWidth="2.5"
          />
          <path d="M44 16 C44 -14, 62 -14, 62 12" fill="none" stroke="#E0F2FE" strokeWidth="4" strokeLinecap="round" />
          <path d="M70 12 C70 -14, 88 -14, 88 16" fill="none" stroke="#E0F2FE" strokeWidth="4" strokeLinecap="round" />
          <path d="M42 54 Q65 65 88 52" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" />
        </g>
        {/* 漂浮寶特瓶與脫落瓶蓋 */}
        <g transform="translate(465, 250) rotate(24)">
          <rect x="0" y="18" width="54" height="106" rx="12" fill="#BAE6FD" fillOpacity="0.38" stroke="#E0F2FE" strokeWidth="2.5" />
          <rect x="16" y="4" width="22" height="14" rx="3" fill="#E0F2FE" fillOpacity="0.65" />
          <rect x="14" y="-8" width="26" height="12" rx="3" fill="#EA580C" />
          <rect x="0" y="52" width="54" height="28" fill="#0284C7" fillOpacity="0.7" />
          <line x1="8" y1="36" x2="46" y2="36" stroke="#E0F2FE" strokeOpacity="0.5" strokeWidth="2" />
          <line x1="8" y1="96" x2="46" y2="96" stroke="#E0F2FE" strokeOpacity="0.5" strokeWidth="2" />
        </g>
        {/* 氣泡與漂流標記 */}
        <circle cx="255" cy="155" r="5" fill="#E0F2FE" fillOpacity="0.5" />
        <circle cx="268" cy="130" r="3.5" fill="#E0F2FE" fillOpacity="0.4" />
        <circle cx="430" cy="195" r="4" fill="#E0F2FE" fillOpacity="0.45" />
      </svg>
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-[#0B2545] via-[#13315C] to-[#0284C7] flex flex-col items-center justify-center p-6 text-white text-center">
      <div className="text-xs font-mono-tabular tracking-wider text-sky-200 mb-2">OCEAN GUARDIANS</div>
      <div className="text-lg font-semibold">{title}</div>
    </div>
  );
};

/**
 * 可靠圖片顯示元件：支援自動 fallback，絕不出現破圖框
 */
export const ResilientCategoryImage: React.FC<{
  categoryId: WasteCategoryId;
  imagePath: string | null;
  alt: string;
  className?: string;
}> = ({ categoryId, imagePath, alt, className = 'w-full h-full object-cover' }) => {
  const [hasError, setHasError] = React.useState(false);

  if (!imagePath || hasError) {
    return <CategoryFallbackArtwork categoryId={categoryId} title={alt} />;
  }

  return (
    <img
      src={imagePath}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setHasError(true)}
    />
  );
};

/**
 * 淨灘分類遊戲專用：精細手繪感垃圾物件 SVG
 */
export type TrashItemKind =
  | 'pet_bottle'
  | 'plastic_bag'
  | 'bottle_cap'
  | 'ghost_net'
  | 'styrofoam'
  | 'fishing_line'
  | 'plastic_straw'
  | 'snack_wrapper'
  | 'cigarette_butt'
  | 'glass_bottle'
  | 'aluminum_can'
  | 'old_battery'
  | 'micro_fragment'
  | 'micro_fiber';

export const TrashItemSVG: React.FC<{ kind: TrashItemKind }> = ({ kind }) => {
  switch (kind) {
    case 'pet_bottle':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <rect x="24" y="6" width="16" height="6" rx="2" fill="#EA580C" />
          <path d="M25 12 H39 L44 22 V52 A4 4 0 0 1 40 56 H24 A4 4 0 0 1 20 52 V22 Z" fill="#BAE6FD" stroke="#0369A1" strokeWidth="2.2" />
          <rect x="20" y="29" width="24" height="12" fill="#0284C7" />
          <line x1="25" y1="47" x2="39" y2="47" stroke="#0369A1" strokeWidth="2" />
        </svg>
      );
    case 'plastic_bag':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M22 14 C22 6, 28 6, 28 16 H36 C36 6, 42 6, 42 14 L49 24 L46 53 H18 L15 24 Z" fill="#E0F2FE" fillOpacity="0.92" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M24 31 Q32 37 40 31" fill="none" stroke="#38BDF8" strokeWidth="2" />
          <path d="M23 42 Q32 47 41 42" fill="none" stroke="#38BDF8" strokeWidth="2" />
        </svg>
      );
    case 'bottle_cap':
      return (
        <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-sm">
          <ellipse cx="32" cy="36" rx="18" ry="11" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <ellipse cx="32" cy="28" rx="18" ry="10" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
          <line x1="20" y1="31" x2="20" y2="39" stroke="#7F1D1D" strokeWidth="2" />
          <line x1="32" y1="34" x2="32" y2="43" stroke="#7F1D1D" strokeWidth="2" />
          <line x1="44" y1="31" x2="44" y2="39" stroke="#7F1D1D" strokeWidth="2" />
        </svg>
      );
    case 'ghost_net':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M12 18 Q32 8 52 20 L48 48 Q32 56 14 46 Z" fill="#0F766E" fillOpacity="0.25" stroke="#0F766E" strokeWidth="2.5" />
          <path d="M16 24 L48 38 M15 36 L48 22 M26 14 L22 50 M38 14 L42 50" stroke="#115E59" strokeWidth="2" />
          <circle cx="14" cy="18" r="3" fill="#EA580C" />
          <circle cx="50" cy="20" r="3" fill="#EA580C" />
        </svg>
      );
    case 'styrofoam':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M16 22 L28 14 L48 18 L52 38 L38 50 L14 44 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="2.2" />
          <circle cx="26" cy="27" r="2.5" fill="#CBD5E1" />
          <circle cx="38" cy="24" r="2" fill="#CBD5E1" />
          <circle cx="34" cy="36" r="3" fill="#CBD5E1" />
          <circle cx="44" cy="35" r="2" fill="#CBD5E1" />
          <circle cx="23" cy="39" r="2" fill="#CBD5E1" />
        </svg>
      );
    case 'fishing_line':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <circle cx="28" cy="32" r="14" fill="none" stroke="#0E7490" strokeWidth="2.2" />
          <circle cx="34" cy="30" r="12" fill="none" stroke="#0891B2" strokeWidth="2" />
          <path d="M40 38 L52 46 C55 48, 52 54, 47 51" fill="none" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'plastic_straw':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M16 52 L28 18 L46 12" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 52 L28 18 L46 12" fill="none" stroke="#EA580C" strokeWidth="7" strokeDasharray="6 6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 52 L28 18 L46 12" fill="none" stroke="#0B2545" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.35" />
        </svg>
      );
    case 'snack_wrapper':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M14 16 L22 20 L42 20 L50 16 L46 48 L42 44 L22 44 L14 48 Z" fill="#F59E0B" stroke="#9A3412" strokeWidth="2.2" />
          <rect x="21" y="24" width="22" height="14" rx="2" fill="#FEF3C7" />
          <circle cx="32" cy="31" r="4" fill="#EA580C" />
        </svg>
      );
    case 'cigarette_butt':
      return (
        <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-sm">
          <g transform="rotate(-28 32 32)">
            <rect x="10" y="26" width="16" height="12" rx="2" fill="#D97706" stroke="#78350F" strokeWidth="2" />
            <rect x="26" y="26" width="24" height="12" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
            <path d="M50 26 L54 29 L51 35 L50 38 Z" fill="#334155" />
          </g>
        </svg>
      );
    case 'glass_bottle':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <path d="M27 8 H37 V18 L44 26 V52 A3 3 0 0 1 41 55 H23 A3 3 0 0 1 20 52 V26 L27 18 Z" fill="#15803D" fillOpacity="0.85" stroke="#052E16" strokeWidth="2.2" />
          <path d="M26 30 L33 37 L29 44" fill="none" stroke="#DCFCE7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'aluminum_can':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-sm">
          <rect x="20" y="14" width="24" height="36" rx="4" fill="#CBD5E1" stroke="#334155" strokeWidth="2.2" />
          <rect x="20" y="23" width="24" height="15" fill="#DC2626" />
          <ellipse cx="32" cy="14" rx="12" ry="3.5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
          <path d="M25 43 L31 40 L37 44" fill="none" stroke="#78350F" strokeWidth="2" />
        </svg>
      );
    case 'old_battery':
      return (
        <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-sm">
          <rect x="26" y="10" width="12" height="5" rx="1" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" />
          <rect x="20" y="15" width="24" height="38" rx="3" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <rect x="20" y="15" width="24" height="14" rx="2" fill="#D97706" />
          <path d="M28 38 H36 M32 34 V42" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'micro_fragment':
      return (
        <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-sm">
          <polygon points="18,24 28,16 34,26 22,32" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.6" />
          <polygon points="36,18 48,22 44,33 34,29" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.6" />
          <polygon points="22,38 35,35 32,48 18,45" fill="#10B981" stroke="#064E3B" strokeWidth="1.6" />
          <circle cx="44" cy="43" r="5" fill="#7C3AED" stroke="#4C1D95" strokeWidth="1.6" />
        </svg>
      );
    case 'micro_fiber':
      return (
        <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-sm">
          <path d="M12 22 Q26 10 38 26 T54 20" fill="none" stroke="#7C3AED" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 38 Q28 48 40 30 T52 44" fill="none" stroke="#EC4899" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M18 48 Q32 32 48 48" fill="none" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
  }
};

/**
 * 淨灘分類遊戲專用：海洋生物干擾物 SVG（支援存活態與死亡陳屍態）
 */
export type MarineCreatureKind = 'turtle' | 'clownfish' | 'jellyfish' | 'crab' | 'dolphin';

export const MarineCreatureSVG: React.FC<{
  kind: MarineCreatureKind;
  isDead?: boolean;
  className?: string;
}> = ({ kind, isDead = false, className = 'w-12 h-12' }) => {
  const opacityClass = isDead ? 'grayscale opacity-80' : '';

  const renderEye = (cx: number, cy: number) =>
    isDead ? (
      <g stroke="#0F172A" strokeWidth="2" strokeLinecap="round">
        <line x1={cx - 2.5} y1={cy - 2.5} x2={cx + 2.5} y2={cy + 2.5} />
        <line x1={cx + 2.5} y1={cy - 2.5} x2={cx - 2.5} y2={cy + 2.5} />
      </g>
    ) : (
      <circle cx={cx} cy={cy} r="2.2" fill="#0F172A" />
    );

  return (
    <div className={`${className} ${opacityClass} ${isDead ? 'rotate-180' : ''} transition-transform`}>
      {kind === 'turtle' && (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M18 22 L10 14 M18 42 L10 50 M40 20 L48 14 M40 44 L48 50" stroke="#0F766E" strokeWidth="6" strokeLinecap="round" />
          <circle cx="51" cy="32" r="7" fill="#14B8A6" stroke="#0F766E" strokeWidth="2" />
          <ellipse cx="30" cy="32" rx="16" ry="13" fill="#0D9488" stroke="#134E4A" strokeWidth="2.2" />
          <polygon points="24,26 34,26 38,32 34,38 24,38 20,32" fill="#5EEAD4" fillOpacity="0.45" />
          {renderEye(53, 30)}
        </svg>
      )}
      {kind === 'clownfish' && (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <polygon points="10,22 22,32 10,42" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
          <ellipse cx="35" cy="32" rx="18" ry="12" fill="#FB923C" stroke="#7C2D12" strokeWidth="2" />
          <path d="M29 21 V43 M40 22 V42" stroke="#FFFFFF" strokeWidth="4.5" />
          {renderEye(47, 29)}
        </svg>
      )}
      {kind === 'jellyfish' && (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M16 32 C16 14, 48 14, 48 32 Z" fill="#C4B5FD" stroke="#5B21B6" strokeWidth="2" />
          <path d="M22 32 Q18 44 24 54 M32 32 Q36 44 30 55 M42 32 Q46 44 40 53" fill="none" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
          {renderEye(26, 25)}
          {renderEye(38, 25)}
        </svg>
      )}
      {kind === 'crab' && (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M16 28 L8 20 M16 36 L8 42 M48 28 L56 20 M48 36 L56 42" stroke="#DC2626" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="16" cy="17" r="5" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.8" />
          <circle cx="48" cy="17" r="5" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.8" />
          <ellipse cx="32" cy="35" rx="16" ry="12" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
          {renderEye(26, 30)}
          {renderEye(38, 30)}
        </svg>
      )}
      {kind === 'dolphin' && (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M12 38 Q22 14 48 26 Q56 30 58 34 Q48 38 36 38 Q24 40 12 46 L16 38 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" />
          <path d="M28 22 L24 12 L35 20 Z" fill="#0284C7" stroke="#0369A1" strokeWidth="1.5" />
          {renderEye(47, 30)}
        </svg>
      )}
    </div>
  );
};
