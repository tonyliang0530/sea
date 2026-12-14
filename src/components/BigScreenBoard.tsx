import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Hash,
  Link2,
  Send,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { WASTE_CATEGORIES, type WasteCategoryId } from '../data/oceanCurriculum';
import type { AnswerLogEntry } from '../utils/quizEngine';
import { FixedStudentQrCard } from './FixedStudentQrCard';

export interface BoardRoomState {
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
  answerLogs: AnswerLogEntry[];
  themeWeaknessSummary: {
    id: WasteCategoryId;
    theme: string;
    questionCount: number;
    errorRatePct: number;
  }[];
}

const OPTION_COLORS = [
  { letter: 'A', shape: '▲', bg: 'bg-[#0284C7]' },
  { letter: 'B', shape: '◆', bg: 'bg-[#0F766E]' },
  { letter: 'C', shape: '●', bg: 'bg-[#D97706]' },
  { letter: 'D', shape: '■', bg: 'bg-[#DC2626]' },
];

export const BigScreenBoard: React.FC<{
  roomState: BoardRoomState;
  customJoinBaseUrl?: string;
  onExportCsv?: () => void;
  onSyncGrades?: () => void;
  syncFeedback?: string | null;
  standalone?: boolean;
}> = ({
  roomState,
  customJoinBaseUrl,
  onExportCsv,
  onSyncGrades,
  syncFeedback,
  standalone = false,
}) => {
  const resolvedOrigin =
    customJoinBaseUrl && customJoinBaseUrl.trim().length > 0
      ? customJoinBaseUrl.trim().replace(/\/+$/, '')
      : typeof window !== 'undefined'
      ? window.location.origin
      : '';
  const joinUrl = resolvedOrigin ? `${resolvedOrigin}/?join=${roomState.code}` : '';
  const fixedStudentUrl = resolvedOrigin ? `${resolvedOrigin}/?student=1` : '';

  const getCategoryName = (id: WasteCategoryId) =>
    WASTE_CATEGORIES.find((c) => c.id === id)?.name ?? id;

  const totalOptionVotes = roomState.optionVoteCounts.reduce((acc, n) => acc + n, 0);
  const top5Players = roomState.leaderboard.slice(0, 5);

  return (
    <div className={standalone ? 'min-h-screen bg-[#082F49] p-4 md:p-8' : 'space-y-6'}>
      <div className={standalone ? 'max-w-[1280px] mx-auto space-y-6' : 'space-y-6'}>
        {/* 1. 大廳等待加入：Kahoot 風格巨型 PIN 碼 + 加入連結 + 即時已加入學生名單 */}
        {roomState.phase === 'LOBBY' && (
          <div className="bg-[#0B2545] text-white rounded-2xl p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 bg-white text-[#0B2545] rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
              <div className="text-xs font-semibold text-[#0284C7] flex items-center gap-1.5">
                <Hash className="w-4 h-4" />
                <span>輸入房間 PIN 碼或掃描固定 QR Code 加入</span>
              </div>
              <div className="w-full py-4 px-4 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                <div className="text-xs text-slate-500">本場課堂房間代碼 (PIN)</div>
                <div className="text-4xl md:text-5xl font-mono-tabular font-bold tracking-widest text-[#0B2545]">
                  {roomState.code}
                </div>
              </div>
              {fixedStudentUrl && <FixedStudentQrCard studentEntryUrl={fixedStudentUrl} compact />}
              <div className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left space-y-1">
                <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>本場房間直連網址</span>
                </div>
                <div className="text-[11px] text-slate-600 break-all font-mono-tabular">
                  {joinUrl}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="text-xs text-sky-300 font-medium mb-1">
                  海洋守護者 — Kahoot 即時課堂大廳
                </div>
                <h3 className="text-2xl md:text-3xl font-bold">
                  等待同學輸入 PIN 碼或開啟連結加入...
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  出題範圍：{roomState.selectedThemes.map((t) => getCategoryName(t)).join(' · ')}（共{' '}
                  {roomState.totalQuestions} 題，每題 {roomState.secondsPerQuestion} 秒）
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-3">
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-2 text-sky-200">
                    <Users className="w-4 h-4" />
                    <span>已加入的匿名守護者</span>
                  </span>
                  <span className="font-mono-tabular text-amber-300">
                    {roomState.studentCount} 位在線
                  </span>
                </div>

                {roomState.leaderboard.length === 0 ? (
                  <div className="py-6 text-center text-sm text-slate-300">
                    尚未有同學加入，請使用左側 6 位數 PIN 碼或加入連結進入房間！
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {roomState.leaderboard.map((s) => (
                      <div
                        key={s.id}
                        className="px-3 py-1.5 rounded-lg bg-white text-[#0B2545] text-sm font-semibold flex items-center gap-1.5"
                      >
                        <span>{s.creatureIcon}</span>
                        <span>{s.anonymousName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. 作答進行中 / 暫停 / 公布解析 */}
        {roomState.currentQuestion &&
          (roomState.phase === 'ACTIVE' ||
            roomState.phase === 'PAUSED' ||
            roomState.phase === 'REVEALED') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-[#0B2545] text-white rounded-2xl p-8 space-y-7">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-sky-300 font-medium">
                      房間 #{roomState.code} · 第 {roomState.currentIdx + 1} /{' '}
                      {roomState.totalQuestions} 題 · {getCategoryName(roomState.currentQuestion.theme)}
                    </span>
                    <span className="inline-flex items-center gap-2 font-mono-tabular text-2xl font-bold">
                      <Clock className="w-5 h-5 text-amber-400" />
                      <span className={roomState.timeLeft <= 5 ? 'text-[#FB923C]' : 'text-white'}>
                        {roomState.timeLeft}s
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-white/15 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        roomState.timeLeft <= 5 ? 'bg-[#EA580C]' : 'bg-[#38BDF8]'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          (roomState.timeLeft / Math.max(1, roomState.secondsPerQuestion)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <h3 className="text-2xl md:text-3xl font-bold leading-snug text-balance">
                  {roomState.currentQuestion.question}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {roomState.currentQuestion.options.map((opt, idx) => {
                    const style = OPTION_COLORS[idx];
                    const isRevealed = roomState.phase === 'REVEALED';
                    const isCorrect = isRevealed && roomState.currentQuestion?.correctIndex === idx;
                    const votes = roomState.optionVoteCounts[idx] ?? 0;
                    const pct =
                      totalOptionVotes > 0 ? Math.round((votes / totalOptionVotes) * 100) : 0;

                    return (
                      <div
                        key={idx}
                        className={`p-5 rounded-xl border transition-all space-y-3 ${
                          isRevealed
                            ? isCorrect
                              ? 'bg-emerald-600 border-emerald-300 text-white ring-2 ring-emerald-300'
                              : 'bg-white/10 border-white/15 text-slate-200'
                            : `${style.bg} border-white/20 text-white`
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="font-mono-tabular font-bold shrink-0">
                              {style.shape} {style.letter}.
                            </span>
                            <span className="text-base md:text-lg font-medium">{opt}</span>
                          </div>
                          {isRevealed && (
                            <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold shrink-0 bg-black/30 px-2.5 py-1 rounded">
                              {isCorrect ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                              ) : votes > 0 ? (
                                <XCircle className="w-3.5 h-3.5 text-amber-300" />
                              ) : null}
                              <span>
                                {isCorrect ? '正解' : '誤選'} {votes} 人 ({pct}%)
                              </span>
                            </span>
                          )}
                        </div>

                        {isRevealed && (
                          <div className="w-full h-2 bg-black/25 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                isCorrect ? 'bg-emerald-200' : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 每做完一題顯示：選項錯題統計摘要 + 正確答案與觀念解釋 */}
                {roomState.phase === 'REVEALED' && (
                  <div className="p-5 rounded-xl bg-sky-950/90 border border-sky-400/40 space-y-3">
                    {roomState.questionStats && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pb-3 border-b border-white/15 text-center font-mono-tabular">
                        <div className="bg-white/5 rounded-lg p-2">
                          <div className="text-[11px] text-sky-300">本題作答人數</div>
                          <div className="text-base font-bold text-white">
                            {roomState.questionStats.totalAnswered} /{' '}
                            {roomState.questionStats.totalParticipants} 人
                          </div>
                        </div>
                        <div className="bg-emerald-950/60 rounded-lg p-2">
                          <div className="text-[11px] text-emerald-300">答對人數</div>
                          <div className="text-base font-bold text-emerald-300">
                            {roomState.questionStats.correctCount} 人
                          </div>
                        </div>
                        <div className="bg-red-950/60 rounded-lg p-2">
                          <div className="text-[11px] text-amber-300">答錯（錯題數）</div>
                          <div className="text-base font-bold text-amber-300">
                            {roomState.questionStats.wrongCount} 人
                          </div>
                        </div>
                        <div className="bg-white/5 rounded-lg p-2">
                          <div className="text-[11px] text-sky-300">本題錯題率</div>
                          <div className="text-base font-bold text-[#FB923C]">
                            {roomState.questionStats.errorRatePct}%
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="text-sm font-bold text-emerald-300">
                      正確答案：
                      {OPTION_COLORS[roomState.currentQuestion.correctIndex ?? 0]?.letter}.{' '}
                      {
                        roomState.currentQuestion.options[
                          roomState.currentQuestion.correctIndex ?? 0
                        ]
                      }
                    </div>
                    <p className="text-sm md:text-base text-white leading-relaxed">
                      {roomState.currentQuestion.explanation}
                    </p>
                  </div>
                )}

                <div className="pt-3 border-t border-white/15 flex items-center justify-between text-sm text-sky-200 tabular-nums">
                  <span>
                    作答進度：{roomState.answeredThisQ} / {roomState.studentCount} 位同學已送出
                  </span>
                  <span>
                    {roomState.phase === 'PAUSED' ? '狀態：已暫停計時' : '請於教師控制端操作下一題'}
                  </span>
                </div>
              </div>

              {/* 右欄：目前排名前 5 名 */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-[#0B2545] flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#EA580C]" />
                    <span>目前排名前 5 名</span>
                  </h4>
                  <span className="text-xs text-slate-500 font-mono-tabular">
                    共 {roomState.studentCount} 人
                  </span>
                </div>
                {top5Players.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">尚無學生連線</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {top5Players.map((s, idx) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center font-mono-tabular shrink-0 ${
                              idx === 0
                                ? 'bg-[#EA580C] text-white'
                                : idx <= 2
                                ? 'bg-[#0B2545] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span>{s.creatureIcon}</span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0B2545] truncate">
                              {s.anonymousName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono-tabular">
                              答對 {s.correctCount} 題
                              {roomState.phase === 'REVEALED' && s.lastPointsEarned > 0
                                ? ` · 本題 +${s.lastPointsEarned}`
                                : ''}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold text-sm text-[#0284C7] shrink-0">
                          {s.score}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

        {/* 3. 遊戲結束：完整成績結算 + 匿名作答紀錄 + 成績系統串接（僅於遊戲結束顯示） */}
        {roomState.phase === 'FINISHED' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="text-xs font-medium text-[#EA580C] mb-1">
                  測驗結束 · 成績與作答紀錄結算
                </div>
                <h3 className="text-2xl font-bold text-[#0B2545]">
                  最終排行榜、匿名作答紀錄與成績系統串接
                </h3>
              </div>

              {(onExportCsv || onSyncGrades) && (
                <div className="flex flex-wrap gap-2">
                  {onExportCsv && (
                    <button
                      type="button"
                      onClick={onExportCsv}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs md:text-sm font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>匯出成績 CSV</span>
                    </button>
                  )}
                  {onSyncGrades && (
                    <button
                      type="button"
                      onClick={onSyncGrades}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0284C7] text-white text-xs md:text-sm font-medium rounded-lg hover:bg-[#0369A1] cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>傳送成績至校務系統</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {syncFeedback && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs md:text-sm text-emerald-900">
                {syncFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 最終積分排行榜 */}
              <div className="lg:col-span-7 overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-4">名次</th>
                      <th className="py-3 px-4">匿名代號</th>
                      <th className="py-3 px-4 text-right">答對 / 作答</th>
                      <th className="py-3 px-4 text-right">正確率</th>
                      <th className="py-3 px-4 text-right">總積分</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roomState.leaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                          本場無學生作答資料
                        </td>
                      </tr>
                    ) : (
                      roomState.leaderboard.map((s, idx) => {
                        const acc =
                          s.answeredCount > 0
                            ? Math.round((s.correctCount / s.answeredCount) * 100)
                            : 0;
                        return (
                          <tr key={s.id}>
                            <td className="py-3 px-4 font-mono-tabular font-bold text-[#0B2545]">
                              #{idx + 1}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#0B2545]">
                              {s.creatureIcon} {s.anonymousName}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                              {s.correctCount} / {s.answeredCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular">{acc}%</td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0284C7]">
                              {s.score}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* 五大主題弱點統計 */}
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545]">
                  <BarChart3 className="w-4 h-4 text-[#EA580C]" />
                  <span>五大主題最新錯題率</span>
                </div>
                <div className="space-y-3">
                  {roomState.themeWeaknessSummary.map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>{item.theme}</span>
                        <span className="font-mono-tabular text-[#EA580C]">
                          {item.errorRatePct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#EA580C]"
                          style={{ width: `${item.errorRatePct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 匿名作答紀錄明細（僅於遊戲結束顯示） */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-600 flex justify-between">
                <span>本場匿名作答紀錄明細</span>
                <span className="tabular-nums">共 {roomState.answerLogs.length} 筆作答</span>
              </div>
              {roomState.answerLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">本場無學生作答紀錄</div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {roomState.answerLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#0B2545]">{log.anonymousName}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-600 truncate">{log.questionText}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
                        <span
                          className={
                            log.isCorrect ? 'text-emerald-700 font-semibold' : 'text-[#EA580C]'
                          }
                        >
                          {log.isCorrect ? `答對 +${log.pointsEarned}` : '答錯 0 分'}
                        </span>
                        <span className="text-slate-400">{log.responseTimeSec}s</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
