import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Newspaper,
  ShieldCheck,
  Waves,
  X,
} from 'lucide-react';
import {
  HERO_OCEAN_IMAGE,
  LAND_TO_SEA_STAGES,
  NewsEvidence,
  OCEAN_CATALOG_BACKDROP,
  THREE_FATAL_THREATS,
  WASTE_CATEGORIES,
  WasteCategoryId,
} from '../data/oceanCurriculum';
import {
  MarineCreatureSVG,
  ResilientCategoryImage,
  TrashItemKind,
  TrashItemSVG,
} from './OceanVisuals';
import {
  AmbientFloatingOceanLayer,
  InteractiveSpriteItem,
  SWIMMING_OCEAN_CREATURES,
  SpriteDetailPopover,
} from './FloatingOceanSprites';

interface TeachingSectionProps {
  onNavigateSection: (section: 'teach' | 'quiz' | 'game') => void;
}

type CategoryDetailTab = 'overview' | 'evidence' | 'video';

const CATEGORY_PREVIEW_ICON: Record<WasteCategoryId, TrashItemKind> = {
  plastic: 'pet_bottle',
  fishing: 'ghost_net',
  single_use: 'plastic_straw',
  metal_glass: 'glass_bottle',
  microplastic: 'micro_fragment',
};

function parseCategoryFromHash(): WasteCategoryId | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/^#\/category\/([a-z_]+)$/);
  if (!match) return null;
  const candidate = match[1] as WasteCategoryId;
  return WASTE_CATEGORIES.some((c) => c.id === candidate) ? candidate : null;
}

/**
 * 三大威脅專屬精簡插圖（以圖代文）
 */
const ThreatVisualSVG: React.FC<{ index: string }> = ({ index }) => {
  if (index === '01') {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-sky-950" role="img" aria-label="誤食致死示意圖">
        {/* 海龜靠近透明塑膠袋 */}
        <g transform="translate(36, 30)">
          <ellipse cx="38" cy="30" rx="26" ry="18" fill="#0D9488" stroke="#5EEAD4" strokeWidth="2" />
          <circle cx="70" cy="28" r="8" fill="#14B8A6" />
          <circle cx="73" cy="26" r="2" fill="#082F49" />
          <path d="M22 14 L12 4 M24 46 L14 56" stroke="#14B8A6" strokeWidth="5" strokeLinecap="round" />
        </g>
        <text x="138" y="65" fill="#7DD3FC" fontSize="14" fontWeight="700" textAnchor="middle">≈ ?</text>
        {/* 透明塑膠袋與水母對比 */}
        <g transform="translate(172, 22)">
          <path d="M18 14 C18 2, 52 2, 52 14 L58 60 L44 52 L35 62 L26 52 L12 60 Z" fill="#E0F2FE" fillOpacity="0.65" stroke="#BAE6FD" strokeWidth="2" />
          <text x="35" y="78" fill="#BAE6FD" fontSize="10" textAnchor="middle">塑膠袋像水母</text>
        </g>
      </svg>
    );
  }
  if (index === '02') {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#0F172A]" role="img" aria-label="致命纏繞示意圖">
        {/* 魚類/海豚遭尼龍漁網困住 */}
        <g transform="translate(70, 26)">
          <path d="M10 38 Q34 10 88 26 Q104 34 108 38 Q88 46 62 46 Q34 48 10 56 L18 42 Z" fill="#38BDF8" />
          <circle cx="88" cy="34" r="2.5" fill="#0F172A" />
        </g>
        {/* 交叉漁網線條 */}
        <g stroke="#EA580C" strokeWidth="2" strokeOpacity="0.85">
          <line x1="78" y1="20" x2="178" y2="95" />
          <line x1="102" y1="18" x2="202" y2="92" />
          <line x1="175" y1="20" x2="82" y2="95" />
          <line x1="198" y1="22" x2="106" y2="96" />
        </g>
        <text x="140" y="110" fill="#FDBA74" fontSize="10" textAnchor="middle">幽靈漁網纏繞 · 無法換氣</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#1E1B4B]" role="img" aria-label="食物鏈累積示意圖">
      {/* 食物鏈放大階梯 */}
      <circle cx="38" cy="60" r="10" fill="#A78BFA" />
      <text x="38" y="88" fill="#DDD6FE" fontSize="10" textAnchor="middle">微塑膠</text>
      <path d="M54 60 H74" stroke="#C4B5FD" strokeWidth="2" />
      <ellipse cx="96" cy="60" rx="14" ry="8" fill="#38BDF8" />
      <text x="96" y="88" fill="#BAE6FD" fontSize="10" textAnchor="middle">小魚</text>
      <path d="M116 60 H136" stroke="#C4B5FD" strokeWidth="2" />
      <ellipse cx="164" cy="60" rx="20" ry="11" fill="#0284C7" />
      <text x="164" y="88" fill="#BAE6FD" fontSize="10" textAnchor="middle">大魚</text>
      <path d="M190 60 H210" stroke="#C4B5FD" strokeWidth="2" />
      <rect x="218" y="42" width="36" height="36" rx="8" fill="#EA580C" />
      <text x="236" y="64" fill="#FFFFFF" fontSize="11" fontWeight="700" textAnchor="middle">餐桌</text>
      <text x="236" y="92" fill="#FDBA74" fontSize="10" textAnchor="middle">毒素濃縮</text>
    </svg>
  );
};

