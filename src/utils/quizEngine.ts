/**
 * 海洋守護者 Ocean Guardians — 課後驗收挑戰核心演算法與成績系統模組
 *
 * 【未來串接真實多人連線 / 學校成績系統之模組替換指南】
 * 1. 題庫與作答統計持久化：
 *    - 目前使用瀏覽器 localStorage（KEY: ocean_guardians_quiz_v1）儲存題目與錯題率。
 *    - 正式上線時，可替換為 WebSocket / Firebase Firestore 即時資料庫，讓多台學生平板同步寫入作答紀錄。
 * 2. 課堂即時推播與狀態同步（Instructor -> Big Screen -> Student）：
 *    - 目前透過同頁面 React 狀態模擬「講師控制台」「大螢幕看板」「學生作答模擬器」三視角連動。
 *    - 若改為真實教室多人連線，只需抽換狀態發送層（例如 Socket.io emit('question:start') 或 Firestore onSnapshot 監聽房間文件 roomId）。
 * 3. 學校成績系統（校務 API）串接：
 *    - 本模組已預留 buildGradeSystemPayload() 與欄位對應規範。
 *    - 實作時將模擬送出函式改為 fetch('https://school-lms.example.edu.tw/api/v1/grades/import', { method: 'POST', headers: { Authorization: 'Bearer ...' }, body: JSON.stringify(payload) }) 即可。
 */

import type { QuizQuestion, WasteCategoryId } from '../data/oceanCurriculum.ts';

export interface StudentSession {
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
}

export interface AnswerLogEntry {
  id: string;
  timestamp: string;
  studentId: string;
  anonymousName: string;
  questionId: string;
  theme: WasteCategoryId;
  questionText: string;
  selectedOptionIndex: number;
  isCorrect: boolean;
  pointsEarned: number;
  responseTimeSec: number;
}

/** AI 錯題率加權係數設定 */
export const AI_BASE_WEIGHT = 1.0;
export const AI_ERROR_BOOST_FACTOR = 4.5;

/**
 * 計算單題錯題率（0.0 ~ 1.0）
 */
export function calculateErrorRate(question: QuizQuestion): number {
  if (question.totalAttempts <= 0) return 0;
  return Math.min(1, Math.max(0, question.wrongAttempts / question.totalAttempts));
}

/**
 * AI 弱點狙擊權重演算法
 * 在教師已勾選的主題範圍內，錯題率越高，權重倍率越高：
 * 權重 = 基礎權重 (1.0) + 錯題率 × 加成係數 (4.5)
 * 例：0% 錯題率 = 1.00x；50% 錯題率 = 3.25x；80% 錯題率 = 4.60x
 */
export function calculateQuestionWeight(question: QuizQuestion): number {
  const errorRate = calculateErrorRate(question);
  return Number((AI_BASE_WEIGHT + errorRate * AI_ERROR_BOOST_FACTOR).toFixed(2));
}

/**
 * 嚴格依「教師勾選主題」進行過濾，並以「錯題率加權無放回抽樣」抽出本輪題目
 * 保證：
 * 1. 未勾選主題的題目「絕對不會」混入本輪抽題。
 * 2. 錯題率越高的題目，越容易被抽中優先複習。
 * 3. 若可用題數少於要求題數，自動以最大可用題數回傳，絕不當機。
 */
export function drawWeightedQuestions(
  allQuestions: QuizQuestion[],
  selectedThemes: WasteCategoryId[],
  desiredCount: number
): QuizQuestion[] {
  // 嚴格主題過濾（Strict Theme Filtering）
  const eligiblePool = allQuestions.filter((q) => selectedThemes.includes(q.theme));
  if (eligiblePool.length === 0 || desiredCount <= 0) {
    return [];
  }

  const targetCount = Math.min(desiredCount, eligiblePool.length);
  const remaining = [...eligiblePool];
  const selected: QuizQuestion[] = [];

  for (let i = 0; i < targetCount; i++) {
    const weights = remaining.map((q) => calculateQuestionWeight(q));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    let randomCursor = Math.random() * totalWeight;
    let chosenIdx = remaining.length - 1;

    for (let j = 0; j < remaining.length; j++) {
      randomCursor -= weights[j];
      if (randomCursor <= 0) {
        chosenIdx = j;
        break;
      }
    }

    selected.push(remaining[chosenIdx]);
    remaining.splice(chosenIdx, 1);
  }

  return selected;
}

/**
 * 計算單題積分：答對基礎分 1000 + 作答速度獎勵最高 500；答錯不扣分（0 分鼓勵參與）
 */
export function calculateAnswerScore(
  isCorrect: boolean,
  remainingSec: number,
  totalSec: number
): number {
  if (!isCorrect) return 0;
  const safeTotal = Math.max(1, totalSec);
  const ratio = Math.min(1, Math.max(0, remainingSec / safeTotal));
  const speedBonus = Math.round(ratio * 500);
  return 1000 + speedBonus;
}

/**
 * 匯出 UTF-8 BOM CSV（支援 Excel 直接打開不亂碼）
 */
export function exportLeaderboardToCSV(
  students: StudentSession[],
  selectedThemes: WasteCategoryId[]
): void {
  const timestamp = new Date().toLocaleString('zh-TW', { hour12: false });
  const headers = [
    '排名',
    '匿名代號',
    '匿名識別碼',
    '作答題數',
    '答對題數',
    '正確率(%)',
    '總積分',
    '測驗主題範圍',
    '匯出時間戳記',
  ];

  const sorted = [...students].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.correctCount - a.correctCount;
  });

  const themeLabels = selectedThemes.join(' / ');

  const rows = sorted.map((student, idx) => {
    const accuracy =
      student.answeredCount > 0
        ? Math.round((student.correctCount / student.answeredCount) * 100)
        : 0;
    return [
      String(idx + 1),
      student.anonymousName,
      student.id,
      String(student.answeredCount),
      String(student.correctCount),
      `${accuracy}%`,
      String(student.score),
      themeLabels,
      timestamp,
    ]
      .map((cell) => `"${cell.replace(/"/g, '""')}"`)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `海洋守護者_課後驗收成績_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 預留給校務成績系統串接之標準 JSON Payload 建構器
 */
export function buildGradeSystemPayload(
  students: StudentSession[],
  selectedThemes: WasteCategoryId[],
  weakestTopics: { theme: string; errorRatePct: number }[]
) {
  return {
    courseCode: 'ENV-OCEAN-101',
    assessmentTitle: '海洋守護者 — 課後驗收挑戰',
    exportedAt: new Date().toISOString(),
    activeThemes: selectedThemes,
    classWeaknessSummary: weakestTopics,
    records: students.map((s) => ({
      anonymousToken: s.id,
      displayAlias: s.anonymousName,
      // 學校系統對應欄位：匯入校務平台時可依匿名代碼配對座號/學號
      schoolSeatMappingHint: 'optional_seat_no',
      answeredCount: s.answeredCount,
      correctCount: s.correctCount,
      accuracyRate:
        s.answeredCount > 0 ? Number((s.correctCount / s.answeredCount).toFixed(2)) : 0,
      totalPoints: s.score,
    })),
  };
}
