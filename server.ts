import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  DEFAULT_QUIZ_QUESTIONS,
  WASTE_CATEGORIES,
  type QuizQuestion,
  type WasteCategoryId,
} from './src/data/oceanCurriculum.ts';
import {
  buildGradeSystemPayload,
  calculateAnswerScore,
  calculateErrorRate,
  calculateQuestionWeight,
  drawWeightedQuestions,
  type AnswerLogEntry,
} from './src/utils/quizEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

// ============================================================================
// 1. 伺服器端持久化資料庫（儲存帳號、教師獨立題庫、淨灘遊戲分數榜）
// ============================================================================
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'ocean_guardians_db.json');

export type UserRole = 'student' | 'teacher';

interface StoredUser {
  id: string;
  username: string;
  nickname: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export interface LeaderboardRecord {
  id: string;
  userId: string;
  nickname: string;
  role: UserRole;
  score: number;
  gamesPlayed?: number;
  totalSorted: number;
  casualties: number;
  achievedAt: string;
}

interface StoredRoomState {
  code: string;
  teacherId: string;
  selectedThemes: WasteCategoryId[];
  secondsPerQuestion: number;
  desiredCount: number;
  phase: 'LOBBY' | 'ACTIVE' | 'PAUSED' | 'REVEALED' | 'FINISHED';
  questions: QuizQuestion[];
  currentIdx: number;
  timeLeft: number;
  students: {
    id: string;
    anonymousName: string;
    creatureIcon: string;
    score: number;
    answeredCount: number;
    correctCount: number;
    lastAnswerQuestionIdx: number | null;
    lastAnswerIndex: number | null;
    lastAnswerCorrect: boolean | null;
    lastPointsEarned: number;
    lastResponseTimeSec: number | null;
  }[];
  answerLogs: AnswerLogEntry[];
  createdAt: number;
}

interface PersistentDatabase {
  teacherPasscodeHash: string | null;
  users: StoredUser[];
  teacherQuestionBanks: Record<string, QuizQuestion[]>;
  leaderboard: LeaderboardRecord[];
  rooms: StoredRoomState[];
}

function cloneDefaultQuestions(): QuizQuestion[] {
  return DEFAULT_QUIZ_QUESTIONS.map((q) => ({
    ...q,
    options: [...q.options] as [string, string, string, string],
  }));
}

function loadDatabase(): PersistentDatabase {
  const initial: PersistentDatabase = {
    teacherPasscodeHash: null,
    users: [],
    teacherQuestionBanks: {},
    leaderboard: [],
    rooms: [],
  };
  try {
    if (!DB_FILE_PATH.startsWith(DATA_DIR + path.sep)) {
      return initial;
    }
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistentDatabase>;
      return {
        teacherPasscodeHash:
          typeof parsed.teacherPasscodeHash === 'string' ? parsed.teacherPasscodeHash : null,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        teacherQuestionBanks:
          parsed.teacherQuestionBanks && typeof parsed.teacherQuestionBanks === 'object'
            ? parsed.teacherQuestionBanks
            : {},
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
        rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      };
    }
  } catch {
    // 檔案損毀或首次建立時回傳初始結構
  }
  return initial;
}

const db: PersistentDatabase = loadDatabase();

