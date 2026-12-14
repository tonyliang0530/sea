import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { WASTE_CATEGORIES, type WasteCategoryId } from '../data/oceanCurriculum';
import { playSoftReturnTone, playSuccessChime } from '../utils/soundEffects';

export interface RoomPublicState {
  code: string;
  phase: 'LOBBY' | 'ACTIVE' | 'PAUSED' | 'REVEALED' | 'FINISHED';
  selectedThemes: WasteCategoryId[];
  secondsPerQuestion: number;
  totalQuestions: number;
  currentIdx: number;
  timeLeft: number;
  studentCount: number;
  answeredThisQ: number;
  currentQuestion: {
    id: string;
    theme: WasteCategoryId;
    question: string;
    options: [string, string, string, string];
    correctIndex: number | null;
    explanation: string | null;
    errorRatePct: number;
  } | null;
  optionVoteCounts: number[];
  questionStats?: {
    totalParticipants: number;
    totalAnswered: number;
    correctCount: number;
    wrongCount: number;
    unansweredCount: number;
    errorRatePct: number;
  } | null;
  leaderboard: {
    id: string;
    anonymousName: string;
    creatureIcon: string;
    score: number;
    answeredCount: number;
    correctCount: number;
    lastAnswerIndex: number | null;
    lastAnswerCorrect: boolean | null;
    lastPointsEarned: number;
    lastResponseTimeSec: number | null;
  }[];
  myStudent: {
    id: string;
    anonymousName: string;
    creatureIcon: string;
    score: number;
    answeredCount: number;
    correctCount: number;
    hasAnsweredCurrent: boolean;
    lastAnswerIndex: number | null;
    lastAnswerCorrect: boolean | null;
    lastPointsEarned: number;
  } | null;
}

const CREATURE_ALIASES = [
  { name: '匿名海龜', icon: '🐢' },
  { name: '小丑魚', icon: '🐠' },
  { name: '飛魚', icon: '🐟' },
  { name: '鬼蝠魟', icon: '🦈' },
  { name: '藍鯨', icon: '🐋' },
  { name: '寄居蟹', icon: '🦀' },
  { name: '瓶鼻海豚', icon: '🐬' },
  { name: '海月水母', icon: '🪼' },
];

const OPTION_STYLES = [
  { letter: 'A', shape: '▲', bg: 'bg-[#0284C7] hover:bg-[#0369A1]' },
  { letter: 'B', shape: '◆', bg: 'bg-[#0F766E] hover:bg-[#115E59]' },
  { letter: 'C', shape: '●', bg: 'bg-[#D97706] hover:bg-[#B45309]' },
  { letter: 'D', shape: '■', bg: 'bg-[#DC2626] hover:bg-[#B91C1C]' },
];

