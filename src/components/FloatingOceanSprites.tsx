import React from 'react';
import { X, ArrowRight } from 'lucide-react';
import { WASTE_CATEGORIES, WasteCategoryId } from '../data/oceanCurriculum';
import {
  MarineCreatureKind,
  MarineCreatureSVG,
  TrashItemKind,
  TrashItemSVG,
} from './OceanVisuals';

export interface InteractiveSpriteItem {
  id: string;
  type: 'trash' | 'animal';
  name: string;
  // 垃圾專用欄位
  categoryId?: WasteCategoryId;
  briefHazard?: string;
  trashKind?: TrashItemKind;
  // 動物專用欄位
  species?: string;
  habitatNote?: string;
  creatureKind?: MarineCreatureKind;
}

export const AMBIENT_OCEAN_SPRITES: (InteractiveSpriteItem & {
  positionClass: string;
  delayStyle: string;
})[] = [
  {
    id: 'amb-bottle',
    type: 'trash',
    name: '寶特瓶',
    categoryId: 'plastic',
    briefHazard: '自然分解需 450～600 年，漂浮表層遮蔽陽光並可能裂解成微塑膠。',
    trashKind: 'pet_bottle',
    positionClass: 'top-28 left-3 xl:left-6',
    delayStyle: '0s',
  },
  {
    id: 'amb-turtle',
    type: 'animal',
    name: '綠蠵龜',
    species: 'Chelonia mydas · 瀕危海生爬蟲類',
    habitatNote: '台灣小琉球與蘭嶼常見海龜，常把漂浮塑膠袋誤認為水母吞食。',
    creatureKind: 'turtle',
    positionClass: 'top-44 right-3 xl:right-6',
    delayStyle: '1.2s',
  },
  {
    id: 'amb-straw',
    type: 'trash',
    name: '塑膠吸管',
    categoryId: 'single_use',
    briefHazard: '極易刺傷海龜鼻腔，接觸珊瑚礁會使罹病率暴增至 89%。',
    trashKind: 'plastic_straw',
    positionClass: 'top-[54%] left-3 xl:left-6',
    delayStyle: '2.1s',
  },
  {
    id: 'amb-clownfish',
    type: 'animal',
    name: '眼斑海葵魚（小丑魚）',
    species: 'Amphiprion ocellaris · 雀鯛科珊瑚礁魚類',
    habitatNote: '棲息於墾丁與綠島珊瑚礁海葵間，依賴乾淨無塑膠覆蓋的礁盤。',
    creatureKind: 'clownfish',
    positionClass: 'top-[62%] right-3 xl:right-6',
    delayStyle: '0.7s',
  },
  {
    id: 'amb-net',
    type: 'trash',
    name: '幽靈漁網',
    categoryId: 'fishing',
    briefHazard: '深海存留超過 600 年，無差別纏繞鯨豚與海龜導致溺斃。',
    trashKind: 'ghost_net',
    positionClass: 'bottom-24 left-3 xl:left-6',
    delayStyle: '1.8s',
  },
  {
    id: 'amb-dolphin',
    type: 'animal',
    name: '台灣白海豚',
    species: 'Sousa chinensis · 極度瀕危鯨豚類',
    habitatNote: '棲息於台灣西部淺海河口，深受漁網纏繞與微塑膠食物鏈威脅。',
    creatureKind: 'dolphin',
    positionClass: 'bottom-20 right-3 xl:right-6',
    delayStyle: '2.6s',
  },
];

