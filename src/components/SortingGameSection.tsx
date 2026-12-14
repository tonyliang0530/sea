import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  LogIn,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WASTE_CATEGORIES, WasteCategoryId } from '../data/oceanCurriculum';
import {
  MarineCreatureKind,
  MarineCreatureSVG,
  TrashItemKind,
  TrashItemSVG,
} from './OceanVisuals';
import {
  playDangerAlertTone,
  playSoftReturnTone,
  playSuccessChime,
} from '../utils/soundEffects';
import type { PublicUser, UserRole } from './AuthModal';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface LeaderboardEntry {
  id: string;
  userId: string;
  nickname: string;
  role: UserRole;
  score: number;
  gamesPlayed?: number;
  totalSorted: number;
  casualties: number;
  achievedAt: string;
  rank: number;
}

interface SortingGameSectionProps {
  authUser: PublicUser | null;
  authToken: string | null;
  onOpenAuthModal: (preferredRole?: UserRole) => void;
}

interface TrashTemplate {
  kind: TrashItemKind;
  label: string;
  category: WasteCategoryId;
}

interface CreatureTemplate {
  kind: MarineCreatureKind;
  label: string;
}

interface FloatingEntity {
  id: string;
  entityType: 'trash' | 'creature';
  label: string;
  category?: WasteCategoryId;
  trashKind?: TrashItemKind;
  creatureKind?: MarineCreatureKind;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  phase: number;
}

interface DeadCreatureRecord {
  id: string;
  kind: MarineCreatureKind;
  label: string;
}

const TRASH_CATALOG: TrashTemplate[] = [
  { kind: 'pet_bottle', label: '寶特瓶', category: 'plastic' },
  { kind: 'plastic_bag', label: '透明塑膠袋', category: 'plastic' },
  { kind: 'bottle_cap', label: '塑膠瓶蓋', category: 'plastic' },
  { kind: 'ghost_net', label: '廢棄漁網', category: 'fishing' },
  { kind: 'styrofoam', label: '保麗龍浮球', category: 'fishing' },
  { kind: 'fishing_line', label: '斷裂釣魚線', category: 'fishing' },
  { kind: 'plastic_straw', label: '塑膠吸管', category: 'single_use' },
  { kind: 'snack_wrapper', label: '零食包裝袋', category: 'single_use' },
  { kind: 'cigarette_butt', label: '菸蒂濾嘴', category: 'single_use' },
  { kind: 'glass_bottle', label: '碎玻璃瓶', category: 'metal_glass' },
  { kind: 'aluminum_can', label: '生鏽鐵鋁罐', category: 'metal_glass' },
  { kind: 'old_battery', label: '廢棄電池', category: 'metal_glass' },
  { kind: 'micro_fragment', label: '微塑膠碎片(<5mm)', category: 'microplastic' },
  { kind: 'micro_fiber', label: '衣物聚酯纖維', category: 'microplastic' },
];

const CREATURE_CATALOG: CreatureTemplate[] = [
  { kind: 'turtle', label: '綠蠵龜' },
  { kind: 'clownfish', label: '小丑魚' },
  { kind: 'jellyfish', label: '水母' },
  { kind: 'crab', label: '潮間帶螃蟹' },
  { kind: 'dolphin', label: '白海豚' },
];

const ARENA_PLAY_HEIGHT = 350; // 上方漂浮海域高度（不含下方回收桶列）
const DEAD_ZONE_ROWS_PER_COL = 5; // 右側陳屍區每直行最多排列 5 隻，滿了往左開新直行
const MAX_ACTIVE_ITEMS = 12;
const GAME_DURATION_SEC = 30; // 單一固定關卡，限時 30 秒（按下遊戲開始才啟動倒數）
const TRASH_SPAWN_SHARE = 0.72; // 約 3:1（生物 <= 1/3）
const DRIFT_SPEED_PX_PER_SEC = 64;
const SPAWN_INTERVAL_MS = 1350;
const POINTS_PER_CORRECT = 100;
const PENALTY_PER_CREATURE = 150;