function normalizeRoomCode(raw: string): string {
  const ascii = raw
    .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
  const urlMatch = ascii.match(/[?&](?:join|board)=([^&#]+)/i);
  const candidate = urlMatch ? decodeURIComponent(urlMatch[1]) : ascii;
  return candidate.replace(/^(?:pin|房號|代碼)[\s:：#＃]*/i, '').replace(/[\s#＃-]+/g, '');
}

function createRandomAlias() {
  const picked = CREATURE_ALIASES[Math.floor(Math.random() * CREATURE_ALIASES.length)];
  const num = String(Math.floor(Math.random() * 89) + 10);
  return {
    anonymousName: `${picked.name} #${num}`,
    creatureIcon: picked.icon,
  };
}

export const StudentQuizClient: React.FC<{
  initialRoomCode?: string;
  standalone?: boolean;
  onExitStandalone?: () => void;
}> = ({ initialRoomCode = '', standalone = false, onExitStandalone }) => {
  const [roomInput, setRoomInput] = useState(() => normalizeRoomCode(initialRoomCode));
  const [joinedRoomCode, setJoinedRoomCode] = useState<string | null>(null);
  const [studentId] = useState(
    () => `stu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  );
  const [alias, setAlias] = useState(() => createRandomAlias());
  const [customName, setCustomName] = useState('');
  const [roomState, setRoomState] = useState<RoomPublicState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roomCheckNotice, setRoomCheckNotice] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectedRef = useRef<boolean>(false);
  const lastWsMessageAtRef = useRef<number>(0);
  const prevAnsweredRef = useRef<boolean>(false);

  const openRealtimeSocket = useCallback(
    (cleanCode: string, displayAlias: string, icon: string) => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProto}//${window.location.host}/ws?room=${encodeURIComponent(
        cleanCode
      )}&role=student&studentId=${encodeURIComponent(studentId)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        wsConnectedRef.current = true;
        lastWsMessageAtRef.current = Date.now();
        ws.send(
          JSON.stringify({
            type: 'student:join',
            studentId,
            anonymousName: displayAlias,
            creatureIcon: icon,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          lastWsMessageAtRef.current = Date.now();
          const msg = JSON.parse(evt.data);
          if (msg.type === 'room:state') {
            setRoomState(msg.data);
          } else if (msg.type === 'room:error') {
            setErrorMsg(msg.error || '連線房間失敗。');
          }
        } catch {
          // 忽略解析異常
        }
      };

      ws.onclose = () => {
        wsConnectedRef.current = false;
      };

      ws.onerror = () => {
        wsConnectedRef.current = false;
      };
    },
    [studentId]
  );

  const connectAndJoin = async (codeToJoin: string, displayAlias: string, icon: string) => {
    const cleanCode = normalizeRoomCode(codeToJoin);
    if (!cleanCode) {
      setErrorMsg('請輸入老師提供的 6 位數房間代碼 (PIN)。');
      return;
    }

    setJoining(true);
    setErrorMsg(null);
    try {
      // 先透過可靠的 HTTP POST 加入房間，避免行動網路 WebSocket 握手延遲或受阻造成進不去
      const joinRes = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          anonymousName: displayAlias,
          creatureIcon: icon,
        }),
      });
      const joinData = await joinRes.json().catch(() => ({}));
      if (!joinRes.ok) {
        setErrorMsg(joinData.error || '找不到此課堂房間代碼，請確認是否輸入正確。');
        setJoining(false);
        return;
      }

      const resolvedCode = joinData.room?.code || cleanCode;
      setRoomState(joinData.room);
      setJoinedRoomCode(resolvedCode);
      setJoining(false);

      // 接著建立 WebSocket 即時連線接收題目推播
      openRealtimeSocket(resolvedCode, displayAlias, icon);
    } catch {
      setErrorMsg('網路連線發生異常，請確認網路狀態後再試一次。');
      setJoining(false);
    }
  };

  // HTTP 備援同步 + 手機喚醒/切回頁面自動重連 WebSocket
  useEffect(() => {
    if (!joinedRoomCode) return;

    const syncNow = () => {
      fetch(
        `/api/rooms/${encodeURIComponent(
          joinedRoomCode
        )}/state?role=student&studentId=${encodeURIComponent(studentId)}`
      )
        .then(async (res) => {
          if (res.ok) {
            const data = await res.json();
            if (data?.room) setRoomState(data.room);
          }
        })
        .catch(() => {
          // 忽略暫時性網路異常
        });
    };

    const handleResume = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      syncNow();
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        const displayAlias = customName.trim() || alias.anonymousName;
        openRealtimeSocket(joinedRoomCode, displayAlias, alias.creatureIcon);
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleResume);

    const timer = window.setInterval(() => {
      const wsHealthy =
        wsConnectedRef.current &&
        wsRef.current?.readyState === WebSocket.OPEN &&
        Date.now() - lastWsMessageAtRef.current <= 1000;
      if (wsHealthy) return;
      syncNow();
    }, 900);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleResume);
      window.clearInterval(timer);
    };
  }, [alias.anonymousName, alias.creatureIcon, customName, joinedRoomCode, openRealtimeSocket, studentId]);

  useEffect(() => {
    const clean = normalizeRoomCode(initialRoomCode);
    if (!clean || joinedRoomCode) return;
    setRoomInput(clean);
    fetch(`/api/rooms/${encodeURIComponent(clean)}/exists`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.exists) {
          setErrorMsg(null);
          setRoomCheckNotice(
            `已連線至課堂房間 #${clean}（目前 ${data.studentCount ?? 0} 位同學在線）`
          );
        } else {
          setRoomCheckNotice(null);
          setErrorMsg(
            data?.error || `找不到房間 #${clean}，請確認老師提供的 6 位數房間 PIN 碼是否正確。`
          );
        }
      })
      .catch(() => {
        setRoomCheckNotice(null);
      });
  }, [initialRoomCode, joinedRoomCode]);

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // 當答案公布時播放音效提示
  useEffect(() => {
    if (!roomState?.myStudent) return;
    if (roomState.phase === 'REVEALED' && !prevAnsweredRef.current) {
      prevAnsweredRef.current = true;
      if (roomState.myStudent.lastAnswerCorrect) {
        playSuccessChime(true);
      } else {
        playSoftReturnTone(true);
      }
    } else if (roomState.phase === 'ACTIVE') {
      prevAnsweredRef.current = false;
    }
  }, [roomState]);

  const handleReturnToJoinScreen = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    wsConnectedRef.current = false;
    lastWsMessageAtRef.current = 0;
    prevAnsweredRef.current = false;
    setJoinedRoomCode(null);
    setRoomState(null);
    setErrorMsg(null);
    setRoomCheckNotice(null);
    const nextSuggested = normalizeRoomCode(initialRoomCode);
    setRoomInput(nextSuggested && nextSuggested !== roomState?.code ? nextSuggested : '');
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = customName.trim() || alias.anonymousName;
    connectAndJoin(roomInput, finalName, alias.creatureIcon);
  };

  const handleSubmitAnswer = async (optionIndex: number) => {
    if (!roomState || roomState.phase !== 'ACTIVE') return;
    if (roomState.myStudent?.hasAnsweredCurrent) return;

    // 優先使用可靠的 HTTP POST 送出作答（伺服器會同步廣播至 WebSocket），避免行動網路半斷線遺失作答
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomState.code)}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, optionIndex }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.room) {
        setRoomState(data.room);
        return;
      }
    } catch {
      // 網路異常時再嘗試由 WebSocket 送出
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'student:answer',
          studentId,
          optionIndex,
        })
      );
    }
  };

  const getCategoryName = (id: WasteCategoryId) =>
    WASTE_CATEGORIES.find((c) => c.id === id)?.name ?? id;

  // 尚未加入房間：顯示掃碼 / PIN 加入表單（完全匿名，免姓名學號）
  if (!joinedRoomCode || !roomState) {
    return (
      <div className={standalone ? 'min-h-dvh bg-[#0B2545] flex items-center justify-center p-4' : ''}>
        <div className="max-w-md w-full mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-lg">
          <div className="space-y-1 text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7]">
              <ShieldCheck className="w-4 h-4" />
              <span>完全匿名作答 · 免輸入姓名與學號</span>
            </div>
            <h3 className="text-2xl font-bold text-[#0B2545]">加入海洋守護者挑戰</h3>
            <p className="text-xs text-slate-500">
              {initialRoomCode
                ? `已帶入房間代碼 #${initialRoomCode.trim()}，確認代號後即可進入`
                : '輸入老師螢幕顯示的 6 位數房間 PIN 碼，或開啟加入連結即可匿名參賽'}
            </p>
          </div>

          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                課堂房間代碼 (PIN)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={roomInput}
                onChange={(e) => {
                  setRoomInput(e.target.value);
                  setErrorMsg(null);
                  setRoomCheckNotice(null);
                }}
                placeholder="輸入 6 位數代碼（例：482910）"
                className="w-full px-4 py-3 text-center text-xl font-mono-tabular font-bold tracking-widest border border-slate-300 rounded-xl text-[#0B2545] focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0B2545]">你的匿名海洋代號</span>
                <button
                  type="button"
                  onClick={() => setAlias(createRandomAlias())}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>換一個代號</span>
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-3xl">{alias.creatureIcon}</span>
                <div className="text-lg font-bold text-[#0B2545]">
                  {customName.trim() || alias.anonymousName}
                </div>
              </div>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="或自行輸入匿名暱稱（選填）"
                maxLength={20}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white border border-sky-200 rounded-lg text-[#0B2545]"
              />
            </div>

            {roomCheckNotice && !errorMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                {roomCheckNotice}
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={joining}
              className="w-full py-3.5 bg-[#0284C7] text-white text-base font-bold rounded-xl hover:bg-[#0369A1] disabled:bg-slate-400 cursor-pointer transition-colors"
            >
              {joining ? '連線加入中...' : '匿名進入課堂房間'}
            </button>
          </form>

          {standalone && onExitStandalone && (
            <button
              type="button"
              onClick={onExitStandalone}
              className="w-full text-xs text-slate-500 hover:text-[#0B2545] cursor-pointer"
            >
              返回海洋守護者主網站
            </button>
          )}
        </div>
      </div>
    );
  }

  const myStudent = roomState.myStudent;
  const myRankIndex = roomState.leaderboard.findIndex((s) => s.id === myStudent?.id);
  const myRankDisplay = myRankIndex >= 0 ? myRankIndex + 1 : '-';
  const correctOptIdx = roomState.currentQuestion?.correctIndex ?? null;
  const correctOptStyle = correctOptIdx !== null ? OPTION_STYLES[correctOptIdx] : null;
  const correctOptText =
    correctOptIdx !== null && roomState.currentQuestion
      ? roomState.currentQuestion.options[correctOptIdx]
      : '';

  return (
    <div className={standalone ? 'min-h-dvh bg-[#0B2545] p-4 flex flex-col justify-center' : ''}>
      <div className="max-w-xl w-full mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg">
        {/* 學生頂部資訊列：代號 + 即時排名 + 目前積分 */}
        <div className="bg-[#0B2545] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl">{myStudent?.creatureIcon ?? alias.creatureIcon}</span>
            <div className="min-w-0">
              <div className="text-[11px] text-sky-300 font-mono-tabular flex items-center gap-2">
                <span>房間 #{roomState.code}</span>
                <button
                  type="button"
                  onClick={handleReturnToJoinScreen}
                  className="text-sky-200 hover:text-white underline cursor-pointer"
                >
                  更換房間
                </button>
              </div>
              <div className="text-sm font-bold truncate">
                {myStudent?.anonymousName ?? alias.anonymousName}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 font-mono-tabular shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-sky-300">目前排名</div>
              <div className="text-base md:text-lg font-bold text-white">
                第 {myRankDisplay} 名
              </div>
            </div>
            <div className="text-right pl-3 border-l border-white/20">
              <div className="text-[11px] text-sky-300">目前積分</div>
              <div className="text-xl font-bold text-amber-300">{myStudent?.score ?? 0}</div>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* 1. 大廳等待中 */}
          {roomState.phase === 'LOBBY' && (
            <div className="py-10 text-center space-y-4">
              <Users className="w-12 h-12 text-[#0284C7] mx-auto" />
              <h3 className="text-xl font-bold text-[#0B2545]">你已成功匿名加入！</h3>
              <p className="text-sm text-slate-600">
                請抬頭看教室大螢幕，目前共有{' '}
                <strong className="text-[#0284C7] tabular-nums">{roomState.studentCount}</strong>{' '}
                位海洋守護者等待老師開始測驗。
              </p>
            </div>
          )}

          {/* 2. 作答進行中 / 暫停 / 每題公布解析 */}
          {roomState.currentQuestion &&
            (roomState.phase === 'ACTIVE' ||
              roomState.phase === 'PAUSED' ||
              roomState.phase === 'REVEALED') && (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    第 {roomState.currentIdx + 1} / {roomState.totalQuestions} 題 ·{' '}
                    {getCategoryName(roomState.currentQuestion.theme)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-sm text-[#0B2545]">
                    <Clock className="w-4 h-4 text-[#EA580C]" />
                    <span>{roomState.timeLeft}s</span>
                  </span>
                </div>

                <h4 className="text-lg md:text-xl font-bold text-[#0B2545] leading-snug">
                  {roomState.currentQuestion.question}
                </h4>

                {/* Kahoot 四色大按鈕 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roomState.currentQuestion.options.map((opt, idx) => {
                    const style = OPTION_STYLES[idx];
                    const hasAnswered = Boolean(myStudent?.hasAnsweredCurrent);
                    const isPicked = myStudent?.lastAnswerIndex === idx;
                    const isRevealed = roomState.phase === 'REVEALED';
                    const isCorrect =
                      isRevealed && roomState.currentQuestion?.correctIndex === idx;

                    let cardClass = `${style.bg} text-white`;
                    if (isRevealed) {
                      if (isCorrect) {
                        cardClass = 'bg-emerald-600 text-white ring-4 ring-emerald-300';
                      } else if (isPicked) {
                        cardClass = 'bg-red-700 text-white opacity-95 ring-2 ring-red-300';
                      } else {
                        cardClass = 'bg-slate-200 text-slate-500';
                      }
                    } else if (hasAnswered) {
                      cardClass = isPicked
                        ? `${style.bg} text-white ring-4 ring-sky-300`
                        : 'bg-slate-200 text-slate-500';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={hasAnswered || roomState.phase !== 'ACTIVE'}
                        onClick={() => handleSubmitAnswer(idx)}
                        className={`p-4 rounded-xl text-left font-semibold transition-all flex items-center justify-between gap-2 min-h-[72px] cursor-pointer disabled:cursor-default ${cardClass}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="text-sm font-mono-tabular opacity-90 shrink-0">
                            {style.shape} {style.letter}
                          </span>
                          <span className="text-sm leading-snug">{opt}</span>
                        </div>
                        {isRevealed && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                        )}
                        {isRevealed && isPicked && !isCorrect && (
                          <XCircle className="w-5 h-5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {myStudent?.hasAnsweredCurrent && roomState.phase === 'ACTIVE' && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-center text-sm font-medium text-[#0B2545]">
                    已送出作答！等待老師與倒數結束後公布結果...
                  </div>
                )}

                {roomState.phase === 'PAUSED' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-center text-sm font-medium text-amber-900">
                    老師已暫停本題計時
                  </div>
                )}

                {/* 每題結束即時回饋：答對/答錯情況 + 個人目前積分與即時排名 + 正解與解釋 */}
                {roomState.phase === 'REVEALED' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      myStudent?.lastAnswerCorrect
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-red-50 border-red-200 text-red-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm md:text-base font-bold">
                        {myStudent?.lastAnswerCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-700 shrink-0" />
                        )}
                        <span>
                          {!myStudent?.hasAnsweredCurrent
                            ? '時間到，本題未作答（+0 分）'
                            : myStudent.lastAnswerCorrect
                            ? `答對了！本題獲得 +${myStudent.lastPointsEarned} 分`
                            : '答錯了！（+0 分）'}
                        </span>
                      </div>
                    </div>

                    {/* 個人即時成績與排名儀表 */}
                    <div className="grid grid-cols-3 gap-2 bg-white/85 rounded-lg p-3 border border-slate-200/80 text-center">
                      <div>
                        <div className="text-[11px] text-slate-500">本題結果</div>
                        <div
                          className={`text-sm font-bold font-mono-tabular ${
                            myStudent?.lastAnswerCorrect ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {!myStudent?.hasAnsweredCurrent
                            ? '未作答'
                            : myStudent.lastAnswerCorrect
                            ? `答對 +${myStudent.lastPointsEarned}`
                            : '答錯 +0'}
                        </div>
                      </div>
                      <div className="border-x border-slate-200">
                        <div className="text-[11px] text-slate-500">目前總積分</div>
                        <div className="text-sm font-bold font-mono-tabular text-[#0284C7]">
                          {myStudent?.score ?? 0} 分
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">目前即時排名</div>
                        <div className="text-sm font-bold font-mono-tabular text-[#0B2545]">
                          第 {myRankDisplay} / {roomState.studentCount} 名
                        </div>
                      </div>
                    </div>

                    {correctOptStyle && (
                      <div className="text-xs md:text-sm font-semibold text-[#0B2545]">
                        正確答案：{correctOptStyle.letter}. {correctOptText}
                      </div>
                    )}
                    <p className="text-xs md:text-sm leading-relaxed text-slate-700">
                      {roomState.currentQuestion.explanation}
                    </p>
                    <div className="pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-600">
                      請看教室大螢幕講解，等待老師點擊「
                      {roomState.currentIdx + 1 < roomState.totalQuestions
                        ? '下一題'
                        : '結束並結算成績'}
                      」進入下一步...
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* 3. 遊戲結束：顯示個人最終成績與名次 + 重新加入房間按鈕 */}
          {roomState.phase === 'FINISHED' && (
            <div className="py-6 text-center space-y-4">
              <Trophy className="w-12 h-12 text-[#EA580C] mx-auto" />
              <div className="text-xs font-medium text-[#0284C7]">測驗結束 · 最終成績結算</div>
              <h3 className="text-2xl font-bold text-[#0B2545]">
                第 {myRankDisplay} 名 · {myStudent?.score ?? 0} 分
              </h3>
              <p className="text-sm text-slate-600 tabular-nums">
                總計答對 {myStudent?.correctCount ?? 0} / {myStudent?.answeredCount ?? 0} 題（正確率{' '}
                {myStudent && myStudent.answeredCount > 0
                  ? Math.round((myStudent.correctCount / myStudent.answeredCount) * 100)
                  : 0}
                %）
              </p>
              <p className="text-xs text-slate-500">
                可觀看教室大螢幕的完整排行榜與老師講解！
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleReturnToJoinScreen}
                  className="w-full py-3 bg-[#0284C7] text-white text-sm font-bold rounded-xl hover:bg-[#0369A1] cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>重新加入房間</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

