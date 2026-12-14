import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  GraduationCap,
  Hash,
  Link2,
  Lock,
  LogOut,
  Monitor,
  Pause,
  Pencil,
  Play,
  PlusCircle,
  RefreshCw,
  Settings2,
  SkipForward,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  WASTE_CATEGORIES,
  type QuizQuestion,
  type WasteCategoryId,
} from '../data/oceanCurriculum';
import { exportLeaderboardToCSV } from '../utils/quizEngine';
import { BigScreenBoard, type BoardRoomState } from './BigScreenBoard';
import { StudentQuizClient } from './StudentQuizClient';
import { FixedStudentQrCard } from './FixedStudentQrCard';
import type { PublicUser, UserRole } from './AuthModal';

type KahootViewTab = 'teacher' | 'board' | 'student';

interface EnrichedQuestion extends QuizQuestion {
  errorRatePct: number;
  aiWeight: number;
}

interface QuizChallengeSectionProps {
  authUser: PublicUser | null;
  authToken: string | null;
  onOpenAuthModal: (preferredRole?: UserRole) => void;
  onLogout: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const QuizChallengeSection: React.FC<QuizChallengeSectionProps> = ({
  authUser,
  authToken,
  onOpenAuthModal,
  onLogout,
}) => {
  const [viewTab, setViewTab] = useState<KahootViewTab>('teacher');

  const isTeacher = authUser?.role === 'teacher' && Boolean(authToken);

  // 題庫與教師設定
  const [questions, setQuestions] = useState<EnrichedQuestion[]>([]);
  const [selectedThemes, setSelectedThemes] = useState<WasteCategoryId[]>([
    'plastic',
    'fishing',
    'single_use',
    'metal_glass',
    'microplastic',
  ]);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<number>(20);
  const [desiredRoundCount, setDesiredRoundCount] = useState<number>(5);
  const [bankSortByError, setBankSortByError] = useState<boolean>(true);

  // 教師新增 / 更新編輯題目表單
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newQTheme, setNewQTheme] = useState<WasteCategoryId>('plastic');
  const [newQText, setNewQText] = useState<string>('');
  const [newQOptions, setNewQOptions] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [newQCorrectIndex, setNewQCorrectIndex] = useState<number>(0);
  const [newQExplanation, setNewQExplanation] = useState<string>('');
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // 課堂房間即時狀態 + PIN 碼與加入連結
  const [roomState, setRoomState] = useState<BoardRoomState | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedPin, setCopiedPin] = useState<boolean>(false);
  const [roomActionNotice, setRoomActionNotice] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // 若切換到大螢幕看板但老師尚未在本機建立房間，支援輸入房號連線
  const [boardRoomInput, setBoardRoomInput] = useState<string>('');
  const [customQrBaseUrl, setCustomQrBaseUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );

  const teacherWsRef = useRef<WebSocket | null>(null);

  // 1. 取得該教師獨立資料庫題庫
  const fetchQuestions = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/teacher/questions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setQuestions([]);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.questions)) {
        setQuestions(data.questions);
      }
    } catch {
      // 忽略暫時性網路異常
    }
  }, []);

  useEffect(() => {
    if (isTeacher && authToken) {
      fetchQuestions(authToken);
    } else {
      setQuestions([]);
      setRoomState(null);
      setEditingQuestionId(null);
      setConfirmDeleteId(null);
      if (teacherWsRef.current) {
        teacherWsRef.current.close();
        teacherWsRef.current = null;
      }
    }
  }, [isTeacher, authToken, fetchQuestions]);

  // 3. 固定不變的學生入口 URL + 單場房間加入連結與大螢幕看板連結
  const normalizedQrOrigin = useMemo(() => {
    const raw = customQrBaseUrl.trim();
    if (!raw) return typeof window !== 'undefined' ? window.location.origin : '';
    try {
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      return new URL(withProto).origin;
    } catch {
      return typeof window !== 'undefined' ? window.location.origin : '';
    }
  }, [customQrBaseUrl]);

  const fixedStudentUrl = useMemo(() => {
    if (!normalizedQrOrigin) return '';
    return `${normalizedQrOrigin}/?student=1`;
  }, [normalizedQrOrigin]);

  const isDevPreviewHost = useMemo(() => {
    try {
      const host = new URL(normalizedQrOrigin).hostname;
      return host.startsWith('ais-dev-') || host.startsWith('ais-pre-');
    } catch {
      return false;
    }
  }, [normalizedQrOrigin]);

  const joinUrl = useMemo(() => {
    if (!roomState?.code || !normalizedQrOrigin) return '';
    return `${normalizedQrOrigin}/?join=${encodeURIComponent(roomState.code)}`;
  }, [roomState?.code, normalizedQrOrigin]);

  const standaloneBoardUrl = useMemo(() => {
    if (!roomState?.code || typeof window === 'undefined') return '';
    return `${window.location.origin}/?board=${encodeURIComponent(roomState.code)}`;
  }, [roomState?.code]);

  const lastTeacherWsMsgRef = useRef<number>(0);

  // 4. WebSocket 即時連線（教師 / 大螢幕看板同步房間狀態）+ HTTP 備援輪詢
  const connectRoomWebSocket = useCallback(
    (roomCode: string, role: 'teacher' | 'board', token: string | null) => {
      if (teacherWsRef.current) {
        teacherWsRef.current.close();
      }
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const tokenParam = token ? `&token=${encodeURIComponent(token)}` : '';
      const ws = new WebSocket(
        `${wsProto}//${window.location.host}/ws?room=${encodeURIComponent(
          roomCode
        )}&role=${role}${tokenParam}`
      );
      teacherWsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          lastTeacherWsMsgRef.current = Date.now();
          const msg = JSON.parse(evt.data);
          if (msg.type === 'room:state') {
            setRoomState(msg.data);
            if (msg.data?.phase === 'FINISHED' && token) {
              fetchQuestions(token);
            }
          } else if (msg.type === 'room:error') {
            setRoomActionNotice(msg.error || '房間連線異常');
          }
        } catch {
          // 忽略解析錯誤
        }
      };
    },
    [fetchQuestions]
  );

  useEffect(() => {
    if (!roomState?.code) return;
    const poll = window.setInterval(async () => {
      const wsOpen =
        teacherWsRef.current &&
        teacherWsRef.current.readyState === WebSocket.OPEN &&
        Date.now() - lastTeacherWsMsgRef.current <= 1200;
      if (wsOpen) return;
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomState.code)}/state?role=board`
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.room) setRoomState(data.room);
        }
      } catch {
        // 忽略單次輪詢錯誤
      }
    }, 1000);
    return () => window.clearInterval(poll);
  }, [roomState?.code]);

  useEffect(() => {
    return () => {
      if (teacherWsRef.current) teacherWsRef.current.close();
    };
  }, []);

  const handleTeacherLogout = () => {
    if (teacherWsRef.current) {
      teacherWsRef.current.close();
      teacherWsRef.current = null;
    }
    setRoomState(null);
    onLogout();
  };

  const toggleTheme = (themeId: WasteCategoryId) => {
    setSelectedThemes((prev) =>
      prev.includes(themeId) ? prev.filter((id) => id !== themeId) : [...prev, themeId]
    );
  };

  const eligibleQuestions = useMemo(
    () => questions.filter((q) => selectedThemes.includes(q.theme)),
    [questions, selectedThemes]
  );

  // 建立房間並生成 QR Code
  const handleCreateRoom = async () => {
    if (!authToken || !isTeacher) return;
    setRoomActionNotice(null);
    setSyncFeedback(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          selectedThemes,
          secondsPerQuestion,
          desiredCount: desiredRoundCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoomActionNotice(data.error || '建立房間失敗');
        return;
      }
      setRoomState(data.room);
      connectRoomWebSocket(data.room.code, 'teacher', authToken);
    } catch {
      setRoomActionNotice('無法連線伺服器建立房間。');
    }
  };

  // 房間流程控制 API
  const callRoomAction = async (action: 'start' | 'pause' | 'reveal' | 'next' | 'end') => {
    if (!authToken || !isTeacher || !roomState) return;
    setRoomActionNotice(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomState.code)}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setRoomActionNotice(data.error || '操作失敗');
        return;
      }
      setRoomState(data.room);
      if (action === 'end' || data.room?.phase === 'FINISHED') {
        fetchQuestions(authToken);
      }
    } catch {
      setRoomActionNotice('網路連線失敗，請再試一次。');
    }
  };

  // 教師開始編輯題目
  const handleStartEditQuestion = (q: EnrichedQuestion) => {
    setEditingQuestionId(q.id);
    setNewQTheme(q.theme);
    setNewQText(q.question);
    setNewQOptions([q.options[0], q.options[1], q.options[2], q.options[3]]);
    setNewQCorrectIndex(q.correctIndex);
    setNewQExplanation(q.explanation);
    setFormNotice(`正在編輯題目：「${q.question.slice(0, 24)}...」`);
  };

  const handleCancelEdit = () => {
    setEditingQuestionId(null);
    setNewQText('');
    setNewQOptions(['', '', '', '']);
    setNewQCorrectIndex(0);
    setNewQExplanation('');
    setFormNotice(null);
  };

  // 教師新增或更新自己獨立題庫資料庫的題目
  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !isTeacher) return;
    if (!newQText.trim() || newQOptions.some((o) => !o.trim())) {
      setFormNotice('請填寫完整題目文字與 4 個選項內容。');
      return;
    }

    try {
      const isEditing = Boolean(editingQuestionId);
      const url = isEditing
        ? `/api/teacher/questions/${encodeURIComponent(editingQuestionId!)}`
        : '/api/teacher/questions';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          theme: newQTheme,
          question: newQText.trim(),
          options: newQOptions.map((o) => o.trim()),
          correctIndex: newQCorrectIndex,
          explanation: newQExplanation.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormNotice(data.error || (isEditing ? '更新題目失敗' : '新增題目失敗'));
        return;
      }

      setEditingQuestionId(null);
      setNewQText('');
      setNewQOptions(['', '', '', '']);
      setNewQCorrectIndex(0);
      setNewQExplanation('');
      setFormNotice(
        isEditing
          ? '已成功更新您題庫資料庫中的題目，學生下一輪即可作答更新內容！'
          : '已成功新增至您的獨立題庫資料庫，並即時參與 AI 加權抽題！'
      );
      fetchQuestions(authToken);
    } catch {
      setFormNotice('無法連線伺服器，儲存題目失敗。');
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!authToken || !isTeacher) return;
    try {
      const res = await fetch(`/api/teacher/questions/${encodeURIComponent(questionId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFormNotice(data.error || '刪除題目失敗');
        return;
      }
      if (editingQuestionId === questionId) {
        handleCancelEdit();
      }
      setConfirmDeleteId(null);
      setFormNotice('已從您的獨立題庫資料庫移除該題目。');
      fetchQuestions(authToken);
    } catch {
      setFormNotice('網路異常，刪除題目失敗。');
    }
  };

  const handleResetDefaultBank = async () => {
    if (!authToken || !isTeacher) return;
    await fetch('/api/teacher/questions/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    setEditingQuestionId(null);
    setConfirmDeleteId(null);
    fetchQuestions(authToken);
    setFormNotice('已將您的題庫重設回預設 20 題與初始錯題率數據。');
  };

  const handleSyncGrades = async () => {
    if (!authToken || !isTeacher || !roomState) return;
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomState.code)}/sync-grades`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSyncFeedback(data.error || '匯入失敗');
        return;
      }
      setSyncFeedback(
        `已成功將 ${data.syncedCount} 筆匿名成績串接至校務系統 API（課程代碼 ${data.courseCode}）。`
      );
    } catch {
      setSyncFeedback('網路連線異常，無法串接成績系統。');
    }
  };

  const handleExportCsv = () => {
    if (!roomState) return;
    const mapped = roomState.leaderboard.map((s) => ({
      id: s.id,
      anonymousName: s.anonymousName,
      creatureIcon: s.creatureIcon,
      score: s.score,
      answeredCount: s.answeredCount,
      correctCount: s.correctCount,
      lastAnswerIndex: s.lastAnswerIndex,
      lastAnswerCorrect: s.lastAnswerCorrect,
      lastPointsEarned: s.lastPointsEarned,
      lastResponseTimeSec: s.lastResponseTimeSec,
    }));
    exportLeaderboardToCSV(mapped, roomState.selectedThemes);
  };

  const handleCopyJoinLink = () => {
    if (!joinUrl) return;
    navigator.clipboard?.writeText(joinUrl).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleCopyPin = () => {
    if (!roomState?.code) return;
    navigator.clipboard?.writeText(roomState.code).then(() => {
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    });
  };

  const handleConnectBoardByPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ascii = boardRoomInput
      .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .trim();
    const urlMatch = ascii.match(/[?&](?:join|board)=([^&#]+)/i);
    const clean = (urlMatch ? decodeURIComponent(urlMatch[1]) : ascii)
      .replace(/^(?:pin|房號|代碼)[\s:：#＃]*/i, '')
      .replace(/[\s#＃-]+/g, '');
    if (!clean) return;
    setRoomActionNotice(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}/state?role=board`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.room) {
        setRoomState(data.room);
      }
    } catch {
      // 交由 WebSocket 連線重試
    }
    connectRoomWebSocket(clean, 'board', null);
  };

  const displayedQuestions = useMemo(() => {
    const list = [...questions];
    if (bankSortByError) {
      return list.sort((a, b) => b.errorRatePct - a.errorRatePct);
    }
    return list;
  }, [questions, bankSortByError]);

  const getCategoryName = (id: WasteCategoryId) =>
    WASTE_CATEGORIES.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="space-y-8 pb-16">
      {/* 頂部切換列：教師控制端 / 大螢幕看板 / 學生作答端 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#0284C7]">
            第二區塊 · Kahoot 即時互動模式 · 教師登入控管 · 連結 / PIN 碼匿名作答
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-[#0B2545]">
            海洋守護者 — 課後驗收挑戰
          </h2>
          <p className="text-sm text-slate-600">
            教師登入設定題目並建立房間 PIN 碼與加入連結，學生輸入房間 PIN 碼或開啟連結即可匿名參賽。
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setViewTab('teacher')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === 'teacher'
                ? 'bg-[#0B2545] text-white shadow-sm'
                : 'text-slate-700 hover:text-[#0B2545]'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>教師控制端</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('board')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === 'board'
                ? 'bg-[#0B2545] text-white shadow-sm'
                : 'text-slate-700 hover:text-[#0B2545]'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>大螢幕看板</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('student')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === 'student'
                ? 'bg-[#0B2545] text-white shadow-sm'
                : 'text-slate-700 hover:text-[#0B2545]'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>學生作答端</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
          分頁一：教師控制端（含教師登入系統 + 題目設定 + PIN 碼與連結 + 控場）
         ==================================================================== */}
      {viewTab === 'teacher' && (
        <>
          {!isTeacher ? (
            <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-5 text-center">
              <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center mx-auto">
                {authUser?.role === 'student' ? (
                  <Lock className="w-6 h-6 text-[#EA580C]" />
                ) : (
                  <GraduationCap className="w-6 h-6" />
                )}
              </div>

              {authUser?.role === 'student' ? (
                <>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-[#0B2545]">
                      學生帳號無「教師獨立題庫資料庫」權限
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      您目前登入為學生帳號（<strong>{authUser.nickname}</strong>）。教師驗收挑戰的獨立題庫編輯與出題控場僅開放給教師帳號，學生請點選上方「學生作答端」輸入房間 PIN 碼進入測驗，或登出後改用教師帳號登入。
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewTab('student')}
                      className="flex-1 py-2.5 px-4 bg-[#0284C7] text-white text-sm font-semibold rounded-xl hover:bg-[#0369A1] cursor-pointer"
                    >
                      前往學生作答端
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onOpenAuthModal('teacher');
                      }}
                      className="flex-1 py-2.5 px-4 border border-slate-300 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 cursor-pointer"
                    >
                      登出並切換教師帳號
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-[#0B2545]">
                      請先登入教師帳號
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      每位教師帳號皆擁有獨立的課後驗收題庫資料庫，可新增、修改、更新題目並產生房間 PIN 碼與加入連結供學生作答。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('teacher')}
                    className="w-full py-3 bg-[#0B2545] text-white text-sm font-semibold rounded-xl hover:bg-[#13315C] cursor-pointer"
                  >
                    開啟教師登入 / 註冊
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {/* 教師已登入狀態條 */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-sky-50 border border-sky-200 rounded-xl">
                <div className="flex items-center gap-2 text-xs md:text-sm font-medium text-[#0B2545]">
                  <Database className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>
                    教師帳號 <strong>{authUser?.nickname}</strong>（{authUser?.username}）獨立題庫資料庫已連線
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleTeacherLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>登出教師帳號</span>
                </button>
              </div>

              {/* 若房間已結束 (FINISHED)，於上方優先顯示成績結算、匿名作答紀錄與成績系統串接 */}
              {roomState?.phase === 'FINISHED' && (
                <BigScreenBoard
                  roomState={roomState}
                  customJoinBaseUrl={normalizedQrOrigin}
                  onExportCsv={handleExportCsv}
                  onSyncGrades={handleSyncGrades}
                  syncFeedback={syncFeedback}
                />
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* 左欄：固定學生入口 QR Code + 五大主題設定 + 即時控場 */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                    <FixedStudentQrCard studentEntryUrl={fixedStudentUrl} />
                    <div className="pt-3 border-t border-slate-200 space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-600">
                        QR Code 對應網站網域（預設目前網址，亦可改為公開部署網址）
                      </label>
                      <input
                        type="url"
                        value={customQrBaseUrl}
                        onChange={(e) => setCustomQrBaseUrl(e.target.value)}
                        placeholder="https://your-public-app-url"
                        className="w-full px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg text-[#0B2545]"
                      />
                      {isDevPreviewHost && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                          提示：目前網域為開發預覽網址，建議於右上角 Deploy 取得公開網址後貼到上方，並於該公開網址開房供學生手機掃碼。
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-[#0B2545]">
                        1. 設定出題主題與秒數
                      </h3>
                      <p className="text-xs text-slate-600">
                        嚴格僅從已勾選的主題中依 AI 錯題率加權抽題。
                      </p>
                    </div>

                    <div className="space-y-2">
                      {WASTE_CATEGORIES.map((cat) => {
                        const checked = selectedThemes.includes(cat.id);
                        const countInTheme = questions.filter((q) => q.theme === cat.id).length;
                        return (
                          <label
                            key={cat.id}
                            className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-sky-50/70 border-[#0284C7]'
                                : 'bg-slate-50 border-slate-200 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTheme(cat.id)}
                                className="w-4 h-4 accent-[#0284C7] rounded cursor-pointer shrink-0"
                              />
                              <span className="text-sm font-semibold text-[#0B2545] truncate">
                                {cat.indexNumber}. {cat.name}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500 font-mono-tabular shrink-0">
                              {countInTheme} 題
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {selectedThemes.length === 0 && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2 text-xs text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                        <span>請至少勾選 1 個主題才能建立房間並產生 PIN 碼與連結。</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          每題秒數
                        </label>
                        <select
                          value={secondsPerQuestion}
                          onChange={(e) => setSecondsPerQuestion(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0B2545]"
                        >
                          <option value={15}>15 秒</option>
                          <option value={20}>20 秒</option>
                          <option value={30}>30 秒</option>
                          <option value={60}>60 秒</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          本輪題數
                        </label>
                        <select
                          value={desiredRoundCount}
                          onChange={(e) => setDesiredRoundCount(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0B2545]"
                        >
                          <option value={3}>3 題</option>
                          <option value={5}>5 題</option>
                          <option value={8}>8 題</option>
                          <option value={10}>10 題</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={eligibleQuestions.length === 0}
                      onClick={handleCreateRoom}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#0284C7] text-white text-sm font-semibold rounded-xl hover:bg-[#0369A1] disabled:bg-slate-300 cursor-pointer"
                    >
                      <Hash className="w-4 h-4" />
                      <span>
                        {roomState ? '重新設定並產生新房間 PIN 碼' : '建立課堂房間並產生 PIN 碼與連結'}
                      </span>
                    </button>

                    {roomActionNotice && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                        {roomActionNotice}
                      </div>
                    )}
                  </div>

                  {/* 已建立房間後：顯示房間 PIN 碼、加入連結與教師即時控場按鈕 */}
                  {roomState && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-medium text-[#0284C7]">
                            已開啟課堂房間
                          </div>
                          <h3 className="text-2xl font-bold text-[#0B2545] font-mono-tabular tracking-wider">
                            PIN: {roomState.code}
                          </h3>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                          {roomState.studentCount} 位學生已加入
                        </span>
                      </div>

                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[#0B2545] flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
                            <span>學生可輸入 PIN 碼或直接開啟加入連結</span>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyPin}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                          >
                            {copiedPin ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedPin ? '已複製 PIN' : '複製 PIN 碼'}</span>
                          </button>
                        </div>

                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-mono-tabular text-slate-600 break-all">
                          {joinUrl}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyJoinLink}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                          >
                            {copiedLink ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedLink ? '已複製連結' : '複製加入連結'}</span>
                          </button>
                          <a
                            href={standaloneBoardUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>開啟大螢幕視窗</span>
                          </a>
                          <a
                            href={joinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>開新分頁開啟學生端</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setViewTab('student')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-sky-50 border border-sky-200 text-[#0284C7] rounded-lg hover:bg-sky-100 cursor-pointer"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>切換學生作答端</span>
                          </button>
                        </div>
                      </div>

                      {/* 教師即時控場按鈕列 */}
                      <div className="space-y-2.5 pt-2 border-t border-slate-200">
                        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                          <span>
                            進度：第 {roomState.currentIdx + 1} / {roomState.totalQuestions} 題
                          </span>
                          <span>
                            已作答：{roomState.answeredThisQ} / {roomState.studentCount} · 剩餘{' '}
                            {roomState.timeLeft}s
                          </span>
                        </div>

                        {roomState.phase === 'REVEALED' && (
                          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                            已公布本題正解、錯題統計與學生積分排名！請點擊下方「
                            {roomState.currentIdx + 1 < roomState.totalQuestions
                              ? '下一題'
                              : '結束並結算成績'}
                            」推進測驗。
                          </div>
                        )}

                        {(roomState.phase === 'LOBBY' || roomState.phase === 'FINISHED') && (
                          <button
                            type="button"
                            onClick={() => callRoomAction('start')}
                            className="w-full inline-flex items-center justify-center gap-2 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-xl hover:bg-emerald-800 cursor-pointer"
                          >
                            <Play className="w-4 h-4" />
                            <span>
                              {roomState.phase === 'FINISHED'
                                ? '依最新錯題率再開新一輪'
                                : '開始測驗（同步投影到大螢幕）'}
                            </span>
                          </button>
                        )}

                        {roomState.phase !== 'LOBBY' && roomState.phase !== 'FINISHED' && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={roomState.phase === 'REVEALED'}
                              onClick={() => callRoomAction('pause')}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                            >
                              {roomState.phase === 'PAUSED' ? (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  <span>繼續計時</span>
                                </>
                              ) : (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <span>暫停計時</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={roomState.phase === 'REVEALED'}
                              onClick={() => callRoomAction('reveal')}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-amber-50 border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>公布答案解析</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => callRoomAction('next')}
                              className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white rounded-lg cursor-pointer ${
                                roomState.phase === 'REVEALED'
                                  ? 'bg-[#0284C7] hover:bg-[#0369A1] ring-2 ring-sky-300'
                                  : 'bg-[#0B2545] hover:bg-[#13315C]'
                              }`}
                            >
                              <SkipForward className="w-3.5 h-3.5" />
                              <span>
                                {roomState.currentIdx + 1 < roomState.totalQuestions
                                  ? '下一題'
                                  : '結束並結算成績'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => callRoomAction('end')}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-red-50 border border-red-200 text-red-700 rounded-lg hover:bg-red-100 cursor-pointer"
                            >
                              <span>結束測驗顯示成績</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 右欄：AI 錯題率智慧加權題庫 + 教師自行新增題目 */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-[#0B2545] flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#EA580C]" />
                          <span>2. AI 錯題率智慧加權題庫（共 {questions.length} 題）</span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          錯題率越高抽中機率越高，遊戲結束後會自動更新各題錯題率。
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setBankSortByError((prev) => !prev)}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {bankSortByError ? '錯題率由高到低' : '題庫預設順序'}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetDefaultBank}
                          title="還原預設題庫"
                          className="p-1.5 text-slate-500 hover:text-[#0B2545] border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto max-h-[340px] overflow-y-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-xs text-slate-600 z-10">
                          <tr>
                            <th className="py-2.5 px-3 font-semibold">所屬主題</th>
                            <th className="py-2.5 px-3 font-semibold">題目內容</th>
                            <th className="py-2.5 px-3 font-semibold text-right">錯 / 總</th>
                            <th className="py-2.5 px-3 font-semibold text-right">錯題率</th>
                            <th className="py-2.5 px-3 font-semibold text-right">AI 權重</th>
                            <th className="py-2.5 px-3 font-semibold text-right">資料庫操作</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {displayedQuestions.map((q) => {
                            const inScope = selectedThemes.includes(q.theme);
                            const isBeingEdited = editingQuestionId === q.id;
                            const isConfirmingDelete = confirmDeleteId === q.id;
                            return (
                              <tr
                                key={q.id}
                                className={
                                  isBeingEdited
                                    ? 'bg-sky-50'
                                    : inScope
                                    ? 'bg-white'
                                    : 'bg-slate-50/70 opacity-60'
                                }
                              >
                                <td className="py-2.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                                  {getCategoryName(q.theme)}
                                </td>
                                <td className="py-2.5 px-3 text-xs md:text-sm text-[#0B2545] max-w-xs">
                                  <div className="line-clamp-2">{q.question}</div>
                                </td>
                                <td className="py-2.5 px-3 text-xs text-slate-600 text-right font-mono-tabular whitespace-nowrap">
                                  {q.wrongAttempts} / {q.totalAttempts}
                                </td>
                                <td className="py-2.5 px-3 text-xs font-semibold text-right font-mono-tabular whitespace-nowrap">
                                  <span
                                    className={
                                      q.errorRatePct >= 50
                                        ? 'text-[#EA580C]'
                                        : q.errorRatePct >= 30
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                    }
                                  >
                                    {q.errorRatePct}%
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-xs font-bold text-[#0284C7] text-right font-mono-tabular whitespace-nowrap">
                                  {q.aiWeight.toFixed(2)}x
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditQuestion(q)}
                                      title="編輯更新此題"
                                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0284C7] hover:bg-sky-100 rounded cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>編輯</span>
                                    </button>
                                    {isConfirmingDelete ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteQuestion(q.id)}
                                        className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                                      >
                                        確定刪除
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(q.id)}
                                        title="從題庫移除"
                                        className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* 新增或更新題目表單（寫入此教師的獨立題庫資料庫） */}
                  <form
                    onSubmit={handleSaveQuestion}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {editingQuestionId ? (
                          <Pencil className="w-5 h-5 text-[#EA580C]" />
                        ) : (
                          <PlusCircle className="w-5 h-5 text-[#0284C7]" />
                        )}
                        <h3 className="text-lg font-bold text-[#0B2545]">
                          {editingQuestionId
                            ? '3. 編輯／更新您的題庫題目'
                            : '3. 新增題目至您的獨立題庫'}
                        </h3>
                      </div>
                      {editingQuestionId && (
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="text-xs font-medium text-slate-600 hover:text-[#0B2545] underline cursor-pointer"
                        >
                          取消編輯
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          歸屬五大主題
                        </label>
                        <select
                          value={newQTheme}
                          onChange={(e) => setNewQTheme(e.target.value as WasteCategoryId)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#0B2545]"
                        >
                          {WASTE_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.indexNumber}. {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          題目文字
                        </label>
                        <input
                          type="text"
                          value={newQText}
                          onChange={(e) => setNewQText(e.target.value)}
                          placeholder="輸入題目內容"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-[#0B2545]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {newQOptions.map((opt, idx) => (
                        <div key={idx}>
                          <label className="flex items-center justify-between text-xs text-slate-600 mb-1">
                            <span>選項 {OPTION_LETTERS[idx]}</span>
                            <button
                              type="button"
                              onClick={() => setNewQCorrectIndex(idx)}
                              className={`text-xs font-medium cursor-pointer ${
                                newQCorrectIndex === idx
                                  ? 'text-emerald-700 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {newQCorrectIndex === idx ? '✓ 正解' : '設為正解'}
                            </button>
                          </label>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const copy = [...newQOptions] as [string, string, string, string];
                              copy[idx] = e.target.value;
                              setNewQOptions(copy);
                            }}
                            placeholder={`選項 ${OPTION_LETTERS[idx]}`}
                            className={`w-full px-3 py-2 text-sm border rounded-lg text-[#0B2545] ${
                              newQCorrectIndex === idx
                                ? 'border-emerald-500 bg-emerald-50/40'
                                : 'border-slate-300'
                            }`}
                          />
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        簡短觀念解析
                      </label>
                      <input
                        type="text"
                        value={newQExplanation}
                        onChange={(e) => setNewQExplanation(e.target.value)}
                        placeholder="公布答案時呈現的觀念提醒"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-[#0B2545]"
                      />
                    </div>

                    {formNotice && (
                      <div className="text-xs text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg p-3">
                        {formNotice}
                      </div>
                    )}

                    <button
                      type="submit"
                      className={`w-full py-2.5 text-white text-sm font-medium rounded-lg cursor-pointer ${
                        editingQuestionId
                          ? 'bg-[#EA580C] hover:bg-[#C2410C]'
                          : 'bg-[#0B2545] hover:bg-[#13315C]'
                      }`}
                    >
                      {editingQuestionId
                        ? '儲存更新至教師獨立題庫資料庫'
                        : '加入我的獨立題庫資料庫'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ====================================================================
          分頁二：大螢幕看板（教室投影用：PIN 碼大廳 + 題目倒數 + 結束成績）
         ==================================================================== */}
      {viewTab === 'board' && (
        <>
          {roomState ? (
            <BigScreenBoard
              roomState={roomState}
              customJoinBaseUrl={normalizedQrOrigin}
              onExportCsv={handleExportCsv}
              onSyncGrades={isTeacher ? handleSyncGrades : undefined}
              syncFeedback={syncFeedback}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
              <Monitor className="w-10 h-10 text-[#0284C7] mx-auto" />
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-[#0B2545]">連接課堂大螢幕看板</h3>
                <p className="text-xs text-slate-600">
                  請先由教師控制端登入並建立房間，或直接輸入 6 位數房間代碼連線投影。
                </p>
              </div>
              <form onSubmit={handleConnectBoardByPin} className="flex gap-2">
                <input
                  type="text"
                  value={boardRoomInput}
                  onChange={(e) => setBoardRoomInput(e.target.value)}
                  placeholder="輸入 6 位數房號"
                  className="flex-1 px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C] cursor-pointer"
                >
                  連線
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* ====================================================================
          分頁三：學生作答端（保持掛載，切換分頁測試時不會中斷已加入的房間連線）
         ==================================================================== */}
      <div className={viewTab === 'student' ? '' : 'hidden'}>
        <StudentQuizClient initialRoomCode={roomState?.code || ''} />
      </div>
    </div>
  );
};
