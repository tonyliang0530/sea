/**
 * 海洋守護者 Ocean Guardians — 課程圖鑑與題庫資料模組
 *
 * 【系統架構與未來擴充說明】
 * 目前題庫與課程資料定義於前端靜態模組中，並透過 localStorage 暫存教師自訂題目與作答統計。
 * 若未來需改為學校共編題庫或雲端同步：
 * 1. 可將 DEFAULT_QUIZ_QUESTIONS 移至後端資料庫（如 Firestore 或 Cloud SQL）。
 * 2. 透過 REST API（GET /api/questions、POST /api/questions）取代目前的本地初始化陣列。
 */

export type WasteCategoryId =
  | 'plastic'
  | 'fishing'
  | 'single_use'
  | 'metal_glass'
  | 'microplastic';

export interface NewsEvidence {
  source: string;
  title: string;
  summary: string;
  keyTakeaway: string;
  discussionPrompt: string;
}

export interface VideoExample {
  title: string;
  channel: string;
  youtubeId: string;
  keyMessage: string;
  classroomQuestion: string;
}

export interface HazardPoint {
  title: string;
  description: string;
}

export interface WasteCategoryInfo {
  id: WasteCategoryId;
  indexNumber: string;
  name: string;
  shortName: string;
  tagline: string;
  decompositionTime: string;
  decompositionYearsLabel: string;
  representativeItems: string[];
  pathway: string;
  hazards: HazardPoint[];
  guardianAction: string;
  taiwanData: string;
  taiwanStatHighlight: string;
  newsEvidence: NewsEvidence[];
  videoExample: VideoExample;
  imagePath: string | null;
  accentHex: string;
  binCode: string;
}

export interface LandToSeaStage {
  step: number;
  title: string;
  location: string;
  mechanism: string;
  detail: string;
}

export interface ThreatSummary {
  index: string;
  title: string;
  mechanism: string;
  impact: string;
}

export interface QuizQuestion {
  id: string;
  theme: WasteCategoryId;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  totalAttempts: number;
  wrongAttempts: number;
  isCustom?: boolean;
}

export const HERO_OCEAN_IMAGE = '/src/assets/images/hero_ocean_guardians_1796621691851.jpg';
export const OCEAN_CATALOG_BACKDROP = '/src/assets/images/ocean_catalog_backdrop_1796622783128.jpg';

export const LAND_TO_SEA_STAGES: LandToSeaStage[] = [
  {
    step: 1,
    title: '校園與街道起點',
    location: '都市生活圈 / 校園周邊',
    mechanism: '隨手丟棄或爆滿的回收箱',
    detail:
      '超過 80% 的海洋垃圾來自陸地。即使居住在遠離海岸的內陸城市，在教室外、街道旁隨手棄置或未蓋緊的塑膠包裝，就是海廢漂流的第一站。',
  },
  {
    step: 2,
    title: '風力搬運進入水溝',
    location: '馬路邊緣與排水溝蓋',
    mechanism: '輕量化塑膠極易被風吹落',
    detail:
      '塑膠袋、吸管、零食包裝重量輕、受風面積大，一陣強風就會將它們吹進路旁的排水溝格柵，躲在看不見的溝渠深處。',
  },
  {
    step: 3,
    title: '暴雨沖刷匯入河川',
    location: '雨水下水道與都市溪流',
    mechanism: '午後雷陣雨強勁水流帶動',
    detail:
      '台灣常見的午後雷陣雨或颱風豪雨，會瞬間沖刷下水道，將囤積的垃圾推入淡水河、烏溪等主要河川中游與下游。',
  },
  {
    step: 4,
    title: '抵達出海口進入大海',
    location: '河口濕地與台灣周邊海域',
    mechanism: '隨潮汐與洋流擴散全球',
    detail:
      '順流抵達出海口後，垃圾正式成為「海洋廢棄物」。隨著黑潮與季風洋流漂浮、沉降或碎裂，威脅海龜、鯨豚與整個海洋食物鏈。',
  },
];

export const THREE_FATAL_THREATS: ThreatSummary[] = [
  {
    index: '01',
    title: '誤食致死',
    mechanism: '錯把塑膠當成天然獵物',
    impact:
      '海洋生物將透明塑膠袋誤認為水母、或將碎片當成魚卵吞下肚。無法消化的塑膠塞滿胃部產生「假飽足感」，最終導致營養不良與飢餓死亡。',
  },
  {
    index: '02',
    title: '致命纏繞',
    mechanism: '受困於無形的尼龍陷阱',
    impact:
      '鯨豚、海龜、海鳥與鯊魚被廢棄漁網或釣魚線纏繞，越掙扎勒得越緊。不僅造成皮肉潰爛斷肢，更讓肺呼吸的動物無法浮出水面換氣而溺斃。',
  },
  {
    index: '03',
    title: '棲地破壞與食物鏈反撲',
    mechanism: '覆蓋珊瑚礁與毒素濃縮放大',
    impact:
      '沉入海底的垃圾覆蓋珊瑚礁破壞生態並使罹病率暴增；碎裂後的微塑膠吸附重金屬與環境荷爾蒙，經浮游生物、小魚、大魚層層累積，最終回到人類餐桌。',
  },
];