export const TeachingSection: React.FC<TeachingSectionProps> = ({ onNavigateSection }) => {
  const [activeStageStep, setActiveStageStep] = useState<number>(1);
  const [linkedCategoryId, setLinkedCategoryId] = useState<WasteCategoryId | null>(() =>
    parseCategoryFromHash()
  );
  const [detailTab, setDetailTab] = useState<CategoryDetailTab>('overview');
  const [activeNewsModal, setActiveNewsModal] = useState<NewsEvidence | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [backdropImgError, setBackdropImgError] = useState(false);
  const [activeSprite, setActiveSprite] = useState<InteractiveSpriteItem | null>(null);

  // 同步網址 Hash，支援點擊跳轉專頁與瀏覽器上一頁返回
  useEffect(() => {
    const handleHashChange = () => {
      setLinkedCategoryId(parseCategoryFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const openCategoryDetailPage = (id: WasteCategoryId) => {
    setLinkedCategoryId(id);
    setDetailTab('overview');
    window.location.hash = `#/category/${id}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeCategoryDetailPage = () => {
    setLinkedCategoryId(null);
    if (window.location.hash.startsWith('#/category/')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.setTimeout(() => {
      const el = document.getElementById('five-waste-catalog');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const activeStage =
    LAND_TO_SEA_STAGES.find((s) => s.step === activeStageStep) ?? LAND_TO_SEA_STAGES[0];

  const scrollToCatalog = () => {
    const el = document.getElementById('five-waste-catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // =========================================================================
  // 跳轉後的五大垃圾「獨立連結專頁」視圖
  // =========================================================================
  if (linkedCategoryId) {
    const activeIdx = WASTE_CATEGORIES.findIndex((c) => c.id === linkedCategoryId);
    const activeCategory = WASTE_CATEGORIES[activeIdx] ?? WASTE_CATEGORIES[0];

    const stepCategoryPage = (delta: number) => {
      const nextIdx = (activeIdx + delta + WASTE_CATEGORIES.length) % WASTE_CATEGORIES.length;
      openCategoryDetailPage(WASTE_CATEGORIES[nextIdx].id);
    };

    return (
      <div className="space-y-8 pb-16">
        {/* 頂部返回與類別快速切換 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <button
            type="button"
            onClick={closeCategoryDetailPage}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0B2545] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回海洋垃圾圖鑑總覽</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepCategoryPage(-1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>上一類</span>
            </button>
            <button
              type="button"
              onClick={() => stepCategoryPage(1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] cursor-pointer"
            >
              <span>下一類</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 專頁主視覺與核心結構 */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[420px] bg-[#082F49]">
              <ResilientCategoryImage
                categoryId={activeCategory.id}
                imagePath={activeCategory.imagePath}
                alt={activeCategory.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#082F49]/90 via-[#082F49]/25 to-transparent flex flex-col justify-end p-6 text-white">
                <div className="text-xs font-mono-tabular text-sky-200 mb-1">
                  五大海廢分類專頁 {activeCategory.indexNumber} · 分解時間：{activeCategory.decompositionYearsLabel}
                </div>
                <h1 className="text-2xl md:text-3xl font-bold">{activeCategory.name}</h1>
                <p className="text-sm text-slate-200 mt-1">{activeCategory.tagline}</p>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                    <TrashItemSVG kind={CATEGORY_PREVIEW_ICON[activeCategory.id]} />
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">
                      常見物件：{activeCategory.representativeItems.join(' · ')}
                    </div>
                    <div className="text-sm font-semibold text-[#EA580C] mt-0.5">
                      台灣數據焦點：{activeCategory.taiwanStatHighlight}
                    </div>
                  </div>
                </div>

                {/* 專頁分頁切換 */}
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
                  <button
                    type="button"
                    onClick={() => setDetailTab('overview')}
                    className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      detailTab === 'overview'
                        ? 'bg-white text-[#0B2545] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B2545]'
                    }`}
                  >
                    圖解危害與行動
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('evidence')}
                    className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      detailTab === 'evidence'
                        ? 'bg-white text-[#0B2545] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B2545]'
                    }`}
                  >
                    台灣現況與新聞實證
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('video')}
                    className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      detailTab === 'video'
                        ? 'bg-white text-[#0B2545] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B2545]'
                    }`}
                  >
                    課堂影片引導
                  </button>
                </div>

                {detailTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-xs font-bold text-[#0284C7] mb-1">自然分解時間</div>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {activeCategory.decompositionTime}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-xs font-bold text-[#0B2545] mb-1">入海主要途徑</div>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {activeCategory.pathway}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeCategory.hazards.map((hazard) => (
                        <div
                          key={hazard.title}
                          className="p-4 rounded-xl bg-amber-50/50 border border-amber-200"
                        >
                          <div className="text-sm font-bold text-[#EA580C] mb-1">
                            {hazard.title}
                          </div>
                          <p className="text-xs md:text-sm text-slate-700 leading-relaxed">
                            {hazard.description}
                          </p>
                        </div>
                      ))}
                    </div>

                    {activeCategory.id === 'microplastic' && (
                      <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
                        <div className="text-xs font-bold text-[#0284C7] mb-2">
                          食物鏈生物放大效應圖解
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-medium text-[#0B2545]">
                          <div className="p-2 bg-white rounded-lg border border-sky-200">
                            1. 浮游生物誤食
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-sky-200">
                            2. 小魚吞食累積
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-sky-200">
                            3. 大魚濃縮毒素
                          </div>
                          <div className="p-2 bg-[#0B2545] text-white rounded-lg">
                            4. 回到人類餐桌
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-sm font-bold text-emerald-900 mb-0.5">
                          守護者行動
                        </div>
                        <p className="text-sm text-emerald-900/90 leading-relaxed">
                          {activeCategory.guardianAction}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === 'evidence' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-xs font-bold text-[#0284C7] mb-1">台灣現況數據</div>
                      <p className="text-sm text-slate-800 leading-relaxed">
                        {activeCategory.taiwanData}
                      </p>
                    </div>
                    {activeCategory.newsEvidence.map((news, idx) => (
                      <div
                        key={news.title}
                        className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs text-slate-500">
                            新聞實證 {idx + 1} · {news.source}
                          </div>
                          <h4 className="text-sm md:text-base font-bold text-[#0B2545]">
                            {news.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNewsModal(news)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer shrink-0"
                        >
                          <Newspaper className="w-3.5 h-3.5" />
                          <span>閱讀報導摘要</span>
                        </button>
                      </div>
                    ))}
                    <div className="p-4 rounded-xl bg-[#0B2545] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs text-sky-300 flex items-center gap-1.5">
                          <Film className="w-3.5 h-3.5" />
                          <span>課堂嵌入式實證影片</span>
                        </div>
                        <div className="text-sm font-semibold line-clamp-1">
                          {activeCategory.videoExample.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailTab('video')}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-lg cursor-pointer shrink-0"
                      >
                        立即播放影片
                      </button>
                    </div>
                  </div>
                )}

                {detailTab === 'video' && (
                  <div className="space-y-4">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#0B2545]">
                      <div className="aspect-video w-full">
                        <iframe
                          key={activeCategory.videoExample.youtubeId}
                          src={`https://www.youtube.com/embed/${activeCategory.videoExample.youtubeId}?rel=0`}
                          title={activeCategory.videoExample.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                      <div className="p-4 text-white space-y-1">
                        <div className="flex items-center gap-2 text-xs text-sky-300">
                          <Film className="w-4 h-4" />
                          <span>影片實例 · {activeCategory.videoExample.channel}</span>
                        </div>
                        <h4 className="text-base font-bold">{activeCategory.videoExample.title}</h4>
                        <p className="text-xs text-slate-300">
                          {activeCategory.videoExample.keyMessage}
                        </p>
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-xs font-bold text-amber-900 mb-1">課堂引導提問</div>
                      <p className="text-sm font-medium text-amber-950">
                        「{activeCategory.videoExample.classroomQuestion}」
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 頁尾快捷跳轉至測驗 */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white border border-slate-200 rounded-2xl">
          <div className="text-sm text-slate-700">
            看完「<strong>{activeCategory.name}</strong>」了嗎？切換其他分類或直接進行課後驗收！
          </div>
          <div className="flex flex-wrap gap-2">
            {WASTE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openCategoryDetailPage(c.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  c.id === activeCategory.id
                    ? 'bg-[#0B2545] text-white border-[#0B2545]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {c.shortName}
              </button>
            ))}
          </div>
        </div>

        {/* 新聞實證彈窗 */}
        {activeNewsModal && (
          <div
            className="fixed inset-0 z-50 bg-[#0B2545]/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 md:p-8 space-y-4 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#0284C7] mb-1">
                    {activeNewsModal.source}
                  </div>
                  <h3 className="text-xl font-bold text-[#0B2545]">{activeNewsModal.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNewsModal(null)}
                  className="p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{activeNewsModal.summary}</p>
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sm text-[#0B2545]">
                <strong>課堂討論：</strong>
                {activeNewsModal.discussionPrompt}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 主教學總覽畫面（多圖少文 + 飄浮互動生物與垃圾 + 海洋場景五大分類）
  // =========================================================================
  return (
    <div className="space-y-14 pb-16 relative">
      {/* 畫面邊緣低干擾動態漂浮垃圾與海洋生物（點擊可互動查看分類／品種） */}
      <AmbientFloatingOceanLayer onSelectSprite={setActiveSprite} />

      {/* 互動彈出小卡 */}
      <SpriteDetailPopover
        sprite={activeSprite}
        onClose={() => setActiveSprite(null)}
        onOpenCategoryPage={openCategoryDetailPage}
      />

      {/* 破題引言：精簡文字 + 高張力互動海洋照片 */}
      <section className="pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-7 md:p-9">
            <div className="space-y-4">
              <div className="text-xs font-medium tracking-wide text-[#0284C7]">
                國中海洋保育互動課程 · 第一區塊
              </div>
              <h1 className="text-3xl md:text-4xl font-bold leading-tight tracking-tight text-[#0B2545] text-balance">
                海洋守護者 OCEAN GUARDIANS
              </h1>
              <p className="text-base leading-relaxed text-slate-600">
                地球超過 70% 是海洋，但每年數百萬噸垃圾流入海中。點擊畫面中漂浮的生物與垃圾圖案，認識它們的真實身分。
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-200 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B2545] text-white text-sm font-medium rounded-lg hover:bg-[#13315C] transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>進入五大海廢海洋圖鑑</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('quiz')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] border border-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>課後驗收</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 右側大圖：內嵌可點擊漂浮生物與垃圾熱點 */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-200 bg-[#082F49] min-h-[320px] lg:min-h-[400px]">
            {!heroImgError ? (
              <img
                src={HERO_OCEAN_IMAGE}
                alt="台灣海域珊瑚礁與海龜生態視覺"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 text-sky-100">
                <Waves className="w-12 h-12 mr-3" />
                <span className="text-lg font-medium">台灣周邊海域生態守護任務</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#082F49]/80 via-transparent to-transparent pointer-events-none" />

            {/* 大圖內小小漂浮可點擊生物與垃圾 */}
            <button
              type="button"
              onClick={() =>
                setActiveSprite({
                  id: 'hero-turtle',
                  type: 'animal',
                  name: '綠蠵龜',
                  species: 'Chelonia mydas · 海龜科（瀕危）',
                  habitatNote: '熱愛吃水母的海洋旅人，極容易誤食透明塑膠袋。',
                  creatureKind: 'turtle',
                })
              }
              title="點擊認識這隻海洋生物"
              className="absolute top-12 left-8 animate-ocean-drift bg-white/85 hover:scale-125 transition-transform p-1.5 rounded-full shadow-md cursor-pointer"
            >
              <MarineCreatureSVG kind="turtle" className="w-9 h-9" />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveSprite({
                  id: 'hero-bag',
                  type: 'trash',
                  name: '透明塑膠袋',
                  categoryId: 'plastic',
                  briefHazard: '外型酷似水母，海龜吞食後會塞滿胃部活活餓死。',
                  trashKind: 'plastic_bag',
                })
              }
              title="點擊查看這個海洋垃圾"
              style={{ animationDelay: '1.5s' }}
              className="absolute top-20 right-10 animate-ocean-drift bg-white/85 hover:scale-125 transition-transform p-1.5 rounded-full shadow-md cursor-pointer"
            >
              <TrashItemSVG kind="plastic_bag" />
            </button>

            <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-2 text-white pointer-events-none">
              <p className="text-sm font-medium max-w-md">
                點擊畫面上飄浮的小生物或垃圾，立即查看品種與分類危害
              </p>
            </div>
          </div>
        </div>

        {/* 四格精簡圖示化數據條 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">海洋面積佔地球</div>
            <div className="text-2xl font-bold text-[#0B2545] tabular-nums">&gt; 70%</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">垃圾來自陸地比例</div>
            <div className="text-2xl font-bold text-[#EA580C] tabular-nums">&gt; 80%</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">寶特瓶自然分解</div>
            <div className="text-2xl font-bold text-[#0284C7] tabular-nums">450～600 年</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">每人每日微塑膠暴露</div>
            <div className="text-2xl font-bold text-[#0B2545] tabular-nums">5 萬個 / 天</div>
          </div>
        </div>
      </section>

      {/* 01 · 海廢從哪裡來？（視覺化路徑圖，精簡文字） */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs font-medium text-[#0284C7]">01 · 破除迷思：超過 80% 來自陸地</div>
            <h2 className="text-2xl font-bold text-[#0B2545]">海廢的陸海漂流路徑</h2>
          </div>
          <span className="text-xs text-slate-500">點擊路徑節點觀察變化</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LAND_TO_SEA_STAGES.map((stage) => {
                const isActive = stage.step === activeStageStep;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => setActiveStageStep(stage.step)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#0B2545] text-white border-[#0B2545]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className={`text-xs font-mono-tabular ${isActive ? 'text-sky-300' : 'text-slate-400'}`}>
                      0{stage.step}
                    </div>
                    <div className="text-sm font-bold truncate">{stage.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#F1F5F9] border border-slate-200 p-3">
              <svg viewBox="0 0 720 190" className="w-full h-auto" role="img" aria-label="陸地垃圾入海路徑圖">
                <path d="M0 120 L210 120 L330 140 L500 150 L720 160 L720 190 L0 190 Z" fill="#CBD5E1" />
                <path d="M210 124 Q 340 140, 490 144 T 720 136 L 720 190 L 490 190 L 210 146 Z" fill="#0284C7" fillOpacity="0.22" />
                <path d="M490 144 Q 550 132, 610 142 T 720 136 L 720 190 L 490 190 Z" fill="#0284C7" fillOpacity="0.65" />
                <path
                  d="M95 88 C 165 88, 190 112, 260 114 C 340 116, 390 130, 455 134 C 525 138, 575 144, 635 148"
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="3"
                  strokeDasharray="6 6"
                />
                {[
                  { step: 1, x: 95, y: 88, label: '校園街道' },
                  { step: 2, x: 260, y: 114, label: '排水溝' },
                  { step: 3, x: 445, y: 132, label: '河川下水道' },
                  { step: 4, x: 630, y: 146, label: '進入大海' },
                ].map((node) => (
                  <g
                    key={node.step}
                    onClick={() => setActiveStageStep(node.step)}
                    className="cursor-pointer"
                    transform={`translate(${node.x}, ${node.y})`}
                  >
                    <circle
                      r={activeStageStep === node.step ? 16 : 11}
                      fill={activeStageStep === node.step ? '#EA580C' : '#FFFFFF'}
                      stroke="#0B2545"
                      strokeWidth="2.5"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={activeStageStep === node.step ? '#FFFFFF' : '#0B2545'}
                    >
                      {node.step}
                    </text>
                    <text y="32" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0B2545">
                      {node.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-xs font-mono-tabular text-slate-500">
                步驟 0{activeStage.step} · {activeStage.location}
              </div>
              <h3 className="text-xl font-bold text-[#0B2545]">{activeStage.title}</h3>
              <div className="text-sm font-semibold text-[#EA580C]">{activeStage.mechanism}</div>
              <p className="text-sm text-slate-600 leading-relaxed">{activeStage.detail}</p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-200 flex justify-between">
              <button
                type="button"
                onClick={() => setActiveStageStep((p) => (p > 1 ? p - 1 : 4))}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                上一步
              </button>
              <button
                type="button"
                onClick={() => setActiveStageStep((p) => (p < 4 ? p + 1 : 1))}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#0284C7] text-white rounded-lg hover:bg-[#0369A1] cursor-pointer"
              >
                下一站 →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · 海廢的三大致命威脅（圖解為主、極簡文字） */}
      <section className="space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <div className="text-xs font-medium text-[#EA580C]">02 · 生態衝擊視覺圖解</div>
          <h2 className="text-2xl font-bold text-[#0B2545]">三大致命威脅</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {THREE_FATAL_THREATS.map((threat) => (
            <div
              key={threat.index}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
            >
              <ThreatVisualSVG index={threat.index} />
              <div>
                <div className="text-xs font-mono-tabular text-slate-500">
                  {threat.index} · {threat.mechanism}
                </div>
                <h3 className="text-lg font-bold text-[#0B2545] mt-0.5">{threat.title}</h3>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          03 · 五大分類深度解密：海洋背景圖 + 會動的魚 + 五大垃圾圖片
          鼠標移到垃圾圖片放大，點擊跳轉到連結的分類專頁
         ===================================================================== */}
      <section id="five-waste-catalog" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs font-medium text-[#0284C7]">
              03 · 五大分類深度解密（點擊卡片逐一講解）
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#0B2545]">
              海洋垃圾五大分類圖鑑與台灣實證
            </h2>
          </div>
          <span className="text-xs text-slate-600">
            游動魚類可點擊認識品種 · 滑鼠移至垃圾圖片放大 · 點擊跳轉專頁
          </span>
        </div>

        {/* 海洋背景場景舞台 */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-[#082F49] min-h-[540px] flex flex-col justify-between p-6 md:p-8">
          {/* 海洋海底背景圖片 */}
          {!backdropImgError && (
            <img
              src={OCEAN_CATALOG_BACKDROP}
              alt="深海陽光與珊瑚礁海底背景"
              referrerPolicy="no-referrer"
              onError={() => setBackdropImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#082F49]/55 via-[#082F49]/35 to-[#082F49]/85 pointer-events-none" />

          {/* 會動的魚層（可點擊查看魚種與生物資訊） */}
          <div className="relative z-10 h-28 overflow-hidden pointer-events-none">
            <button
              type="button"
              onClick={() => setActiveSprite(SWIMMING_OCEAN_CREATURES[0])}
              title="點擊查看魚類品種"
              className="pointer-events-auto absolute top-2 left-0 animate-swim-right cursor-pointer hover:scale-125 transition-transform"
            >
              <MarineCreatureSVG kind="clownfish" className="w-11 h-11 drop-shadow" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSprite(SWIMMING_OCEAN_CREATURES[2])}
              title="點擊查看海豚品種"
              style={{ animationDelay: '-9s' }}
              className="pointer-events-auto absolute top-8 left-0 animate-swim-left cursor-pointer hover:scale-125 transition-transform"
            >
              <div className="-scale-x-100">
                <MarineCreatureSVG kind="dolphin" className="w-14 h-14 drop-shadow" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSprite(SWIMMING_OCEAN_CREATURES[1])}
              title="點擊查看海龜品種"
              style={{ animationDelay: '-14s' }}
              className="pointer-events-auto absolute top-14 left-0 animate-swim-right-slow cursor-pointer hover:scale-125 transition-transform"
            >
              <MarineCreatureSVG kind="turtle" className="w-12 h-12 drop-shadow" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSprite(SWIMMING_OCEAN_CREATURES[3])}
              title="點擊查看水母品種"
              style={{ animationDelay: '0.8s' }}
              className="pointer-events-auto absolute top-4 right-16 animate-ocean-drift cursor-pointer hover:scale-125 transition-transform"
            >
              <MarineCreatureSVG kind="jellyfish" className="w-10 h-10 drop-shadow" />
            </button>
          </div>

          {/* 場景導覽文字提示 */}
          <div className="relative z-10 text-center text-white mb-6">
            <h3 className="text-xl md:text-2xl font-bold drop-shadow-sm">
              探索潛藏在海中的五大類海洋廢棄物
            </h3>
            <p className="text-xs md:text-sm text-sky-100 mt-1">
              滑鼠移到垃圾圖片即可放大檢視，點擊圖片跳轉至該分類的台灣實證與解說頁面
            </p>
          </div>

          {/* 五大垃圾圖片互動區（懸停放大 + 點擊跳轉專頁連結） */}
          <div className="relative z-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {WASTE_CATEGORIES.map((cat) => (
              <a
                key={cat.id}
                href={`#/category/${cat.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  openCategoryDetailPage(cat.id);
                }}
                className="group bg-white/95 rounded-2xl overflow-hidden border border-white/60 shadow-lg flex flex-col justify-between transition-transform duration-300 hover:scale-105 hover:z-30 focus-visible:outline-2 focus-visible:outline-white"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#082F49]">
                  <ResilientCategoryImage
                    categoryId={cat.id}
                    imagePath={cat.imagePath}
                    alt={cat.name}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#082F49]/70 via-transparent to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white text-[11px] font-mono-tabular">
                    <span>{cat.indexNumber}</span>
                    <span>{cat.decompositionYearsLabel}</span>
                  </div>
                </div>

                <div className="p-3.5 flex flex-col justify-between flex-1">
                  <div>
                    <h4 className="text-sm font-bold text-[#0B2545] group-hover:text-[#0284C7] transition-colors">
                      {cat.name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {cat.representativeItems.slice(0, 3).join(' · ')}
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0284C7]">
                    <span>進入分類專頁</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