export const SortingGameSection: React.FC<SortingGameSectionProps> = ({
  authUser,
  authToken,
  onOpenAuthModal,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [timeLeft, setTimeLeft] = useState<number>(GAME_DURATION_SEC);
  const [score, setScore] = useState<number>(0);
  const [totalSorted, setTotalSorted] = useState<number>(0);
  const [entities, setEntities] = useState<FloatingEntity[]>([]);
  const [deadCreatures, setDeadCreatures] = useState<DeadCreatureRecord[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'neutral' | 'danger';
    message: string;
  }>({
    type: 'neutral',
    message: '按下「開始遊戲」才開始 30 秒倒數計時！將海廢拖進下方正確分類桶即可累積積分。',
  });

  // 排行榜與累積積分登錄狀態
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(false);
  const [submittingScore, setSubmittingScore] = useState<boolean>(false);
  const [scoreRecordNotice, setScoreRecordNotice] = useState<string | null>(null);
  const roundRecordedRef = useRef<boolean>(false);

  // 拖曳互動狀態
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredBinId, setHoveredBinId] = useState<WasteCategoryId | null>(null);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const binRefs = useRef<Record<WasteCategoryId, HTMLDivElement | null>>({
    plastic: null,
    fishing: null,
    single_use: null,
    metal_glass: null,
    microplastic: null,
  });
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const entitiesRef = useRef<FloatingEntity[]>([]);
  entitiesRef.current = entities;

  const fetchLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.leaderboard)) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
      // 忽略暫時性網路錯誤
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard, authUser?.nickname]);

  const submitScoreToLeaderboard = useCallback(
    async (roundScore: number, sortedCount: number, casualtyCount: number) => {
      if (!authUser || !authToken) return;
      if (roundRecordedRef.current) return;
      roundRecordedRef.current = true;
      setSubmittingScore(true);
      setScoreRecordNotice(null);

      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            score: roundScore,
            totalSorted: sortedCount,
            casualties: casualtyCount,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          roundRecordedRef.current = false;
          setScoreRecordNotice(data.error || '累積積分失敗，請重新登入後再試。');
          return;
        }
        if (Array.isArray(data.leaderboard)) {
          setLeaderboard(data.leaderboard);
        }
        const rankText = data.myRank ? `目前總榜第 ${data.myRank} 名` : '已上榜';
        setScoreRecordNotice(
          `已為「${authUser.nickname}」累積本局 ${roundScore} 分！目前總累積積分 ${data.recordedScore} 分（${rankText}）。`
        );
      } catch {
        roundRecordedRef.current = false;
        setScoreRecordNotice('無法連線伺服器累積積分，請稍後再試。');
      } finally {
        setSubmittingScore(false);
      }
    },
    [authToken, authUser]
  );

  // 30 秒結束進入結算畫面時，只要已登入即自動累積本局積分至排行榜
  useEffect(() => {
    if (gameState === 'GAME_OVER' && authUser && authToken && !roundRecordedRef.current) {
      submitScoreToLeaderboard(score, totalSorted, deadCreatures.length);
    }
  }, [
    authToken,
    authUser,
    deadCreatures.length,
    gameState,
    score,
    submitScoreToLeaderboard,
    totalSorted,
  ]);

  const getPlayableWidth = useCallback(() => {
    const rect = arenaRef.current?.getBoundingClientRect();
    const totalW = rect?.width ?? 900;
    return Math.max(320, totalW - 155);
  }, []);

  const createEntity = useCallback(
    (forceType?: 'trash' | 'creature'): FloatingEntity => {
      const playableW = getPlayableWidth();
      const spawnType =
        forceType ?? (Math.random() < TRASH_SPAWN_SHARE ? 'trash' : 'creature');

      const fromLeft = Math.random() < 0.5;
      const startX = fromLeft
        ? 20 + Math.random() * (playableW * 0.65)
        : 40 + Math.random() * (playableW - 110);
      const baseY = 26 + Math.random() * (ARENA_PLAY_HEIGHT - 120);
      const dir = fromLeft ? 1 : -1;
      const speedJitter = 0.85 + Math.random() * 0.35;

      if (spawnType === 'trash') {
        const tmpl = TRASH_CATALOG[Math.floor(Math.random() * TRASH_CATALOG.length)];
        return {
          id: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          entityType: 'trash',
          label: tmpl.label,
          category: tmpl.category,
          trashKind: tmpl.kind,
          x: startX,
          y: baseY,
          baseY,
          vx: dir * DRIFT_SPEED_PX_PER_SEC * speedJitter,
          phase: Math.random() * Math.PI * 2,
        };
      }
      const tmpl = CREATURE_CATALOG[Math.floor(Math.random() * CREATURE_CATALOG.length)];
      return {
        id: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entityType: 'creature',
        label: tmpl.label,
        creatureKind: tmpl.kind,
        x: startX,
        y: baseY,
        baseY,
        vx: dir * DRIFT_SPEED_PX_PER_SEC * speedJitter * 1.05,
        phase: Math.random() * Math.PI * 2,
      };
    },
    [getPlayableWidth]
  );

  const spawnInitialWave = useCallback(() => {
    const initialTrashCount = 6;
    const initialCreatureCount = 2; // 嚴格 <= 1/3
    const wave: FloatingEntity[] = [];
    for (let i = 0; i < initialTrashCount; i++) {
      wave.push(createEntity('trash'));
    }
    for (let i = 0; i < initialCreatureCount; i++) {
      wave.push(createEntity('creature'));
    }
    setEntities(wave);
  }, [createEntity]);

  const handleStartNewGame = () => {
    roundRecordedRef.current = false;
    setTimeLeft(GAME_DURATION_SEC);
    setScore(0);
    setTotalSorted(0);
    setDeadCreatures([]);
    setDraggingId(null);
    setDragPos(null);
    setHoveredBinId(null);
    setScoreRecordNotice(null);
    setFeedbackBanner({
      type: 'neutral',
      message: '30 秒計時開始！將上方海洋垃圾拖進正確的分類桶累積積分，別誤捕海洋生物！',
    });
    setGameState('PLAYING');
    window.setTimeout(() => spawnInitialWave(), 20);
  };

  // 動畫漂流迴圈 (requestAnimationFrame)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    let frameId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const playableW = getPlayableWidth();

      setEntities((prev) =>
        prev.map((item) => {
          if (item.id === draggingId) return item;
          let nextX = item.x + item.vx * dt;
          if (nextX > playableW - 76) {
            nextX = 8;
          } else if (nextX < 8) {
            nextX = playableW - 76;
          }
          const nextPhase = item.phase + dt * 2.2;
          const nextY = Math.max(
            18,
            Math.min(ARENA_PLAY_HEIGHT - 86, item.baseY + Math.sin(nextPhase) * 14)
          );
          return {
            ...item,
            x: nextX,
            y: nextY,
            phase: nextPhase,
          };
        })
      );

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [draggingId, gameState, getPlayableWidth]);

  // 定時補出新的海廢與海洋生物（單一固定模式持續補貨 30 秒）
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const timer = window.setInterval(() => {
      setEntities((prev) => {
        if (prev.length >= MAX_ACTIVE_ITEMS) return prev;
        const trashCount = prev.filter((e) => e.entityType === 'trash').length;
        const creatureCount = prev.filter((e) => e.entityType === 'creature').length;

        let forcedType: 'trash' | 'creature' | undefined = undefined;
        if (creatureCount >= Math.max(1, Math.floor(trashCount / 3))) {
          forcedType = 'trash';
        } else if (trashCount <= 2) {
          forcedType = 'trash';
        }

        return [...prev, createEntity(forcedType)];
      });
    }, SPAWN_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [createEntity, gameState]);

  // 30 秒倒數計時器：只有按下「開始遊戲」進入 PLAYING 後才開始倒數
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const countdown = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(countdown);
  }, [gameState]);

  useEffect(() => {
    if (gameState === 'PLAYING' && timeLeft === 0) {
      setDraggingId(null);
      setDragPos(null);
      setHoveredBinId(null);
      setGameState('GAME_OVER');
      setFeedbackBanner({
        type: 'neutral',
        message: '30 秒時間到！本局挑戰結束！',
      });
    }
  }, [gameState, timeLeft]);

  // 偵測指標座標是否位於某一個回收桶上方
  const detectHoveredBin = useCallback((clientX: number, clientY: number): WasteCategoryId | null => {
    for (const cat of WASTE_CATEGORIES) {
      const el = binRefs.current[cat.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return cat.id;
      }
    }
    return null;
  }, []);

  // Pointer 拖曳事件處理
  const handleEntityPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    entity: FloatingEntity
  ) => {
    if (gameState !== 'PLAYING') return;
    e.preventDefault();
    const arenaRect = arenaRef.current?.getBoundingClientRect();
    if (!arenaRect) return;

    const pointerLocalX = e.clientX - arenaRect.left;
    const pointerLocalY = e.clientY - arenaRect.top;

    dragOffsetRef.current = {
      dx: pointerLocalX - entity.x,
      dy: pointerLocalY - entity.y,
    };
    setDraggingId(entity.id);
    setDragPos({ x: entity.x, y: entity.y });
  };

  useEffect(() => {
    if (!draggingId) return;

    const handlePointerMove = (e: PointerEvent) => {
      const arenaRect = arenaRef.current?.getBoundingClientRect();
      if (!arenaRect) return;
      const newX = e.clientX - arenaRect.left - dragOffsetRef.current.dx;
      const newY = e.clientY - arenaRect.top - dragOffsetRef.current.dy;
      setDragPos({ x: newX, y: newY });
      setHoveredBinId(detectHoveredBin(e.clientX, e.clientY));
    };

    const handlePointerUp = (e: PointerEvent) => {
      const targetBinId = detectHoveredBin(e.clientX, e.clientY);
      const draggedEntity = entitiesRef.current.find((item) => item.id === draggingId);

      setDraggingId(null);
      setDragPos(null);
      setHoveredBinId(null);

      if (!draggedEntity) return;

      const playableW = getPlayableWidth();

      if (targetBinId) {
        // 情況一：拖入海洋生物 → 扣 150 分並陳屍右側
        if (draggedEntity.entityType === 'creature') {
          playDangerAlertTone(soundEnabled);
          setScore((prev) => prev - PENALTY_PER_CREATURE);
          setDeadCreatures((prev) => [
            ...prev,
            {
              id: `dead-${draggedEntity.id}`,
              kind: draggedEntity.creatureKind ?? 'turtle',
              label: draggedEntity.label,
            },
          ]);
          setEntities((prev) => prev.filter((item) => item.id !== draggedEntity.id));
          setFeedbackBanner({
            type: 'danger',
            message: `誤捕海洋生物「${draggedEntity.label}」！分數 -${PENALTY_PER_CREATURE}，${draggedEntity.label}已呈現死亡狀態移至右側海域。`,
          });
          return;
        }

        // 情況二：垃圾放入正確的回收桶 → 累積 +100 分
        if (draggedEntity.category === targetBinId) {
          playSuccessChime(soundEnabled);
          setScore((prev) => prev + POINTS_PER_CORRECT);
          setTotalSorted((prev) => prev + 1);
          setEntities((prev) => prev.filter((item) => item.id !== draggedEntity.id));

          const binName = WASTE_CATEGORIES.find((c) => c.id === targetBinId)?.name ?? '';
          setFeedbackBanner({
            type: 'success',
            message: `分類正確！「${draggedEntity.label}」投入「${binName}」，獲得 +${POINTS_PER_CORRECT} 分！`,
          });
          return;
        }

        // 情況三：垃圾放入錯誤的回收桶 → 不扣分，飄回上方水域重試
        playSoftReturnTone(soundEnabled);
        const wrongBinName = WASTE_CATEGORIES.find((c) => c.id === targetBinId)?.name ?? '';
        const resetY = 28 + Math.random() * 110;
        const resetX = 24 + Math.random() * Math.max(120, playableW - 120);
        setEntities((prev) =>
          prev.map((item) =>
            item.id === draggedEntity.id
              ? { ...item, x: resetX, y: resetY, baseY: resetY }
              : item
          )
        );
        setFeedbackBanner({
          type: 'neutral',
          message: `「${draggedEntity.label}」不屬於「${wrongBinName}」（不扣分），已重新飄回上方水域，請再試一次！`,
        });
      } else {
        const clampedX = Math.max(12, Math.min(playableW - 84, dragPos?.x ?? draggedEntity.x));
        const clampedY = Math.max(20, Math.min(ARENA_PLAY_HEIGHT - 88, dragPos?.y ?? draggedEntity.y));
        setEntities((prev) =>
          prev.map((item) =>
            item.id === draggedEntity.id
              ? { ...item, x: clampedX, y: clampedY, baseY: clampedY }
              : item
          )
        );
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [detectHoveredBin, dragPos?.x, dragPos?.y, draggingId, getPlayableWidth, soundEnabled]);

  const activeTrashCount = entities.filter((e) => e.entityType === 'trash').length;
  const activeCreatureCount = entities.filter((e) => e.entityType === 'creature').length;
  const myLeaderboardEntry = authUser
    ? leaderboard.find((e) => e.userId === authUser.id) ?? null
    : null;

  return (
    <div className="space-y-6 pb-16">
      {/* 標題與遊戲即時操作列 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#0284C7]">
            第三區塊 · 課後自主淨灘遊戲 · 固定 30 秒累積積分排行榜
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-[#0B2545]">
            海廢分類淨灘大作戰
          </h2>
          <p className="text-sm text-slate-600">
            按下開始遊戲後計時 30 秒，拖曳上方海廢到正確分類桶賺取積分；登入後每局得分將自動累積至排行榜！
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? '關閉遊戲音效' : '開啟遊戲音效'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? '音效開啟' : '靜音'}</span>
          </button>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <>
              <button
                type="button"
                onClick={() =>
                  setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-lg text-[#0B2545] hover:bg-slate-50 cursor-pointer"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-4 h-4" />
                    <span>繼續遊戲</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>暫停</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleStartNewGame}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>重新開始</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 玩家登入身分與累積積分提示條 */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {authUser ? (
          <>
            <div className="text-xs md:text-sm text-[#0B2545] flex flex-wrap items-center gap-2">
              <span>
                已登入玩家：<strong>{authUser.nickname}</strong>（
                {authUser.role === 'teacher' ? '教師帳號' : '學生帳號'}）
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-[#0284C7] font-semibold font-mono-tabular">
                目前累積排行榜總分：{myLeaderboardEntry?.score ?? 0} 分
                {myLeaderboardEntry ? `（第 ${myLeaderboardEntry.rank} 名）` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuthModal(authUser.role)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>修改暱稱</span>
            </button>
          </>
        ) : (
          <>
            <div className="text-xs md:text-sm text-slate-700">
              只要登入學生或教師帳號並設定暱稱，每次遊玩 30 秒所得積分即可自動累積並顯示於排行榜！
            </div>
            <button
              type="button"
              onClick={() => onOpenAuthModal('student')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C] cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>登入 / 設定暱稱</span>
            </button>
          </>
        )}
      </div>

      {scoreRecordNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs md:text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{scoreRecordNotice}</span>
        </div>
      )}

      {/* 頂部核心數值 HUD（固定 30 秒單一關卡） */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className={`rounded-xl p-4 border ${
            timeLeft <= 10 && gameState === 'PLAYING'
              ? 'bg-red-50 border-red-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#EA580C]" />
            <span>
              剩餘時間{gameState === 'TITLE_MENU' ? '（按開始才計時）' : ''}
            </span>
          </div>
          <div
            className={`text-2xl font-bold font-mono-tabular ${
              timeLeft <= 10 && gameState === 'PLAYING' ? 'text-[#EA580C]' : 'text-[#0B2545]'
            }`}
          >
            {timeLeft} 秒
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">本局累積積分</div>
          <div
            className={`text-2xl font-bold font-mono-tabular ${
              score < 0 ? 'text-[#EA580C]' : 'text-[#0284C7]'
            }`}
          >
            {score}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">本局清理海廢</div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-700">
            {totalSorted} 件
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">誤捕死亡生物數</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#EA580C] flex items-center gap-1.5">
            <Skull className="w-5 h-5" />
            <span>{deadCreatures.length} 隻</span>
          </div>
        </div>
      </div>

      {/* 即時回饋訊息條 */}
      <div
        className={`px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${
          feedbackBanner.type === 'success'
            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
            : feedbackBanner.type === 'danger'
            ? 'bg-red-50 border-red-300 text-red-900'
            : 'bg-sky-50 border-sky-200 text-[#0B2545]'
        }`}
      >
        {feedbackBanner.message}
      </div>

      {/* 遊戲主畫布與五大分類回收桶 */}
      <div
        ref={arenaRef}
        className="relative bg-gradient-to-b from-[#0EA5E9]/20 via-[#0284C7]/25 to-[#0B2545]/90 border border-slate-300 rounded-2xl overflow-hidden select-none touch-none"
      >
        {/* 上方漂流海域 + 右側死亡海洋生物陳屍區 */}
        <div className="relative w-full" style={{ height: `${ARENA_PLAY_HEIGHT}px` }}>
          <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/40 to-transparent pointer-events-none" />

          {/* 場上即時倒數秒數與物件數量 */}
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
            <div
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold font-mono-tabular flex items-center gap-1.5 shadow-xs ${
                timeLeft <= 10 && gameState === 'PLAYING'
                  ? 'bg-red-600 border-red-700 text-white'
                  : 'bg-[#0B2545]/95 border-sky-300/40 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {gameState === 'TITLE_MENU' ? `待命 ${timeLeft}s` : `倒數 ${timeLeft}s`}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 text-xs text-[#0B2545] font-mono-tabular">
              場上數量：海廢 {activeTrashCount} 件 / 海洋生物 {activeCreatureCount} 隻
            </div>
          </div>

          {/* 右側陳屍區視覺標示線 */}
          <div className="absolute top-0 right-0 bottom-0 w-[148px] border-l border-dashed border-red-400/50 bg-slate-900/15 pointer-events-none">
            <div className="text-[11px] font-medium text-red-950/80 bg-red-100/80 px-2 py-1 text-center border-b border-red-200/70">
              誤捕陳屍區（不可拖曳）
            </div>
          </div>

          {deadCreatures.map((dead, idx) => {
            const col = Math.floor(idx / DEAD_ZONE_ROWS_PER_COL);
            const row = idx % DEAD_ZONE_ROWS_PER_COL;
            const rightPx = 14 + col * 60;
            const topPx = 32 + row * 60;

            return (
              <div
                key={dead.id}
                style={{ right: `${rightPx}px`, top: `${topPx}px` }}
                className="absolute z-10 flex flex-col items-center pointer-events-none select-none"
                title={`${dead.label}（已死亡，不可拖曳）`}
              >
                <div className="relative p-1 rounded-lg bg-slate-200/85 border border-red-300">
                  <MarineCreatureSVG kind={dead.kind} isDead className="w-10 h-10" />
                </div>
                <span className="text-[10px] font-medium text-red-900 bg-white/80 px-1 rounded mt-0.5">
                  {dead.label}
                </span>
              </div>
            );
          })}

          {entities.map((item) => {
            const isDragging = item.id === draggingId;
            const renderX = isDragging && dragPos ? dragPos.x : item.x;
            const renderY = isDragging && dragPos ? dragPos.y : item.y;

            return (
              <div
                key={item.id}
                onPointerDown={(e) => handleEntityPointerDown(e, item)}
                style={{
                  transform: `translate3d(${renderX}px, ${renderY}px, 0)`,
                }}
                className={`absolute top-0 left-0 flex flex-col items-center cursor-grab active:cursor-grabbing ${
                  isDragging ? 'z-40 scale-110' : 'z-20 hover:scale-105'
                }`}
              >
                <div
                  className={`p-2 rounded-xl border shadow-sm transition-colors ${
                    item.entityType === 'creature'
                      ? 'bg-emerald-50/95 border-emerald-300'
                      : 'bg-white/95 border-slate-300'
                  } ${isDragging ? 'ring-2 ring-[#0284C7] shadow-lg' : ''}`}
                >
                  {item.entityType === 'trash' && item.trashKind ? (
                    <TrashItemSVG kind={item.trashKind} />
                  ) : item.creatureKind ? (
                    <MarineCreatureSVG kind={item.creatureKind} />
                  ) : null}
                </div>
                <span className="mt-1 px-1.5 py-0.5 rounded bg-[#0B2545]/85 text-white text-[11px] font-medium whitespace-nowrap shadow-xs">
                  {item.label}
                </span>
              </div>
            );
          })}

          {/* 標題選單覆蓋層（未按開始前不計時） */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-30 bg-[#0B2545]/85 backdrop-blur-xs flex items-center justify-center p-6">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 md:p-8 text-center space-y-5 shadow-xl">
                <div className="text-xs font-medium text-[#0284C7]">
                  固定單一關卡 · 按下遊戲開始才計時 30 秒
                </div>
                <h3 className="text-2xl font-bold text-[#0B2545]">準備好清理這片海域了嗎？</h3>
                <ul className="text-left text-sm text-slate-700 space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <li>
                    1. 點擊「開始遊戲」後立即開始 <strong>{GAME_DURATION_SEC} 秒</strong> 倒數計時。
                  </li>
                  <li>
                    2. 將<strong>海洋垃圾</strong>拖進下方正確分類桶，每件得 <strong>+{POINTS_PER_CORRECT} 分</strong>；錯放不扣分。
                  </li>
                  <li>
                    3. 誤將<strong>海洋生物</strong>拖進回收桶會扣 <strong>{PENALTY_PER_CREATURE} 分</strong>並陳屍右側。
                  </li>
                  <li>
                    4. 只要有登入帳號，每局結束後的積分會<strong>自動累積</strong>顯示在排行榜上！
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={handleStartNewGame}
                  className="w-full py-3 bg-[#0284C7] text-white font-semibold rounded-xl hover:bg-[#0369A1] cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  <span>開始遊戲（30 秒計時開始）</span>
                </button>
              </div>
            </div>
          )}

          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 z-30 bg-[#0B2545]/75 backdrop-blur-xs flex items-center justify-center p-6">
              <div className="bg-white rounded-2xl p-6 text-center space-y-4 max-w-sm w-full">
                <h3 className="text-xl font-bold text-[#0B2545]">遊戲已暫停（剩餘 {timeLeft} 秒）</h3>
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="w-full py-2.5 bg-[#0284C7] text-white font-semibold rounded-lg hover:bg-[#0369A1] cursor-pointer"
                >
                  繼續清理海域
                </button>
              </div>
            </div>
          )}

          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 z-30 bg-[#0B2545]/85 backdrop-blur-xs flex items-center justify-center p-6">
              <div className="bg-white rounded-2xl p-6 md:p-8 text-center space-y-4 max-w-md w-full shadow-xl">
                <Clock className="w-10 h-10 text-[#EA580C] mx-auto" />
                <div className="text-xs font-semibold text-[#EA580C]">
                  30 秒倒數結束
                </div>
                <h3 className="text-2xl font-bold text-[#0B2545]">
                  本局獲得：{score} 分
                </h3>
                <p className="text-sm text-slate-600 tabular-nums">
                  本局成功分類 <strong className="text-emerald-700">{totalSorted}</strong> 件海廢，誤捕生物{' '}
                  <strong className="text-[#EA580C]">{deadCreatures.length}</strong> 隻。
                </p>

                {scoreRecordNotice && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
                    {scoreRecordNotice}
                  </div>
                )}

                {!authUser ? (
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('student')}
                    className="w-full py-3 bg-emerald-700 text-white text-sm font-semibold rounded-xl hover:bg-emerald-800 cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Award className="w-4 h-4" />
                    <span>登入帳號並累積本次積分 ({score} 分)</span>
                  </button>
                ) : submittingScore ? (
                  <div className="py-2 text-xs font-medium text-[#0284C7]">
                    正在為「{authUser.nickname}」累積積分至排行榜...
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={handleStartNewGame}
                  className="w-full py-2.5 bg-[#0284C7] text-white text-sm font-semibold rounded-xl hover:bg-[#0369A1] cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>再玩一局累積積分（30 秒）</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 下方：五大海廢分類回收桶列 */}
        <div className="bg-[#0B2545] p-3 md:p-4 border-t border-white/15">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 md:gap-3">
            {WASTE_CATEGORIES.map((cat) => {
              const isHovered = hoveredBinId === cat.id;
              return (
                <div
                  key={cat.id}
                  ref={(el) => {
                    binRefs.current[cat.id] = el;
                  }}
                  className={`rounded-xl p-3.5 border-2 transition-all flex flex-col justify-between min-h-[104px] ${
                    isHovered
                      ? 'bg-[#0284C7] border-white text-white scale-[1.03] shadow-lg'
                      : 'bg-[#13315C] border-sky-400/35 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-sky-200">
                    <span>{cat.binCode}</span>
                    <span>分類桶 {cat.indexNumber}</span>
                  </div>
                  <div className="mt-2">
                    <div className="text-sm md:text-base font-bold leading-tight">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-sky-100/80 mt-1 line-clamp-1">
                      {cat.representativeItems.slice(0, 3).join(' · ')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 自主淨灘累積積分排行榜 */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg md:text-xl font-bold text-[#0B2545] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#EA580C]" />
              <span>自主淨灘英雄累積積分排行榜</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              所有已登入玩家（學生與教師帳號）每玩完一局 30 秒，所得積分皆會自動累積並依總分排名。
            </p>
          </div>
          <button
            type="button"
            onClick={fetchLeaderboard}
            disabled={loadingLeaderboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLeaderboard ? 'animate-spin' : ''}`} />
            <span>重新整理名次</span>
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">名次</th>
                <th className="py-3 px-4 font-semibold">玩家暱稱</th>
                <th className="py-3 px-4 font-semibold">身分</th>
                <th className="py-3 px-4 font-semibold text-right">累積總積分</th>
                <th className="py-3 px-4 font-semibold text-right">遊玩場次</th>
                <th className="py-3 px-4 font-semibold text-right">累計清理海廢</th>
                <th className="py-3 px-4 font-semibold text-right">累計誤捕生物</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    目前尚無累積積分紀錄，只要登入帳號並玩完一局 30 秒淨灘挑戰即可自動上榜！
                  </td>
                </tr>
              ) : (
                leaderboard.map((entry) => {
                  const isMe = authUser?.id === entry.userId;
                  return (
                    <tr
                      key={entry.id}
                      className={isMe ? 'bg-sky-50/80' : 'bg-white hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-4 font-mono-tabular font-bold text-[#0B2545] whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs ${
                            entry.rank === 1
                              ? 'bg-[#EA580C] text-white'
                              : entry.rank <= 3
                              ? 'bg-[#0B2545] text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          #{entry.rank}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0B2545]">
                        <span>{entry.nickname}</span>
                        {isMe && (
                          <span className="ml-2 text-[11px] font-medium text-[#0284C7]">
                            (你)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            entry.role === 'teacher' ? 'text-[#0284C7]' : 'text-slate-600'
                          }
                        >
                          {entry.role === 'teacher' ? '教師' : '學生'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0284C7]">
                        {entry.score}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                        {entry.gamesPlayed ?? 1} 場
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700">
                        {entry.totalSorted} 件
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#EA580C]">
                        {entry.casualties} 隻
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