export const WASTE_CATEGORIES: WasteCategoryInfo[] = [
  {
    id: 'plastic',
    indexNumber: '01',
    name: '日常塑膠垃圾',
    shortName: '日常塑膠',
    tagline: '數量最多、百年不腐的頭號公敵',
    decompositionTime: '塑膠袋約需 10～30 年；寶特瓶則需要長達 450～600 年 才會碎裂分解，代表人類歷史上製造出的第一批塑膠，至今仍存在於地球上。',
    decompositionYearsLabel: '450～600 年',
    representativeItems: ['寶特瓶', '塑膠袋', '手搖飲料杯', '塑膠瓶蓋', '塑膠吸管'],
    pathway:
      '日常生活中最常使用的容器與包裝，因重量輕、體積大，沒丟進垃圾桶或回收箱滿出來時，極易被風吹落水溝，隨雨水沖進河川並流入大海。',
    hazards: [
      {
        title: '海龜的致命誤會',
        description:
          '漂浮在海中的透明塑膠袋，外型與海龜最愛吃的「水母」幾乎一模一樣。海龜吞食後無法消化，胃部塞滿塑膠產生「假飽足感」，最後活活餓死。',
      },
      {
        title: '阻隔陽光與氣體',
        description:
          '大量塑膠漂浮在海面形成垃圾帶，會遮蔽陽光穿透，影響海洋藻類與浮游植物的光合作用，連帶降低海洋產氧量。',
      },
    ],
    guardianAction:
      '出門自備環保水壺與購物袋，買手搖飲使用環保杯，並確實將寶特瓶「沖洗、壓扁、蓋好瓶蓋」投入回收桶，防止瓶蓋脫落成為海鳥誤食的兇手。',
    taiwanData:
      '根據海洋保育署統計，僅 2025 年前三季在新北市海岸清出的海廢中，光是一般民眾丟棄的寶特瓶就高達 73 公噸。',
    taiwanStatHighlight: '73 公噸寶特瓶（2025 前三季新北單區）',
    newsEvidence: [
      {
        source: '綠色和平',
        title: '海洋污染有哪些？塑膠垃圾、重金屬、石油、採礦與噪音正威脅海洋',
        summary:
          '指出大量塑膠袋與寶特瓶漂浮在海中時，外型極似水母或魚類，容易被海龜、鯨豚及海鳥誤認為食物吞下肚。這些無法消化的塑膠會堵塞動物的消化道，使牠們產生飽足感卻無法吸收營養，最終活活餓死。',
        keyTakeaway: '海龜等海洋生物無法分辨海中漂浮的透明塑膠袋與水母，假飽足感是致死主因。',
        discussionPrompt: '如果我們在班上買飲料後把瓶蓋和瓶身分開丟，對海鳥會造成什麼額外風險？',
      },
      {
        source: '海洋環境專題報導',
        title: '你不可不知的危機-海洋廢棄塑膠',
        summary:
          '剖析寶特瓶、塑膠袋等日常塑膠在自然環境中需要數百年才能分解。漂流於海洋表層的塑膠垃圾不僅會遮蔽陽光影響海洋浮游植物行光合作用，更容易纏繞海洋生物的頸部與四肢，造成割傷、感染甚至無法浮上水面換氣而溺斃。',
        keyTakeaway: '表層塑膠會阻擋浮游植物光合作用，影響全球氧氣循環與海洋基礎生產力。',
        discussionPrompt: '一個寶特瓶需要 450 年才碎裂，這代表什麼樣的跨世代環境責任？',
      },
    ],
    videoExample: {
      title: '虎鯨差點吃下「水母」？！真相竟然是塑膠袋…（社畜虎鯨的迷因日常）',
      channel: '社畜虎鯨的迷因日常',
      youtubeId: 'ep6nXQoCblc',
      keyMessage: '以貼近國中生語彙的情境短片，呈現掠食者與海龜誤認塑膠袋為獵物的危險瞬間。',
      classroomQuestion: '影片中的海洋生物為什麼會把人類的塑膠袋當成美味食物？我們能從源頭改變什麼？',
    },
    imagePath: '/src/assets/images/category_plastic_bottle_photo_1796622785432.jpg',
    accentHex: '#0284C7',
    binCode: 'BIN-01',
  },
  {
    id: 'fishing',
    indexNumber: '02',
    name: '漁業廢棄物',
    shortName: '漁業廢棄物',
    tagline: '對大型海洋生物殺傷力最強',
    decompositionTime: '現代漁網多由高強度尼龍製成，在深海中極難分解，可存留長達 600 年以上；保麗龍則幾乎不會自然分解，只會不斷碎裂成白色顆粒。',
    decompositionYearsLabel: '600 年以上',
    representativeItems: ['廢棄漁網', '釣魚線', '保麗龍浮球', '塑膠浮筒', '蟹籠'],
    pathway:
      '漁船在海上作業時因風浪大導致漁網勾住礁石斷裂、養殖蚵棚的保麗龍浮具被颱風大浪打散，或是釣客隨手剪斷遺留的釣魚線。',
    hazards: [
      {
        title: '幽靈捕撈（Ghost Fishing）',
        description:
          '漂流在海中的廢棄漁網就像無形的死神，會持續纏繞路過的鯨豚、海龜、鯊魚與海鳥。被纏住的生物無法游動覓食，鯨豚與海龜更會因為無法浮出水面換氣而溺斃，或被尼龍線深深勒進皮肉導致潰爛斷肢。',
      },
      {
        title: '白色雪花危機',
        description:
          '老舊保麗龍受海浪拍打後會碎成無數白色小顆粒，被魚類與海鳥當成魚卵吞食，且因體積細小極難清理。',
      },
    ],
    guardianAction:
      '支持選購「永續海鮮」與友善漁法漁獲，在海邊釣魚或遊玩時，務必將釣魚線、魚鉤與隨身裝備全數帶走。',
    taiwanData:
      '研究調查顯示，台灣海灘垃圾有近七成與漁業活動相關，海岸邊的保麗龍浮球數量甚至比寶特瓶多出三倍；2025 年前三季光是新北市清出的廢棄漁網與漁具就高達 150 公噸，重量是寶特瓶的兩倍以上。',
    taiwanStatHighlight: '150 公噸漁網漁具（寶特瓶重量的 2 倍+）',
    newsEvidence: [
      {
        source: '公視《我們的島》',
        title: '管不住的漁網 海中漂流成生態殺手',
        summary:
          '深入追蹤遺失或棄置在海中的「幽靈漁網（鬼網）」，這些堅韌的尼龍網具會在海中持續漂流數十年，無差別地纏繞、勒死魚群、海龜與海豚；同時也會覆蓋在海底珊瑚礁上，阻絕陽光與水流，導致整片珊瑚白化死亡。',
        keyTakeaway: '「幽靈漁網」即使失去漁船控制，仍會在海中數十年持續執行無差別捕殺。',
        discussionPrompt: '為什麼廢棄漁網比單純的塑膠袋更容易造成鯨豚、海龜立即性的死亡？',
      },
      {
        source: '海洋保育觀察報導',
        title: '隱形的海洋劊子手——幽靈漁網對海洋生物的無差別攻擊',
        summary:
          '說明廢棄漁網與釣魚線對大型海洋生物殺傷力最強，一旦鯨豚、海龜或鯊魚被纏住，越掙扎會勒得越緊，最終因無法覓食、行動受限或無法浮出水面呼吸而痛苦死亡，形成海洋中不斷循環的「死亡陷阱」。',
        keyTakeaway: '被纏繞後的動物死於海底或漂流腐爛後，漁網還會繼續浮起纏住下一個受害者。',
        discussionPrompt: '台灣四面環海，除了政府推動漁網實名制與回收，消費者的海鮮選擇能怎麼幫忙？',
      },
    ],
    videoExample: {
      title: '【生態環保】 沙灘上的海龜爺爺 | 海洋塑膠垃圾的危機｜EP1（FORMOSA !）',
      channel: 'FORMOSA !',
      youtubeId: '9dLdHIi_Xtk',
      keyMessage: '透過台灣海岸的真實故事，看見漁業廢棄物與保麗龍如何影響洄游海龜的棲息地。',
      classroomQuestion: '養殖漁業使用的保麗龍浮球被颱風吹散後，為什麼會變得幾乎無法完全清理？',
    },
    imagePath: '/src/assets/images/category_fishing_gear_1796621692646.jpg',
    accentHex: '#0F766E',
    binCode: 'BIN-02',
  },
  {
    id: 'single_use',
    indexNumber: '03',
    name: '生活一次性包裝與垃圾',
    shortName: '一次性包裝',
    tagline: '最貼近國中生日常的隱形殺手',
    decompositionTime: '口香糖與糖果紙約需 5 年；菸蒂濾嘴由醋酸纖維素（一種塑膠）製成，需 10～15 年；厚實的複合材質零食包裝袋與免洗餐具則需數十年至百年。',
    decompositionYearsLabel: '10～100 年',
    representativeItems: ['塑膠吸管', '免洗餐具', '零食包裝袋', '濕紙巾', '打火機', '菸蒂'],
    pathway:
      '校園福利社消費、放學買外帶小吃、海邊觀光遊憩後隨手丟棄，經由城市排水系統與河川帶入海洋。',
    hazards: [
      {
        title: '海鳥的餵食悲劇',
        description:
          '色彩鮮豔的零食包裝、打火機與瓶蓋碎片，常被海鳥誤認為小魚或蝦子吞食，甚至帶回巢穴餵給雛鳥，造成幼鳥胃部被塑膠塞滿而大量死亡。',
      },
      {
        title: '化學毒素與珊瑚病變',
        description:
          '一根菸蒂含有尼古丁與重金屬，泡在海水中足以毒死一公升水中的小魚；一次性塑膠更會釋放環境荷爾蒙，並使珊瑚礁大幅罹病。',
      },
    ],
    guardianAction:
      '校園午餐與外食自備環保餐具、拒絕使用一次性吸管、少買過度包裝的零食，並養成「垃圾不落地、隨手帶走」的習慣。',
    taiwanData:
      '根據歷年台灣國際淨灘行動（ICC）統計，前十大海洋廢棄物中有高達 8 成與「飲食外帶」相關，包括免洗餐具、塑膠吸管、飲料杯與食品包裝袋，顯示日常飲食習慣是台灣海廢的主要來源之一。',
    taiwanStatHighlight: '前十大海廢有 8 成與飲食外帶相關',
    newsEvidence: [
      {
        source: 'CSR@天下',
        title: '禁塑膠吸管能拯救海洋嗎？',
        summary:
          '揭露塑膠吸管、免洗餐具等一次性包裝除了會插傷或勒死海龜、海鳥外，在海水中分解過程還會釋放雙酚A（BPA）等環境荷爾蒙與致癌毒素；科學研究更證實，當這類塑膠垃圾卡在珊瑚礁上時，會使珊瑚礁的罹病率從 4% 暴增至 89%。',
        keyTakeaway: '塑膠垃圾接觸珊瑚礁會刮傷組織並阻隔氧氣，使珊瑚罹病率從 4% 暴增至 89%。',
        discussionPrompt: '只禁用塑膠吸管夠嗎？我們每天在福利社或手搖飲店還能減少哪幾種外帶垃圾？',
      },
      {
        source: '綠色和平',
        title: '你我一時的方便 海洋永久的不便',
        summary:
          '探討塑膠吸管、一次性飲料杯與零食包裝袋因重量輕、體積小，極易隨風吹入排水溝並流入大海。這些無法回收的一次性複合包裝在海中破裂後，不僅造成生物誤食窒息，其表面附著的化學添加劑更會毒害海洋生態系。',
        keyTakeaway: '很多零食袋屬於「鋁箔＋塑膠複合材質」，實務上極難回收再製。',
        discussionPrompt: '如果每天省下一支吸管與一個塑膠湯匙，全班一學期可以減少多少件潛在海廢？',
      },
    ],
    videoExample: {
      title: '吸管怎麼會跑到海龜鼻子裡（環保30 - 清淨在源頭 簡約好生活）',
      channel: '環保30 清淨在源頭',
      youtubeId: 'K-IxDPvNQlc',
      keyMessage: '從真實海龜鼻孔卡住塑膠吸管的震撼救援畫面，反思一次性用品的源頭減量。',
      classroomQuestion: '為什麼許多人認為「只不過是一支小吸管」，最後卻造成海洋動物極大痛苦？',
    },
    imagePath: '/src/assets/images/category_single_use_1796621693253.jpg',
    accentHex: '#EA580C',
    binCode: 'BIN-03',
  },
  {
    id: 'metal_glass',
    indexNumber: '04',
    name: '金屬及玻璃',
    shortName: '金屬與玻璃',
    tagline: '沉入海底的尖銳陷阱',
    decompositionTime: '鋁罐在自然環境中需要 100～200 年 才會完全氧化分解；玻璃瓶則需要驚人的 100 萬年（在人類的時間尺度下幾乎永遠不會消失）。',
    decompositionYearsLabel: '玻璃高達 100 萬年',
    representativeItems: ['生鏽鐵鋁罐', '廢棄罐頭', '碎玻璃瓶', '廢棄電池', '五金零件'],
    pathway:
      '人類在海灘烤肉聚會遺留、船舶棄置，或隨暴雨洪水沖刷入海的家庭廢棄物。',
    hazards: [
      {
        title: '割傷危機',
        description:
          '破碎的玻璃瓶與生鏽銳利的鐵鋁罐邊緣，在海浪翻滾下如同刀片，極易割傷在海底覓食的魚類、章魚、螃蟹與海龜，也對淨灘志工造成嚴重的安全威脅。',
      },
      {
        title: '破壞底棲環境與重金屬污染',
        description:
          '金屬與玻璃重量重，會直接沉入海底覆蓋珊瑚礁與海草床，阻礙生物棲息；生鏽的金屬與廢電池更會釋出重金屬毒害底泥生物。',
      },
    ],
    guardianAction:
      '玻璃與鋁罐雖然最難自然分解，卻是地球上少數可以「100% 無限次循環回收」且品質不減的黃金資源！飲用完畢後務必清洗並投入資源回收桶，讓它們重新變回新產品。',
    taiwanData:
      '根據荒野保護協會與環境團體海廢快篩調查，在台灣的遊憩型海灘與港口周邊，玻璃瓶與鐵鋁罐常年穩居前五大常見海廢，且多集中於遊客烤肉、垂釣與夜遊熱點，破碎後極難透過一般淨灘完全清除。',
    taiwanStatHighlight: '遊憩海灘前五大海廢（破碎後極難清除）',
    newsEvidence: [
      {
        source: '荒野保護協會',
        title: '你腳底下的海岸安全嗎？荒野保護協會揭露台灣安全海岸排名',
        summary:
          '調查指出台灣多處海岸線散落大量酒瓶碎玻璃與生鏽金屬罐，這些尖銳物不僅對淨灘志工與戲水民眾構成直接割傷威脅，更潛藏在潮間帶沙灘中，容易劃傷爬上岸產卵的母海龜、剛孵化的小海龜以及底棲蟹類等生物。',
        keyTakeaway: '海邊碎玻璃不僅傷害遊客雙腳，更威脅夜間上岸產卵的母海龜與幼龜。',
        discussionPrompt: '玻璃與鋁罐在陸地上明明是最容易 100% 回收的材料，為什麼海邊還是常常出現？',
      },
      {
        source: 'PeoPo 公民新聞',
        title: '淨灘撿回玻璃碎片 倪苑茹將海廢做成首飾',
        summary:
          '報導指出遭人隨意丟棄在海邊的玻璃瓶罐，經過海浪翻滾破碎後形成銳利邊角，在尚未被海水磨平前是海岸邊極具危險性的隱形殺手，極易造成海鳥與海洋生物腳蹼、軀體受創感染。',
        keyTakeaway: '即使玻璃碎片未來會磨成圓潤海玻璃，在此之前的數年都是危險的利刃。',
        discussionPrompt: '去海邊烤肉或露營時，為什麼一定要檢查並帶走所有玻璃瓶與金屬罐？',
      },
    ],
    videoExample: {
      title: '環境教育宣導微電影－海灘垃圾',
      channel: '環境教育微電影精選',
      youtubeId: 'rPpQ4co_71U',
      keyMessage: '呈現海邊遊憩遺留玻璃瓶罐與金屬垃圾對潮間帶生態與海岸安全的直接危害。',
      classroomQuestion: '在回收體系中，金屬與玻璃最大的優勢是什麼？我們怎麼做才能不讓它們進到海裡？',
    },
    imagePath: '/src/assets/images/category_metal_glass_1796621694235.jpg',
    accentHex: '#475569',
    binCode: 'BIN-04',
  },
  {
    id: 'microplastic',
    indexNumber: '05',
    name: '隱形殺手「微塑膠」',
    shortName: '微塑膠',
    tagline: '肉眼看不見的食物鏈反撲',
    decompositionTime: '幾乎不會消失，只會不斷分裂成更微小的「奈米塑膠」，永久存在於水體、土壤與生物體內。',
    decompositionYearsLabel: '幾乎永不消失',
    representativeItems: [
      '直徑 < 5mm 塑膠碎片',
      '人造衣物聚酯纖維',
      '輪胎磨損微粒',
      '工業塑膠原料顆粒 (Nurdles)',
    ],
    pathway:
      '分為兩大來源——初級微塑膠（洗衣服時脫落的聚酯纖維，每洗一件合成纖維衣物就會釋放高達 1,900 條微小塑膠纖維；以及汽車行駛時輪胎磨損產生的微粒）與次級微塑膠（前四大類大型塑膠垃圾在海中經陽光紫外線照射、海浪拍打碎裂而成）。',
    hazards: [
      {
        title: '有毒海綿',
        description:
          '微塑膠表面具有親油性，會像海綿一樣吸附海水中的農藥、重金屬與環境荷爾蒙（如戴奧辛）。',
      },
      {
        title: '生物放大效應與回到人類餐桌',
        description:
          '浮游生物與貝類誤食微塑膠 → 小魚吃掉大量浮游生物 → 大型掠食魚類（如鮪魚、鮭魚）吃掉無數小魚。毒素與微塑膠在食物鏈頂端高度濃縮，最終被人類吃進肚子裡，可能干擾內分泌與免疫系統。',
      },
    ],
    guardianAction:
      '從源頭減少使用任何一次性塑膠（避免產生次級微塑膠）、多穿著天然棉麻材質衣物，並在洗衣機加裝微纖維濾網。',
    taiwanData:
      '中央研究院調查北台灣淡水河與台中烏溪，發現採集到的微塑膠有 71% 小於 1 mm，主要經由雨水下水道排入河川並流向大海；綠色和平研究更發現，連金門保育類動物歐亞水獺的排遺中，都有近 80% 檢出微塑膠；現代人平均每天甚至可能吃進多達 5 萬個微塑膠微粒。',
    taiwanStatHighlight: '淡水河/烏溪 71% 微塑膠 < 1mm · 水獺排遺近 80% 檢出',
    newsEvidence: [
      {
        source: 'CSRone',
        title: '微塑膠入侵！從環境危機到人體風險，三項防禦策略一次解析',
        summary:
          '最新研究揭露，肉眼難見的微塑膠會附著在海洋浮游植物表面阻擋陽光，削弱海洋吸收二氧化碳的「生物碳幫浦」功能、加劇全球暖化；同時微塑膠會吸附海水中的重金屬與有毒物質，沿著食物鏈不斷放大毒性。',
        keyTakeaway: '微塑膠不只是食安問題，還會減弱海洋吸收二氧化碳的能力，加劇氣候危機。',
        discussionPrompt: '除了海裡碎掉的塑膠，洗衣服跟開車為什麼也會產生微塑膠？',
      },
      {
        source: '環境資訊中心',
        title: '每年最多5萬個微塑膠被吃下肚 研究：攝取大量微塑膠將損害人體細胞',
        summary:
          '說明微塑膠因體積極小，極易被浮游生物、貝類與魚類誤食並累積在體內，最終透過海鮮飲食進入人類體內；實驗證實高濃度的微塑膠會導致細胞壁受損、引發發炎反應與氧化壓力，對海洋生物與人類健康造成雙重威脅。',
        keyTakeaway: '微塑膠會透過貝類與高階掠食魚類進入人體，造成細胞氧化壓力與發炎風險。',
        discussionPrompt: '「生物放大效應」為什麼讓我們人類自己成為最終的受害者？',
      },
    ],
    videoExample: {
      title: '塑膠微粒的故事20150805（看守台灣協會）',
      channel: '看守台灣協會',
      youtubeId: 'pmWip62E1b0',
      keyMessage: '解析微塑膠如何從日常清潔、衣物與大型垃圾裂解進入水循環並累積於生物體內。',
      classroomQuestion: '面對已經小到看不見的微塑膠，為什麼「淨灘」無法解決所有問題，必須從「源頭」行動？',
    },
    imagePath: '/src/assets/images/category_microplastics_1796621693674.jpg',
    accentHex: '#7C3AED',
    binCode: 'BIN-05',
  },
];