export const SWIMMING_OCEAN_CREATURES: InteractiveSpriteItem[] = [
  {
    id: 'swim-clownfish',
    type: 'animal',
    name: '眼斑海葵魚（小丑魚）',
    species: 'Amphiprion ocellaris · 雀鯛科珊瑚礁魚類',
    habitatNote: '與海葵共生，對水質與微塑膠污染相當敏感。',
    creatureKind: 'clownfish',
  },
  {
    id: 'swim-turtle',
    type: 'animal',
    name: '綠蠵龜',
    species: 'Chelonia mydas · 海龜科洄游爬蟲類',
    habitatNote: '靠肺部呼吸，被幽靈漁網纏住會無法浮出水面換氣。',
    creatureKind: 'turtle',
  },
  {
    id: 'swim-dolphin',
    type: 'animal',
    name: '瓶鼻海豚',
    species: 'Tursiops truncatus · 海豚科海洋哺乳類',
    habitatNote: '位於海洋食物鏈高階，體內容易累積微塑膠吸附的毒素。',
    creatureKind: 'dolphin',
  },
  {
    id: 'swim-jellyfish',
    type: 'animal',
    name: '海月水母',
    species: 'Aurelia aurita · 羊鬚水母科刺絲胞動物',
    habitatNote: '外型與漂浮透明塑膠袋幾乎一模一樣，常讓海龜陷入致命誤食陷阱。',
    creatureKind: 'jellyfish',
  },
];

export const SpriteDetailPopover: React.FC<{
  sprite: InteractiveSpriteItem | null;
  onClose: () => void;
  onOpenCategoryPage?: (categoryId: WasteCategoryId) => void;
}> = ({ sprite, onClose, onOpenCategoryPage }) => {
  if (!sprite) return null;

  const category = sprite.categoryId
    ? WASTE_CATEGORIES.find((c) => c.id === sprite.categoryId)
    : null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 w-[300px] sm:w-[330px] bg-white border border-slate-300 rounded-2xl p-4 shadow-xl"
      role="dialog"
      aria-label={sprite.name}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-xl bg-sky-50 border border-sky-200 shrink-0">
            {sprite.type === 'trash' && sprite.trashKind ? (
              <TrashItemSVG kind={sprite.trashKind} />
            ) : sprite.creatureKind ? (
              <MarineCreatureSVG kind={sprite.creatureKind} className="w-11 h-11" />
            ) : null}
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#0284C7]">
              {sprite.type === 'trash' ? '海洋垃圾圖鑑卡片' : '海洋生物檔案'}
            </div>
            <h4 className="text-base font-bold text-[#0B2545]">{sprite.name}</h4>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉互動卡片"
          className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {sprite.type === 'trash' ? (
        <div className="mt-3 space-y-2.5">
          {category && (
            <div className="text-xs font-semibold text-[#EA580C]">
              所屬分類：{category.indexNumber}. {category.name}
            </div>
          )}
          <p className="text-xs text-slate-700 leading-relaxed">{sprite.briefHazard}</p>
          {category && onOpenCategoryPage && (
            <button
              type="button"
              onClick={() => {
                onOpenCategoryPage(category.id);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C] cursor-pointer"
            >
              <span>前往「{category.shortName}」專頁</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-1.5">
          <div className="text-xs font-semibold text-emerald-700">
            品種：{sprite.species}
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">{sprite.habitatNote}</p>
        </div>
      )}
    </div>
  );
};

export const AmbientFloatingOceanLayer: React.FC<{
  onSelectSprite: (sprite: InteractiveSpriteItem) => void;
}> = ({ onSelectSprite }) => {
  return (
    <div
      className="hidden lg:block fixed inset-0 pointer-events-none z-30 overflow-hidden"
      aria-label="背景動態海洋生物與海廢互動圖層"
    >
      {AMBIENT_OCEAN_SPRITES.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelectSprite(item)}
          style={{ animationDelay: item.delayStyle }}
          title={`點擊查看「${item.name}」`}
          className={`pointer-events-auto fixed ${item.positionClass} animate-ocean-drift opacity-75 hover:opacity-100 hover:scale-125 transition-all duration-200 cursor-pointer p-1.5 rounded-full bg-white/75 backdrop-blur-xs border border-sky-200/80 shadow-sm`}
        >
          <div className="scale-75 origin-center">
            {item.type === 'trash' && item.trashKind ? (
              <TrashItemSVG kind={item.trashKind} />
            ) : item.creatureKind ? (
              <MarineCreatureSVG kind={item.creatureKind} className="w-11 h-11" />
            ) : null}
          </div>
        </button>
      ))}
    </div>
  );
};