function saveDatabase(): void {
  try {
    if (!DB_FILE_PATH.startsWith(DATA_DIR + path.sep)) return;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = path.resolve(DATA_DIR, `ocean_guardians_db.${Date.now()}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_FILE_PATH);
  } catch {
    // 若處於唯讀環境則維持記憶體運作不中斷服務
  }
}

function getTeacherBank(teacherId: string): QuizQuestion[] {
  if (!db.teacherQuestionBanks[teacherId]) {
    db.teacherQuestionBanks[teacherId] = cloneDefaultQuestions();
    saveDatabase();
  }
  return db.teacherQuestionBanks[teacherId];
}

// ============================================================================
// 2. 帳號密碼雜湊、教師授權碼與 HMAC Bearer Token 驗證
// ============================================================================
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function getTeacherInviteMode(): 'env' | 'claimed' | 'needs_setup' {
  if (process.env.TEACHER_PASSCODE && process.env.TEACHER_PASSCODE.trim().length > 0) {
    return 'env';
  }
  if (db.teacherPasscodeHash) {
    return 'claimed';
  }
  return 'needs_setup';
}

function hashSecretScrypt(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretScrypt(secret: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(':');
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvSecret(input: string, envValue: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input).digest();
  const envHash = crypto.createHash('sha256').update(envValue).digest();
  return crypto.timingSafeEqual(inputHash, envHash);
}

function signAuthToken(user: StoredUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      userId: user.id,
      role: user.role,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24, // 24 小時有效
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string | undefined): StoredUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
    if (typeof parsed.userId !== 'string') return null;
    const found = db.users.find((u) => u.id === parsed.userId);
    return found ?? null;
  } catch {
    return null;
  }
}

function extractBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

interface AuthedRequest extends express.Request {
  authUser?: StoredUser;
}

function requireAuth(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  const user = verifyAuthToken(extractBearerToken(req));
  if (!user) {
    res.status(401).json({ error: '請先登入帳號後再進行操作。' });
    return;
  }
  req.authUser = user;
  next();
}

function requireTeacherAuth(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  const user = verifyAuthToken(extractBearerToken(req));
  if (!user) {
    res.status(401).json({ error: '請先登入教師帳號。' });
    return;
  }
  if (user.role !== 'teacher') {
    res.status(403).json({ error: '此功能僅限教師帳號使用，學生帳號無權存取教師題庫資料庫。' });
    return;
  }
  req.authUser = user;
  next();
}

function sanitizePublicUser(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    role: user.role,
  };
}

// ============================================================================
// 3. Kahoot 即時課堂房間狀態與題庫連動
// ============================================================================
type RoomPhase = 'LOBBY' | 'ACTIVE' | 'PAUSED' | 'REVEALED' | 'FINISHED';

interface ServerStudent {
  id: string;
  anonymousName: string;
  creatureIcon: string;
  score: number;
  answeredCount: number;
  correctCount: number;
  lastAnswerQuestionIdx: number | null;
  lastAnswerIndex: number | null;
  lastAnswerCorrect: boolean | null;
  lastPointsEarned: number;
  lastResponseTimeSec: number | null;
}

interface RoomState {
  code: string;
  teacherId: string;
  selectedThemes: WasteCategoryId[];
  secondsPerQuestion: number;
  desiredCount: number;
  phase: RoomPhase;
  questions: QuizQuestion[];
  currentIdx: number;
  timeLeft: number;
  students: Map<string, ServerStudent>;
  answerLogs: AnswerLogEntry[];
  createdAt: number;
}

const rooms = new Map<string, RoomState>();

// 啟動時從持久化資料庫還原 12 小時內建立的課堂房間，避免重啟後 QR Code 失效
const ROOM_TTL_MS = 1000 * 60 * 60 * 12;
for (const saved of db.rooms) {
  if (!saved?.code || Date.now() - (saved.createdAt || 0) > ROOM_TTL_MS) continue;
  const studentMap = new Map<string, ServerStudent>();
  for (const s of saved.students || []) {
    studentMap.set(s.id, { ...s });
  }
  rooms.set(saved.code, {
    code: saved.code,
    teacherId: saved.teacherId,
    selectedThemes: saved.selectedThemes,
    secondsPerQuestion: saved.secondsPerQuestion,
    desiredCount: saved.desiredCount,
    phase: saved.phase,
    questions: saved.questions,
    currentIdx: saved.currentIdx,
    timeLeft: saved.timeLeft,
    students: studentMap,
    answerLogs: saved.answerLogs || [],
    createdAt: saved.createdAt,
  });
}

function persistRoomsSnapshot(): void {
  const cutoff = Date.now() - ROOM_TTL_MS;
  db.rooms = Array.from(rooms.values())
    .filter((r) => r.createdAt >= cutoff)
    .slice(-30)
    .map((r) => ({
      code: r.code,
      teacherId: r.teacherId,
      selectedThemes: r.selectedThemes,
      secondsPerQuestion: r.secondsPerQuestion,
      desiredCount: r.desiredCount,
      phase: r.phase,
      questions: r.questions,
      currentIdx: r.currentIdx,
      timeLeft: r.timeLeft,
      students: Array.from(r.students.values()),
      answerLogs: r.answerLogs,
      createdAt: r.createdAt,
    }));
  saveDatabase();
}

interface ClientSocketMeta {
  ws: WebSocket;
  roomCode: string;
  role: 'teacher' | 'board' | 'student';
  teacherId?: string;
  studentId?: string;
}

const roomClients = new Map<string, Set<ClientSocketMeta>>();

function normalizeRoomCode(raw: string): string {
  const ascii = String(raw || '')
    .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
  const urlMatch = ascii.match(/[?&](?:join|board)=([^&#]+)/i);
  const candidate = urlMatch ? decodeURIComponent(urlMatch[1]) : ascii;
  return candidate.replace(/^(?:pin|房號|代碼)[\s:：#＃]*/i, '').replace(/[\s#＃-]+/g, '');
}

function hydrateRoomRecord(saved: StoredRoomState): RoomState {
  const studentMap = new Map<string, ServerStudent>();
  for (const s of saved.students || []) {
    studentMap.set(s.id, { ...s });
  }
  return {
    code: saved.code,
    teacherId: saved.teacherId,
    selectedThemes: saved.selectedThemes,
    secondsPerQuestion: saved.secondsPerQuestion,
    desiredCount: saved.desiredCount,
    phase: saved.phase,
    questions: saved.questions,
    currentIdx: saved.currentIdx,
    timeLeft: saved.timeLeft,
    students: studentMap,
    answerLogs: saved.answerLogs || [],
    createdAt: saved.createdAt,
  };
}

function findRoomByCode(rawCode: string): RoomState | undefined {
  const code = normalizeRoomCode(rawCode);
  if (!code) return undefined;
  const inMemory = rooms.get(code);
  if (inMemory) return inMemory;

  // 若記憶體未命中，嘗試從持久化檔案補讀（避免多進程或重啟造成的延遲）
  try {
    if (DB_FILE_PATH.startsWith(DATA_DIR + path.sep) && fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistentDatabase>;
      const diskRooms = Array.isArray(parsed.rooms) ? parsed.rooms : [];
      const found = diskRooms.find(
        (r) =>
          r &&
          normalizeRoomCode(r.code) === code &&
          Date.now() - (r.createdAt || 0) <= ROOM_TTL_MS
      );
      if (found) {
        const hydrated = hydrateRoomRecord(found);
        rooms.set(hydrated.code, hydrated);
        return hydrated;
      }
    }
  } catch {
    // 忽略讀取錯誤
  }
  return undefined;
}

function generateRoomCode(): string {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function buildSortedRoomLeaderboard(room: RoomState) {
  return Array.from(room.students.values())
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.correctCount - a.correctCount;
    })
    .map((s) => ({
      id: s.id,
      anonymousName: s.anonymousName,
      creatureIcon: s.creatureIcon,
      score: s.score,
      answeredCount: s.answeredCount,
      correctCount: s.correctCount,
      lastAnswerIndex: s.lastAnswerQuestionIdx === room.currentIdx ? s.lastAnswerIndex : null,
      lastAnswerCorrect: s.lastAnswerQuestionIdx === room.currentIdx ? s.lastAnswerCorrect : null,
      lastPointsEarned: s.lastAnswerQuestionIdx === room.currentIdx ? s.lastPointsEarned : 0,
      lastResponseTimeSec:
        s.lastAnswerQuestionIdx === room.currentIdx ? s.lastResponseTimeSec : null,
    }));
}

function buildThemeWeaknessSummary(bank: QuizQuestion[]) {
  return WASTE_CATEGORIES.map((cat) => {
    const catQs = bank.filter((q) => q.theme === cat.id);
    const totalAtt = catQs.reduce((acc, q) => acc + q.totalAttempts, 0);
    const totalWrong = catQs.reduce((acc, q) => acc + q.wrongAttempts, 0);
    const errorRatePct = totalAtt > 0 ? Math.round((totalWrong / totalAtt) * 100) : 0;
    return {
      id: cat.id,
      theme: cat.name,
      questionCount: catQs.length,
      errorRatePct,
    };
  });
}

function serializeRoomForRole(
  room: RoomState,
  role: 'teacher' | 'board' | 'student',
  studentId?: string
) {
  const currentQ = room.questions[room.currentIdx] ?? null;
  const leaderboard = buildSortedRoomLeaderboard(room);
  const answeredThisQ = Array.from(room.students.values()).filter(
    (s) => s.lastAnswerQuestionIdx === room.currentIdx && s.lastAnswerIndex !== null
  ).length;

  const isRevealedOrDone = room.phase === 'REVEALED' || room.phase === 'FINISHED';

  const safeQuestion = currentQ
    ? {
        id: currentQ.id,
        theme: currentQ.theme,
        question: currentQ.question,
        options: currentQ.options,
        correctIndex: role === 'teacher' || isRevealedOrDone ? currentQ.correctIndex : null,
        explanation: role === 'teacher' || isRevealedOrDone ? currentQ.explanation : null,
        errorRatePct: Math.round(calculateErrorRate(currentQ) * 100),
      }
    : null;

  const optionVoteCounts =
    isRevealedOrDone && currentQ
      ? [0, 1, 2, 3].map(
          (optIdx) =>
            Array.from(room.students.values()).filter(
              (s) => s.lastAnswerQuestionIdx === room.currentIdx && s.lastAnswerIndex === optIdx
            ).length
        )
      : [0, 0, 0, 0];

  const answeredStudentsThisQ = Array.from(room.students.values()).filter(
    (s) => s.lastAnswerQuestionIdx === room.currentIdx && s.lastAnswerIndex !== null
  );

  const questionStats =
    isRevealedOrDone && currentQ
      ? (() => {
          const correctCount = answeredStudentsThisQ.filter(
            (s) => s.lastAnswerCorrect === true
          ).length;
          const wrongCount = answeredStudentsThisQ.length - correctCount;
          return {
            totalParticipants: room.students.size,
            totalAnswered: answeredStudentsThisQ.length,
            correctCount,
            wrongCount,
            unansweredCount: Math.max(0, room.students.size - answeredStudentsThisQ.length),
            errorRatePct:
              answeredStudentsThisQ.length > 0
                ? Math.round((wrongCount / answeredStudentsThisQ.length) * 100)
                : 0,
          };
        })()
      : null;

  const myStudent = studentId ? room.students.get(studentId) ?? null : null;
  const teacherBank = getTeacherBank(room.teacherId);

  return {
    code: room.code,
    phase: room.phase,
    selectedThemes: room.selectedThemes,
    secondsPerQuestion: room.secondsPerQuestion,
    totalQuestions: room.questions.length,
    currentIdx: room.currentIdx,
    timeLeft: room.timeLeft,
    studentCount: room.students.size,
    answeredThisQ,
    currentQuestion: safeQuestion,
    optionVoteCounts,
    questionStats,
    leaderboard,
    myStudent: myStudent
      ? {
          id: myStudent.id,
          anonymousName: myStudent.anonymousName,
          creatureIcon: myStudent.creatureIcon,
          score: myStudent.score,
          answeredCount: myStudent.answeredCount,
          correctCount: myStudent.correctCount,
          hasAnsweredCurrent: myStudent.lastAnswerQuestionIdx === room.currentIdx,
          lastAnswerIndex:
            myStudent.lastAnswerQuestionIdx === room.currentIdx ? myStudent.lastAnswerIndex : null,
          lastAnswerCorrect:
            myStudent.lastAnswerQuestionIdx === room.currentIdx ? myStudent.lastAnswerCorrect : null,
          lastPointsEarned:
            myStudent.lastAnswerQuestionIdx === room.currentIdx ? myStudent.lastPointsEarned : 0,
        }
      : null,
    answerLogs:
      room.phase === 'FINISHED' && (role === 'teacher' || role === 'board')
        ? room.answerLogs
        : [],
    themeWeaknessSummary:
      room.phase === 'FINISHED' ? buildThemeWeaknessSummary(teacherBank) : [],
  };
}

function upsertStudentInRoom(
  room: RoomState,
  studentId: string,
  anonymousName: string,
  creatureIcon: string
): void {
  const alias = anonymousName.trim().slice(0, 30) || '匿名海龜';
  const icon = creatureIcon.slice(0, 4) || '🐢';
  const existing = room.students.get(studentId);
  if (!existing) {
    room.students.set(studentId, {
      id: studentId,
      anonymousName: alias,
      creatureIcon: icon,
      score: 0,
      answeredCount: 0,
      correctCount: 0,
      lastAnswerQuestionIdx: null,
      lastAnswerIndex: null,
      lastAnswerCorrect: null,
      lastPointsEarned: 0,
      lastResponseTimeSec: null,
    });
  } else {
    existing.anonymousName = alias;
    existing.creatureIcon = icon;
  }
  persistRoomsSnapshot();
}

function recordStudentAnswerInRoom(
  room: RoomState,
  studentId: string,
  optionIndex: number
): boolean {
  if (room.phase !== 'ACTIVE') return false;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) return false;
  const student = room.students.get(studentId);
  const currentQ = room.questions[room.currentIdx];
  if (!student || !currentQ) return false;
  if (student.lastAnswerQuestionIdx === room.currentIdx) return false;

  const isCorrect = optionIndex === currentQ.correctIndex;
  const responseTimeSec = Math.max(1, room.secondsPerQuestion - room.timeLeft);
  const points = calculateAnswerScore(isCorrect, room.timeLeft, room.secondsPerQuestion);

  student.score += points;
  student.answeredCount += 1;
  if (isCorrect) student.correctCount += 1;
  student.lastAnswerQuestionIdx = room.currentIdx;
  student.lastAnswerIndex = optionIndex;
  student.lastAnswerCorrect = isCorrect;
  student.lastPointsEarned = points;
  student.lastResponseTimeSec = responseTimeSec;

  const bank = getTeacherBank(room.teacherId);
  const bankItem = bank.find((q) => q.id === currentQ.id);
  if (bankItem) {
    bankItem.totalAttempts += 1;
    if (!isCorrect) bankItem.wrongAttempts += 1;
  }
  currentQ.totalAttempts += 1;
  if (!isCorrect) currentQ.wrongAttempts += 1;

  room.answerLogs.unshift({
    id: `${Date.now()}-${studentId}`,
    timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
    studentId,
    anonymousName: student.anonymousName,
    questionId: currentQ.id,
    theme: currentQ.theme,
    questionText: currentQ.question,
    selectedOptionIndex: optionIndex,
    isCorrect,
    pointsEarned: points,
    responseTimeSec,
  });

  persistRoomsSnapshot();
  return true;
}

function broadcastRoomState(room: RoomState): void {
  const clients = roomClients.get(room.code);
  if (!clients) return;

  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    const payload = serializeRoomForRole(room, client.role, client.studentId);
    client.ws.send(JSON.stringify({ type: 'room:state', data: payload }));
  }
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.phase !== 'ACTIVE') continue;
    if (room.timeLeft <= 1) {
      room.timeLeft = 0;
      room.phase = 'REVEALED';
      persistRoomsSnapshot();
      broadcastRoomState(room);
    } else {
      room.timeLeft -= 1;
      broadcastRoomState(room);
    }
  }
}, 1000);

function getSortedGameLeaderboard() {
  return [...db.leaderboard]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.totalSorted !== a.totalSorted) return b.totalSorted - a.totalSorted;
      return a.achievedAt.localeCompare(b.achievedAt);
    })
    .slice(0, 50)
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
}

// ============================================================================
// 4. Express REST API
// ============================================================================
const VALID_THEMES = new Set<string>(WASTE_CATEGORIES.map((c) => c.id));

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // --- 帳號驗證與註冊系統 ---
  app.get('/api/auth/status', (req: AuthedRequest, res) => {
    const user = verifyAuthToken(extractBearerToken(req));
    res.json({
      teacherInviteMode: getTeacherInviteMode(),
      authenticated: Boolean(user),
      user: user ? sanitizePublicUser(user) : null,
    });
  });

  // 學生註冊帳號（暱稱必填，無法設為教師）
  app.post('/api/auth/register-student', (req, res) => {
    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const nickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim() : '';

    if (username.length < 2 || username.length > 32) {
      res.status(400).json({ error: '學生帳號需為 2 至 32 字元。' });
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({ error: '密碼需為 4 至 64 字元。' });
      return;
    }
    if (nickname.length < 1 || nickname.length > 24) {
      res.status(400).json({ error: '請輸入 1 至 24 字元的遊戲暱稱。' });
      return;
    }
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: '此帳號名稱已被使用，請更換帳號或直接登入。' });
      return;
    }

    const user: StoredUser = {
      id: `stu-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      username,
      nickname,
      role: 'student',
      passwordHash: hashSecretScrypt(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDatabase();

    const token = signAuthToken(user);
    res.status(201).json({ token, user: sanitizePublicUser(user) });
  });

  // 教師註冊／首次啟用（需教師授權碼，或系統尚未有任何教師授權碼時首次設定）
  app.post('/api/auth/register-teacher', (req, res) => {
    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const nickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim() : '';
    const teacherPasscode =
      typeof req.body?.teacherPasscode === 'string' ? req.body.teacherPasscode.trim() : '';

    if (username.length < 2 || username.length > 32) {
      res.status(400).json({ error: '教師帳號需為 2 至 32 字元。' });
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({ error: '密碼需為 4 至 64 字元。' });
      return;
    }
    if (nickname.length < 1 || nickname.length > 24) {
      res.status(400).json({ error: '請輸入 1 至 24 字元的教師暱稱。' });
      return;
    }
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: '此帳號名稱已被使用，請直接登入或更換帳號。' });
      return;
    }

    const inviteMode = getTeacherInviteMode();
    if (inviteMode === 'needs_setup') {
      if (teacherPasscode.length < 4 || teacherPasscode.length > 64) {
        res.status(400).json({ error: '首次啟用教師系統，請設定一組 4 字元以上的教師授權碼。' });
        return;
      }
      db.teacherPasscodeHash = hashSecretScrypt(teacherPasscode);
    } else if (inviteMode === 'env' && process.env.TEACHER_PASSCODE) {
      if (!verifyEnvSecret(teacherPasscode, process.env.TEACHER_PASSCODE.trim())) {
        res.status(403).json({ error: '教師授權碼錯誤，無法建立教師帳號。' });
        return;
      }
    } else if (inviteMode === 'claimed' && db.teacherPasscodeHash) {
      if (!verifySecretScrypt(teacherPasscode, db.teacherPasscodeHash)) {
        res.status(403).json({ error: '教師授權碼錯誤，無法建立教師帳號。' });
        return;
      }
    }

    const user: StoredUser = {
      id: `tch-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      username,
      nickname,
      role: 'teacher',
      passwordHash: hashSecretScrypt(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    // 為此教師帳號建立獨立題庫資料庫
    db.teacherQuestionBanks[user.id] = cloneDefaultQuestions();
    saveDatabase();

    const token = signAuthToken(user);
    res.status(201).json({
      token,
      user: sanitizePublicUser(user),
      teacherInviteMode: getTeacherInviteMode(),
    });
  });

  // 學生與教師共用登入（依帳號角色回傳權限）
  app.post('/api/auth/login', (req, res) => {
    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!username || !password) {
      res.status(400).json({ error: '請輸入帳號與密碼。' });
      return;
    }

    const user = db.users.find((u) => u.username === username);
    if (!user || !verifySecretScrypt(password, user.passwordHash)) {
      res.status(401).json({ error: '帳號或密碼錯誤，請重新確認。' });
      return;
    }

    if (user.role === 'teacher' && !db.teacherQuestionBanks[user.id]) {
      db.teacherQuestionBanks[user.id] = cloneDefaultQuestions();
      saveDatabase();
    }

    const token = signAuthToken(user);
    res.json({ token, user: sanitizePublicUser(user) });
  });

  // 更新個人暱稱（同步更新淨灘分數榜暱稱）
  app.patch('/api/auth/nickname', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const nickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim() : '';
    if (nickname.length < 1 || nickname.length > 24) {
      res.status(400).json({ error: '暱稱需為 1 至 24 字元。' });
      return;
    }

    user.nickname = nickname;
    for (const entry of db.leaderboard) {
      if (entry.userId === user.id) {
        entry.nickname = nickname;
      }
    }
    saveDatabase();

    res.json({ user: sanitizePublicUser(user), leaderboard: getSortedGameLeaderboard() });
  });

  // --- 教師專屬獨立題庫資料庫 CRUD（學生帳號無法存取，回傳 403） ---
  app.get('/api/teacher/questions', requireTeacherAuth, (req: AuthedRequest, res) => {
    const bank = getTeacherBank(req.authUser!.id);
    const enriched = bank.map((q) => ({
      ...q,
      errorRatePct: Math.round(calculateErrorRate(q) * 100),
      aiWeight: calculateQuestionWeight(q),
    }));
    res.json({ questions: enriched, themeWeaknessSummary: buildThemeWeaknessSummary(bank) });
  });

  app.post('/api/teacher/questions', requireTeacherAuth, (req: AuthedRequest, res) => {
    const { theme, question, options, correctIndex, explanation } = req.body ?? {};
    if (typeof theme !== 'string' || !VALID_THEMES.has(theme)) {
      res.status(400).json({ error: '請選擇有效的五大主題分類。' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 3) {
      res.status(400).json({ error: '請輸入完整題目文字。' });
      return;
    }
    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((o) => typeof o !== 'string' || o.trim().length === 0)
    ) {
      res.status(400).json({ error: '請輸入 4 個非空白選項。' });
      return;
    }
    if (typeof correctIndex !== 'number' || correctIndex < 0 || correctIndex > 3) {
      res.status(400).json({ error: '請指定正確選項 (0-3)。' });
      return;
    }

    const bank = getTeacherBank(req.authUser!.id);
    const newQ: QuizQuestion = {
      id: `custom-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      theme: theme as WasteCategoryId,
      question: question.trim(),
      options: [
        options[0].trim(),
        options[1].trim(),
        options[2].trim(),
        options[3].trim(),
      ],
      correctIndex,
      explanation:
        typeof explanation === 'string' && explanation.trim().length > 0
          ? explanation.trim()
          : '觀念提醒：請回顧五大海廢分類特性與正確減塑行動。',
      totalAttempts: 0,
      wrongAttempts: 0,
      isCustom: true,
    };

    db.teacherQuestionBanks[req.authUser!.id] = [newQ, ...bank];
    saveDatabase();
    res.status(201).json({ question: newQ });
  });

  // 教師更新／編輯自己資料庫中的題目
  app.put('/api/teacher/questions/:id', requireTeacherAuth, (req: AuthedRequest, res) => {
    const qId = String(req.params.id || '').trim();
    const bank = getTeacherBank(req.authUser!.id);
    const target = bank.find((q) => q.id === qId);
    if (!target) {
      res.status(404).json({ error: '在您的題庫資料庫中找不到此題目。' });
      return;
    }

    const { theme, question, options, correctIndex, explanation } = req.body ?? {};
    if (typeof theme !== 'string' || !VALID_THEMES.has(theme)) {
      res.status(400).json({ error: '請選擇有效的五大主題分類。' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 3) {
      res.status(400).json({ error: '題目文字至少需 3 個字元。' });
      return;
    }
    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((o) => typeof o !== 'string' || o.trim().length === 0)
    ) {
      res.status(400).json({ error: '請填寫 4 個非空白選項。' });
      return;
    }
    if (typeof correctIndex !== 'number' || correctIndex < 0 || correctIndex > 3) {
      res.status(400).json({ error: '請指定正確選項 (0-3)。' });
      return;
    }

    target.theme = theme as WasteCategoryId;
    target.question = question.trim();
    target.options = [
      options[0].trim(),
      options[1].trim(),
      options[2].trim(),
      options[3].trim(),
    ];
    target.correctIndex = correctIndex;
    if (typeof explanation === 'string' && explanation.trim().length > 0) {
      target.explanation = explanation.trim();
    }

    saveDatabase();
    res.json({ question: target });
  });

  // 教師刪除自己資料庫中的題目
  app.delete('/api/teacher/questions/:id', requireTeacherAuth, (req: AuthedRequest, res) => {
    const qId = String(req.params.id || '').trim();
    const bank = getTeacherBank(req.authUser!.id);
    const filtered = bank.filter((q) => q.id !== qId);
    if (filtered.length === bank.length) {
      res.status(404).json({ error: '在您的題庫資料庫中找不到此題目。' });
      return;
    }
    db.teacherQuestionBanks[req.authUser!.id] = filtered;
    saveDatabase();
    res.json({ ok: true });
  });

  // 教師重設自己的題庫回預設 20 題
  app.post('/api/teacher/questions/reset', requireTeacherAuth, (req: AuthedRequest, res) => {
    db.teacherQuestionBanks[req.authUser!.id] = cloneDefaultQuestions();
    saveDatabase();
    res.json({ ok: true });
  });

  // --- 自主淨灘分類遊戲分數榜（學生與教師帳號皆可登錄分數與查看名次） ---
  app.get('/api/leaderboard', (_req, res) => {
    res.json({ leaderboard: getSortedGameLeaderboard() });
  });

  app.post('/api/leaderboard', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const score = Number(req.body?.score);
    const totalSorted = Math.max(0, Math.floor(Number(req.body?.totalSorted) || 0));
    const casualties = Math.max(0, Math.floor(Number(req.body?.casualties) || 0));

    if (!Number.isFinite(score)) {
      res.status(400).json({ error: '無效的分數格式。' });
      return;
    }

    const cleanScore = Math.round(score);
    let target = db.leaderboard.find((e) => e.userId === user.id);

    if (!target) {
      target = {
        id: `lb-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        userId: user.id,
        nickname: user.nickname,
        role: user.role,
        score: cleanScore,
        gamesPlayed: 1,
        totalSorted,
        casualties,
        achievedAt: new Date().toISOString(),
      };
      db.leaderboard.push(target);
    } else {
      target.nickname = user.nickname;
      target.role = user.role;
      target.score += cleanScore;
      target.gamesPlayed = (target.gamesPlayed || 1) + 1;
      target.totalSorted += totalSorted;
      target.casualties += casualties;
      target.achievedAt = new Date().toISOString();
    }

    saveDatabase();
    const sorted = getSortedGameLeaderboard();
    const myRank = sorted.find((e) => e.userId === user.id)?.rank ?? null;

    res.json({
      saved: true,
      roundScore: cleanScore,
      recordedScore: target.score,
      gamesPlayed: target.gamesPlayed ?? 1,
      myRank,
      leaderboard: sorted,
    });
  });

  // --- Kahoot 課堂測驗房間（使用該教師自己的獨立題庫抽題） ---
  app.post('/api/rooms', requireTeacherAuth, (req: AuthedRequest, res) => {
    const teacherId = req.authUser!.id;
    const bank = getTeacherBank(teacherId);
    const rawThemes = Array.isArray(req.body?.selectedThemes) ? req.body.selectedThemes : [];
    const selectedThemes = rawThemes.filter(
      (t: unknown): t is WasteCategoryId => typeof t === 'string' && VALID_THEMES.has(t)
    );
    if (selectedThemes.length === 0) {
      res.status(400).json({ error: '請至少勾選 1 個主題再建立房間。' });
      return;
    }

    const secondsPerQuestion = [15, 20, 30, 60].includes(Number(req.body?.secondsPerQuestion))
      ? Number(req.body.secondsPerQuestion)
      : 20;
    const desiredCount = Math.min(20, Math.max(1, Number(req.body?.desiredCount) || 5));

    const drawn = drawWeightedQuestions(bank, selectedThemes, desiredCount);
    if (drawn.length === 0) {
      res.status(400).json({ error: '您的題庫在所選主題中目前沒有可用題目。' });
      return;
    }

    const code = generateRoomCode();
    const room: RoomState = {
      code,
      teacherId,
      selectedThemes,
      secondsPerQuestion,
      desiredCount,
      phase: 'LOBBY',
      questions: drawn,
      currentIdx: 0,
      timeLeft: secondsPerQuestion,
      students: new Map(),
      answerLogs: [],
      createdAt: Date.now(),
    };
    rooms.set(code, room);
    persistRoomsSnapshot();
    res.status(201).json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.get('/api/rooms/:code/exists', (req, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room) {
      res.status(404).json({ exists: false, error: '找不到此課堂房間代碼，請確認是否輸入正確。' });
      return;
    }
    res.json({ exists: true, code: room.code, phase: room.phase, studentCount: room.students.size });
  });

  // HTTP 備援端點：讓行動裝置即使在 WebSocket 受限網路下也能掃碼加入、同步狀態與送出答案
  app.post('/api/rooms/:code/join', (req, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room) {
      res.status(404).json({ error: '找不到此課堂房間代碼，請確認是否輸入正確。' });
      return;
    }
    const studentId =
      typeof req.body?.studentId === 'string' ? req.body.studentId.trim().slice(0, 40) : '';
    const anonymousName =
      typeof req.body?.anonymousName === 'string' && req.body.anonymousName.trim().length > 0
        ? req.body.anonymousName.trim().slice(0, 30)
        : '匿名海龜';
    const creatureIcon =
      typeof req.body?.creatureIcon === 'string' ? req.body.creatureIcon.slice(0, 4) : '🐢';

    if (!studentId) {
      res.status(400).json({ error: '缺少學生識別碼。' });
      return;
    }

    upsertStudentInRoom(room, studentId, anonymousName, creatureIcon);
    broadcastRoomState(room);
    res.json({ room: serializeRoomForRole(room, 'student', studentId) });
  });

  app.get('/api/rooms/:code/state', (req, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room) {
      res.status(404).json({ error: '找不到此課堂房間代碼。' });
      return;
    }
    const role = req.query.role === 'board' ? 'board' : 'student';
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    res.json({ room: serializeRoomForRole(room, role, studentId) });
  });

  app.post('/api/rooms/:code/answer', (req, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room) {
      res.status(404).json({ error: '找不到此課堂房間代碼。' });
      return;
    }
    const studentId =
      typeof req.body?.studentId === 'string' ? req.body.studentId.trim().slice(0, 40) : '';
    const optionIndex = Number(req.body?.optionIndex);
    if (!studentId || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      res.status(400).json({ error: '無效的作答格式。' });
      return;
    }

    const updated = recordStudentAnswerInRoom(room, studentId, optionIndex);
    if (updated) {
      broadcastRoomState(room);
    }
    res.json({ ok: updated, room: serializeRoomForRole(room, 'student', studentId) });
  });

  app.post('/api/rooms/:code/start', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }

    if (room.phase === 'FINISHED') {
      const bank = getTeacherBank(room.teacherId);
      room.questions = drawWeightedQuestions(bank, room.selectedThemes, room.desiredCount);
      room.answerLogs = [];
      for (const s of room.students.values()) {
        s.score = 0;
        s.answeredCount = 0;
        s.correctCount = 0;
        s.lastAnswerQuestionIdx = null;
        s.lastAnswerIndex = null;
        s.lastAnswerCorrect = null;
        s.lastPointsEarned = 0;
        s.lastResponseTimeSec = null;
      }
    }

    room.currentIdx = 0;
    room.timeLeft = room.secondsPerQuestion;
    room.phase = 'ACTIVE';
    persistRoomsSnapshot();
    broadcastRoomState(room);
    res.json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.post('/api/rooms/:code/pause', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }
    if (room.phase === 'ACTIVE') room.phase = 'PAUSED';
    else if (room.phase === 'PAUSED') room.phase = 'ACTIVE';
    persistRoomsSnapshot();
    broadcastRoomState(room);
    res.json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.post('/api/rooms/:code/reveal', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }
    if (room.phase === 'ACTIVE' || room.phase === 'PAUSED') {
      room.phase = 'REVEALED';
      persistRoomsSnapshot();
      broadcastRoomState(room);
    }
    res.json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.post('/api/rooms/:code/next', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }
    if (room.currentIdx + 1 < room.questions.length) {
      room.currentIdx += 1;
      room.timeLeft = room.secondsPerQuestion;
      room.phase = 'ACTIVE';
    } else {
      room.phase = 'FINISHED';
    }
    persistRoomsSnapshot();
    broadcastRoomState(room);
    res.json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.post('/api/rooms/:code/end', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }
    room.phase = 'FINISHED';
    persistRoomsSnapshot();
    broadcastRoomState(room);
    res.json({ room: serializeRoomForRole(room, 'teacher') });
  });

  app.post('/api/rooms/:code/sync-grades', requireTeacherAuth, (req: AuthedRequest, res) => {
    const room = findRoomByCode(String(req.params.code || ''));
    if (!room || room.teacherId !== req.authUser!.id) {
      res.status(404).json({ error: '找不到您建立的課堂房間。' });
      return;
    }
    if (room.phase !== 'FINISHED') {
      res.status(400).json({ error: '請先結束本輪測驗再匯入校務成績系統。' });
      return;
    }
    const teacherBank = getTeacherBank(room.teacherId);
    const payload = buildGradeSystemPayload(
      buildSortedRoomLeaderboard(room),
      room.selectedThemes,
      buildThemeWeaknessSummary(teacherBank).map((t) => ({
        theme: t.theme,
        errorRatePct: t.errorRatePct,
      }))
    );
    res.json({
      ok: true,
      syncedCount: payload.records.length,
      courseCode: payload.courseCode,
      payload,
    });
  });

  // 掛載 Vite 中介層（開發模式）或靜態檔案（正式環境）
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // 建立共用 HTTP Server 並掛載 WebSocketServer (/ws)
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', `http://localhost:${PORT}`);
    const requestedRoomCode = url.searchParams.get('room') || '';
    const requestedRole = url.searchParams.get('role') || 'student';
    const token = url.searchParams.get('token') || undefined;
    const studentId = url.searchParams.get('studentId') || undefined;

    const room = findRoomByCode(requestedRoomCode);
    if (!room) {
      ws.send(JSON.stringify({ type: 'room:error', error: '找不到此測驗房間，請確認代碼是否正確。' }));
      ws.close();
      return;
    }
    const roomCode = room.code;

    let verifiedRole: 'teacher' | 'board' | 'student' = 'student';
    let teacherId: string | undefined;
    if (requestedRole === 'teacher') {
      const authedTeacher = verifyAuthToken(token);
      if (authedTeacher && authedTeacher.role === 'teacher' && authedTeacher.id === room.teacherId) {
        verifiedRole = 'teacher';
        teacherId = authedTeacher.id;
      }
    } else if (requestedRole === 'board') {
      verifiedRole = 'board';
    }

    const meta: ClientSocketMeta = {
      ws,
      roomCode,
      role: verifiedRole,
      teacherId,
      studentId,
    };

    if (!roomClients.has(roomCode)) {
      roomClients.set(roomCode, new Set());
    }
    roomClients.get(roomCode)!.add(meta);

    ws.send(
      JSON.stringify({
        type: 'room:state',
        data: serializeRoomForRole(room, verifiedRole, studentId),
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'student:join' && verifiedRole === 'student') {
          const sid = typeof msg.studentId === 'string' ? msg.studentId.trim().slice(0, 40) : '';
          const alias =
            typeof msg.anonymousName === 'string' && msg.anonymousName.trim().length > 0
              ? msg.anonymousName.trim().slice(0, 30)
              : '匿名海龜';
          const icon = typeof msg.creatureIcon === 'string' ? msg.creatureIcon.slice(0, 4) : '🐢';
          if (!sid) return;

          meta.studentId = sid;
          upsertStudentInRoom(room, sid, alias, icon);
          broadcastRoomState(room);
          return;
        }

        if (msg.type === 'student:answer' && verifiedRole === 'student') {
          const sid = meta.studentId || (typeof msg.studentId === 'string' ? msg.studentId : '');
          const optionIndex = Number(msg.optionIndex);
          if (!sid) return;
          if (recordStudentAnswerInRoom(room, sid, optionIndex)) {
            broadcastRoomState(room);
          }
        }
      } catch {
        // 忽略格式錯誤訊息
      }
    });

    ws.on('close', () => {
      const set = roomClients.get(roomCode);
      if (set) {
        set.delete(meta);
        if (set.size === 0) roomClients.delete(roomCode);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ocean Guardians server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