/**
 * 課後驗收挑戰預設題庫（共 20 題：五大主題各 4 題，含模擬歷史作答數據）
 * 讓老師開啟頁面即可看到不同主題的錯題率差異與 AI 弱點狙擊加權效果。
 */
export const DEFAULT_QUIZ_QUESTIONS: QuizQuestion[] = [
  // 一、日常塑膠垃圾 (plastic)
  {
    id: 'q-plastic-1',
    theme: 'plastic',
    question: '在海中漂浮的透明塑膠袋，最容易被海龜誤認為哪一種食物吞下肚？',
    options: ['水母', '海帶', '珊瑚蟲', '小蝦'],
    correctIndex: 0,
    explanation: '觀念提醒：透明塑膠袋在海水中漂浮的姿態與水母極為相似，海龜吞食後會產生「假飽足感」而活活餓死。',
    totalAttempts: 36,
    wrongAttempts: 4,
  },
  {
    id: 'q-plastic-2',
    theme: 'plastic',
    question: '一支普通的塑膠寶特瓶，在自然海洋環境中需要多久才會碎裂分解？',
    options: ['約 10 年', '約 50 年', '約 450～600 年', '半年就會被海水溶解'],
    correctIndex: 2,
    explanation: '觀念提醒：寶特瓶需要 450～600 年才會碎裂，代表人類製造的第一批塑膠至今幾乎仍存在地球上。',
    totalAttempts: 40,
    wrongAttempts: 18,
  },
  {
    id: 'q-plastic-3',
    theme: 'plastic',
    question: '回收寶特瓶時，為什麼建議先「沖洗、壓扁、蓋好瓶蓋」再投入回收桶？',
    options: [
      '為了讓瓶子變得更重',
      '防止體積過大溢出，並避免瓶蓋脫落成為海鳥誤食的兇手',
      '因為瓶蓋必須丟進一般垃圾',
      '只是為了讓回收桶看起來整齊',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：小巧鮮豔的瓶蓋若脫落流入大海，極易被海鳥誤認為小魚吞食；壓扁並蓋好瓶蓋能確保完整回收。',
    totalAttempts: 32,
    wrongAttempts: 14,
  },
  {
    id: 'q-plastic-4',
    theme: 'plastic',
    question: '根據海洋保育署統計，2025 年前三季僅新北市海岸清出的「民眾丟棄寶特瓶」就高達多少？',
    options: ['7.3 公噸', '25 公噸', '73 公噸', '500 公斤'],
    correctIndex: 2,
    explanation: '觀念提醒：僅新北市單一區域前三季就清出高達 73 公噸寶特瓶，顯示日常飲水容器的減量與正確回收刻不容緩。',
    totalAttempts: 28,
    wrongAttempts: 19,
  },

  // 二、漁業廢棄物 (fishing)
  {
    id: 'q-fishing-1',
    theme: 'fishing',
    question: '漁船遺失在海中持續漂流、無差別纏繞鯨豚與海龜的尼龍漁網，被稱為什麼？',
    options: ['幽靈漁網（鬼網）', '智慧漁網', '漂流魚屋', '海底蜘蛛網'],
    correctIndex: 0,
    explanation: '觀念提醒：「幽靈漁網（Ghost Fishing）」會在深海存留超過 600 年，持續纏繞並使大型海洋生物無法換氣而溺斃。',
    totalAttempts: 42,
    wrongAttempts: 6,
  },
  {
    id: 'q-fishing-2',
    theme: 'fishing',
    question: '關於台灣海灘上的「漁業廢棄物」現況，下列敘述何者正確？',
    options: [
      '保麗龍浮球很快就會自然溶於海水',
      '台灣海灘垃圾有近七成與漁業活動相關，保麗龍浮球比寶特瓶多出三倍',
      '漁業廢棄物只會影響小型蝦蟹，不會傷害鯨豚',
      '新北市清出的廢棄漁網重量比寶特瓶少很多',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：2025 年前三季新北市清出 150 公噸廢棄漁網漁具，是寶特瓶重量的兩倍以上，對大型生物殺傷力最強。',
    totalAttempts: 30,
    wrongAttempts: 17,
  },
  {
    id: 'q-fishing-3',
    theme: 'fishing',
    question: '養殖蚵棚的老舊「保麗龍浮球」受海浪拍打後，會對海洋魚類與海鳥造成什麼危害？',
    options: [
      '變成可食用的天然鈣質',
      '碎裂成白色雪花狀小顆粒，被誤認為魚卵吞食且極難清理',
      '沈入海底變成人工魚礁',
      '馬上蒸發消失在空氣中',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：保麗龍幾乎不會自然分解，只會碎裂成無數白色小顆粒，形成「白色雪花危機」被魚鳥誤食。',
    totalAttempts: 34,
    wrongAttempts: 9,
  },
  {
    id: 'q-fishing-4',
    theme: 'fishing',
    question: '當鯨豚或海龜被廢棄尼龍釣魚線纏住時，為什麼往往比一般塑膠袋更致命？',
    options: [
      '尼龍線在海水中會發光吸引天敵',
      '動物越掙扎會勒得越緊，導致皮肉潰爛斷肢或無法浮出水面換氣溺斃',
      '尼龍線會在 3 天內溶化黏住魚鰓',
      '只會影響視力而已',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：尼龍材質極具韌性且鋒利，生物掙扎時會越勒越緊，造成窒息與長期痛苦死亡。',
    totalAttempts: 26,
    wrongAttempts: 8,
  },

  // 三、生活一次性包裝 (single_use)
  {
    id: 'q-single-1',
    theme: 'single_use',
    question: '科學研究證實，當一次性塑膠垃圾卡在珊瑚礁上時，會使珊瑚礁的罹病率從 4% 暴增到多少？',
    options: ['15%', '35%', '60%', '89%'],
    correctIndex: 3,
    explanation: '觀念提醒：塑膠覆蓋珊瑚會刮傷表面並阻斷水流與陽光，使珊瑚礁罹病率從 4% 暴增至驚人的 89%！',
    totalAttempts: 38,
    wrongAttempts: 27,
  },
  {
    id: 'q-single-2',
    theme: 'single_use',
    question: '香菸過濾嘴（菸蒂）其實是由醋酸纖維素製成的塑膠，泡在海水中會有什麼恐怖影響？',
    options: [
      '一根菸蒂釋出的尼古丁與重金屬，足以毒死一公升水中的小魚',
      '可以當作魚類的維生素補充',
      '在海裡 1 天就會分解成紙漿',
      '只會飄浮在水面，不會釋放毒素',
    ],
    correctIndex: 0,
    explanation: '觀念提醒：菸蒂需要 10～15 年才會分解，且含有尼古丁與重金屬，對水生生物具有劇烈化學毒性。',
    totalAttempts: 35,
    wrongAttempts: 16,
  },
  {
    id: 'q-single-3',
    theme: 'single_use',
    question: '根據歷年台灣國際淨灘行動（ICC）統計，前十大海洋廢棄物中有高達幾成與「飲食外帶」相關？',
    options: ['2 成', '4 成', '8 成', '不到 1 成'],
    correctIndex: 2,
    explanation: '觀念提醒：高達 8 成前十大海廢來自飲食外帶（吸管、免洗餐具、飲料杯、食品包裝），代表日常減塑最有感！',
    totalAttempts: 31,
    wrongAttempts: 15,
  },
  {
    id: 'q-single-4',
    theme: 'single_use',
    question: '就算學校離海邊很遠，校門口或街上隨手丟棄的零食包裝袋為什麼還是會變成海洋垃圾？',
    options: [
      '被回收車直接倒進海裡',
      '被風吹落排水溝，經午後雷陣雨沖進下水道與河川一路順流進海',
      '因為空氣潮濕自己飛向海邊',
      '城市裡的垃圾不可能進入海洋',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：超過 80% 海洋垃圾來自陸地！排水溝 → 下水道 → 河川 → 出海口，正是陸地垃圾的奇幻漂流路徑。',
    totalAttempts: 44,
    wrongAttempts: 7,
  },

  // 四、金屬與玻璃 (metal_glass)
  {
    id: 'q-metal-1',
    theme: 'metal_glass',
    question: '一個被丟棄在海岸的「玻璃瓶」，在自然環境中大約需要多久才會分解？',
    options: ['50 年', '200 年', '5,000 年', '100 萬年'],
    correctIndex: 3,
    explanation: '觀念提醒：玻璃需要驚人的 100 萬年才會風化分解，在人類時間尺度下幾乎永遠不會消失！',
    totalAttempts: 37,
    wrongAttempts: 21,
  },
  {
    id: 'q-metal-2',
    theme: 'metal_glass',
    question: '金屬罐與玻璃瓶雖然最難自然分解，但它們在資源回收上最大的優勢是什麼？',
    options: [
      '可以 100% 無限次循環回收且品質不減',
      '丟進海裡會變成珊瑚的養分',
      '只要曬太陽就會自動殺菌消毒',
      '回收一次後就必須焚燒處理',
    ],
    correctIndex: 0,
    explanation: '觀念提醒：玻璃與鋁罐是少數能 100% 無限次循環再製的黃金資源，飲用完清洗回收就能避免成為海底利刃。',
    totalAttempts: 33,
    wrongAttempts: 11,
  },
  {
    id: 'q-metal-3',
    theme: 'metal_glass',
    question: '遺留在沙灘與潮間帶的碎玻璃與生鏽鐵鋁罐，會對哪些生物或人群造成直接割傷危機？',
    options: [
      '只會割傷大型鯊魚',
      '爬上岸產卵的母海龜、剛孵化的小海龜、底棲蟹類以及淨灘志工',
      '只會對水母造成威脅',
      '沉入海底後完全沒有任何危險',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：破碎玻璃與生鏽罐頭在潮間帶如同刀片，極易劃傷產卵母海龜、幼龜、螃蟹與赤腳戲水民眾。',
    totalAttempts: 29,
    wrongAttempts: 6,
  },
  {
    id: 'q-metal-4',
    theme: 'metal_glass',
    question: '除了割傷危機之外，沉入海底的廢棄電池與生鏽五金零件還會帶來什麼二次生態災害？',
    options: [
      '使海水溫度快速上升',
      '覆蓋海草床阻礙棲息，並釋出重金屬毒害底泥生物',
      '讓海龜游得更快',
      '把海水變成甜的',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：金屬與玻璃會沉入海底覆蓋珊瑚與海草床，廢電池與鏽蝕金屬更會滲出重金屬毒害底棲生態。',
    totalAttempts: 25,
    wrongAttempts: 9,
  },

  // 五、隱形殺手「微塑膠」 (microplastic)
  {
    id: 'q-micro-1',
    theme: 'microplastic',
    question: '科學界定義的「微塑膠（Microplastics）」，是指直徑小於多少毫米的塑膠微粒？',
    options: ['50 mm（約一顆雞蛋）', '20 mm（約一枚硬幣）', '5 mm（約一顆芝麻大小）', '500 mm'],
    correctIndex: 2,
    explanation: '觀念提醒：直徑小於 5 mm 的塑膠碎片或纖維即稱為微塑膠；中研院調查淡水河與烏溪更有 71% 小於 1 mm！',
    totalAttempts: 39,
    wrongAttempts: 22,
  },
  {
    id: 'q-micro-2',
    theme: 'microplastic',
    question: '每洗一件「合成纖維（聚酯纖維）」衣物，洗衣機大約會釋放出多少條微小塑膠纖維進入排水系統？',
    options: ['約 10 條', '約 150 條', '高達 1,900 條', '完全不會釋放纖維'],
    correctIndex: 2,
    explanation: '觀念提醒：人造衣物洗滌時釋出的聚酯纖維屬於「初級微塑膠」，建議多穿天然棉麻材質並加裝洗衣機濾網。',
    totalAttempts: 35,
    wrongAttempts: 24,
  },
  {
    id: 'q-micro-3',
    theme: 'microplastic',
    question: '為什麼微塑膠被稱為「有毒海綿」，並透過食物鏈對人類健康造成威脅？',
    options: [
      '因為它體積大、容易看清楚',
      '表面具有親油性，會吸附農藥、重金屬與環境荷爾蒙，經食物鏈生物放大效應回到人類餐桌',
      '因為它只會出現在深海海溝',
      '因為它進入魚類體內會立刻分解成水',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：浮游生物 → 小魚 → 大型魚類 → 人類餐桌，毒素會在食物鏈頂端高度濃縮，干擾內分泌與細胞健康。',
    totalAttempts: 41,
    wrongAttempts: 19,
  },
  {
    id: 'q-micro-4',
    theme: 'microplastic',
    question: '下列哪一項台灣本土生態調查結果，證明微塑膠已經深入本土河川與保育類動物體內？',
    options: [
      '台灣河川中完全測不到微塑膠',
      '金門保育類歐亞水獺的排遺中，有近 80% 檢出微塑膠',
      '只有外海的鮪魚才會吃到微塑膠',
      '微塑膠只會浮在空氣中不會進到水裡',
    ],
    correctIndex: 1,
    explanation: '觀念提醒：研究顯示淡水河與烏溪有 71% 微塑膠小於 1mm，甚至金門歐亞水獺排遺也有近 80% 檢出微塑膠。',
    totalAttempts: 30,
    wrongAttempts: 20,
  },
];
