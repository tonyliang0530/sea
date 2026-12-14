/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { TeachingSection } from './components/TeachingSection';
import { QuizChallengeSection } from './components/QuizChallengeSection';
import { SortingGameSection } from './components/SortingGameSection';
import { StudentQuizClient } from './components/StudentQuizClient';
import { BigScreenBoard, type BoardRoomState } from './components/BigScreenBoard';
import {
  AuthModal,
  type PublicUser,
  type TeacherInviteMode,
  type UserRole,
} from './components/AuthModal';
import { exportLeaderboardToCSV } from './utils/quizEngine';

type ActiveSection = 'teach' | 'quiz' | 'game';

function getInitialQueryParams() {
  if (typeof window === 'undefined') {
    return {
      joinCode: null as string | null,
      boardCode: null as string | null,
      studentMode: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawJoin = params.get('join')?.replace(/^#/, '').trim() || null;
  const rawBoard = params.get('board')?.replace(/^#/, '').trim() || null;
  const studentMode = params.get('student') === '1' || params.get('student') === 'true';
  return {
    joinCode: rawJoin,
    boardCode: rawBoard,
    studentMode,
  };
}

const StandaloneBigScreenRoute: React.FC<{
  boardCode: string;
  onExit: () => void;
}> = ({ boardCode, onExit }) => {
  const [roomState, setRoomState] = useState<BoardRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let wsConnected = false;
    let lastWsMsgAt = 0;

    // 立即透過 HTTP 載入初始狀態，避免 WebSocket 尚未建立前卡住
    fetch(`/api/rooms/${encodeURIComponent(boardCode)}/state?role=board`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.error || '找不到房間');
          return;
        }
        const data = await res.json();
        if (data?.room) setRoomState(data.room);
      })
      .catch(() => {
        // 交由 WebSocket 或輪詢重試
      });

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(
      `${wsProto}//${window.location.host}/ws?room=${encodeURIComponent(boardCode)}&role=board`
    );

    ws.onopen = () => {
      wsConnected = true;
      lastWsMsgAt = Date.now();
    };

    ws.onmessage = (evt) => {
      try {
        lastWsMsgAt = Date.now();
        const msg = JSON.parse(evt.data);
        if (msg.type === 'room:state') setRoomState(msg.data);
        else if (msg.type === 'room:error') setErrorMsg(msg.error || '找不到房間');
      } catch {
        // 忽略解析錯誤
      }
    };

    ws.onclose = () => {
      wsConnected = false;
    };

    ws.onerror = () => {
      wsConnected = false;
    };

    const pollTimer = window.setInterval(async () => {
      if (wsConnected && ws.readyState === WebSocket.OPEN && Date.now() - lastWsMsgAt <= 1200) {
        return;
      }
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(boardCode)}/state?role=board`);
        if (res.ok) {
          const data = await res.json();
          if (data?.room) setRoomState(data.room);
        }
      } catch {
        // 忽略單次輪詢錯誤
      }
    }, 1000);

    return () => {
      window.clearInterval(pollTimer);
      ws.close();
    };
  }, [boardCode]);

  if (errorMsg) {
    return (
      <div className="min-h-screen bg-[#082F49] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <h2 className="text-xl font-bold text-[#0B2545]">無法開啟大螢幕看板</h2>
          <p className="text-sm text-slate-600">{errorMsg}</p>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 bg-[#0B2545] text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            返回首頁
          </button>
        </div>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="min-h-screen bg-[#082F49] flex items-center justify-center text-white text-sm">
        連線大螢幕看板中（房間 #{boardCode}）...
      </div>
    );
  }

  const handleExportCsv = () => {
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

  return (
    <BigScreenBoard
      roomState={roomState}
      standalone
      onExportCsv={handleExportCsv}
    />
  );
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('teach');
  const [queryMode, setQueryMode] = useState(() => getInitialQueryParams());

  // 統一帳號驗證狀態（Bearer Token 僅存在 React 記憶體，絕不寫入 localStorage/sessionStorage）
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<PublicUser | null>(null);
  const [teacherInviteMode, setTeacherInviteMode] = useState<TeacherInviteMode>('needs_setup');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authDefaultRole, setAuthDefaultRole] = useState<UserRole>('student');

  useEffect(() => {
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (data?.teacherInviteMode) {
          setTeacherInviteMode(data.teacherInviteMode);
        }
      })
      .catch(() => {
        // 保持預設狀態
      });
  }, []);

  const openAuthModal = (preferredRole: UserRole = 'student') => {
    setAuthDefaultRole(preferredRole);
    setIsAuthModalOpen(true);
  };

  const handleAuthSuccess = (
    token: string,
    user: PublicUser,
    nextInviteMode?: TeacherInviteMode
  ) => {
    setAuthToken(token);
    setAuthUser(user);
    if (nextInviteMode) setTeacherInviteMode(nextInviteMode);
  };

  const handleNicknameUpdated = (updatedUser: PublicUser) => {
    setAuthUser(updatedUser);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
  };

  const clearQueryRoute = () => {
    window.history.pushState(null, '', window.location.pathname);
    setQueryMode({ joinCode: null, boardCode: null, studentMode: false });
  };

  // 若為固定學生入口 QR Code (?student=1) 或加入連結 (?join=XXXXXX)，直接顯示乾淨的學生匿名作答頁面
  if (queryMode.joinCode || queryMode.studentMode) {
    return (
      <StudentQuizClient
        initialRoomCode={queryMode.joinCode || ''}
        standalone
        onExitStandalone={clearQueryRoute}
      />
    );
  }

  // 若為獨立大螢幕投影連結 (?board=XXXXXX)，直接顯示 Kahoot 大螢幕看板
  if (queryMode.boardCode) {
    return (
      <StandaloneBigScreenRoute
        boardCode={queryMode.boardCode}
        onExit={clearQueryRoute}
      />
    );
  }

  const handleNavigate = (section: ActiveSection) => {
    if (window.location.hash.startsWith('#/category/')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B2545]">
      {/* 單行三區段頂部導覽列（Top Bar Contract） */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* 區段一：單一品牌文字識別 */}
          <button
            type="button"
            onClick={() => handleNavigate('teach')}
            className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-[#0B2545] whitespace-nowrap shrink-0 cursor-pointer"
          >
            海洋守護者
          </button>

          {/* 區段二：三大核心區塊單行導覽連結 */}
          <nav
            aria-label="主要功能區塊"
            className="flex items-center gap-3 sm:gap-8 text-xs sm:text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => handleNavigate('teach')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'teach'
                  ? 'border-[#0284C7] text-[#0284C7] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-[#0B2545]'
              }`}
            >
              教學內容
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('quiz')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'quiz'
                  ? 'border-[#0284C7] text-[#0284C7] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-[#0B2545]'
              }`}
            >
              教師驗收挑戰
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('game')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'game'
                  ? 'border-[#0284C7] text-[#0284C7] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-[#0B2545]'
              }`}
            >
              自主淨灘遊戲
            </button>
          </nav>

          {/* 區段三：單一主要行動按鈕（登入／註冊／暱稱設定） */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal(activeSection === 'quiz' ? 'teacher' : 'student')}
              className={`px-3 sm:px-4 py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                authUser
                  ? 'bg-sky-50 text-[#0B2545] border border-sky-200 hover:bg-sky-100'
                  : 'bg-[#0B2545] text-white hover:bg-[#13315C]'
              }`}
            >
              {authUser
                ? `${authUser.nickname} · ${authUser.role === 'teacher' ? '教師' : '學生'}`
                : '登入 / 註冊'}
            </button>
          </div>
        </div>
      </header>

      {/* 主內容工作區 */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {activeSection === 'teach' && <TeachingSection onNavigateSection={handleNavigate} />}
        <div className={activeSection === 'quiz' ? '' : 'hidden'}>
          <QuizChallengeSection
            authUser={authUser}
            authToken={authToken}
            onOpenAuthModal={openAuthModal}
            onLogout={handleLogout}
          />
        </div>
        {activeSection === 'game' && (
          <SortingGameSection
            authUser={authUser}
            authToken={authToken}
            onOpenAuthModal={openAuthModal}
          />
        )}
      </main>

      {/* 簡潔頁尾 */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>海洋守護者 Ocean Guardians · 國中海洋保育與海廢教育互動平台</div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('teach')}
              className="hover:text-[#0B2545] cursor-pointer"
            >
              教學圖鑑
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('quiz')}
              className="hover:text-[#0B2545] cursor-pointer"
            >
              課後驗收挑戰
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('game')}
              className="hover:text-[#0B2545] cursor-pointer"
            >
              淨灘分類遊戲
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        authUser={authUser}
        authToken={authToken}
        teacherInviteMode={teacherInviteMode}
        defaultRoleTab={authDefaultRole}
        onAuthSuccess={handleAuthSuccess}
        onNicknameUpdated={handleNicknameUpdated}
        onLogout={handleLogout}
      />
    </div>
  );
}
