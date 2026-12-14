import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';

export type UserRole = 'student' | 'teacher';
export type TeacherInviteMode = 'env' | 'claimed' | 'needs_setup';

export interface PublicUser {
  id: string;
  username: string;
  nickname: string;
  role: UserRole;
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: PublicUser | null;
  authToken: string | null;
  teacherInviteMode: TeacherInviteMode;
  defaultRoleTab?: UserRole;
  onAuthSuccess: (
    token: string,
    user: PublicUser,
    nextInviteMode?: TeacherInviteMode
  ) => void;
  onNicknameUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  authUser,
  authToken,
  teacherInviteMode,
  defaultRoleTab = 'student',
  onAuthSuccess,
  onNicknameUpdated,
  onLogout,
}) => {
  const [roleTab, setRoleTab] = useState<UserRole>(defaultRoleTab);
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [teacherPasscode, setTeacherPasscode] = useState('');
  const [editNickname, setEditNickname] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRoleTab(defaultRoleTab);
      setErrorMsg(null);
      setSuccessMsg(null);
      if (authUser) {
        setEditNickname(authUser.nickname);
      }
    }
  }, [isOpen, defaultRoleTab, authUser]);

  if (!isOpen) return null;

  const resetForms = () => {
    setUsername('');
    setPassword('');
    setNickname('');
    setTeacherPasscode('');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!username.trim() || !password.trim()) {
      setErrorMsg('請輸入帳號與密碼。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '登入失敗，請確認帳號與密碼。');
        return;
      }
      resetForms();
      onAuthSuccess(data.token, data.user);
      onClose();
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (username.trim().length < 2) {
      setErrorMsg('帳號名稱至少需 2 個字元。');
      return;
    }
    if (nickname.trim().length < 1) {
      setErrorMsg('請輸入您想顯示在分數榜上的暱稱。');
      return;
    }
    if (password.trim().length < 4) {
      setErrorMsg('密碼至少需 4 個字元。');
      return;
    }
    if (roleTab === 'teacher' && teacherPasscode.trim().length < 4) {
      setErrorMsg(
        teacherInviteMode === 'needs_setup'
          ? '首次啟用教師系統，請設定至少 4 字元的教師授權碼。'
          : '請輸入教師授權碼。'
      );
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        roleTab === 'teacher' ? '/api/auth/register-teacher' : '/api/auth/register-student';
      const bodyPayload =
        roleTab === 'teacher'
          ? {
              username: username.trim(),
              password: password.trim(),
              nickname: nickname.trim(),
              teacherPasscode: teacherPasscode.trim(),
            }
          : {
              username: username.trim(),
              password: password.trim(),
              nickname: nickname.trim(),
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '註冊失敗，請檢查欄位內容。');
        return;
      }
      resetForms();
      onAuthSuccess(data.token, data.user, data.teacherInviteMode);
      onClose();
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmed = editNickname.trim();
    if (!trimmed) {
      setErrorMsg('暱稱不可為空白。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/nickname', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ nickname: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '更新暱稱失敗。');
        return;
      }
      onNicknameUpdated(data.user);
      setSuccessMsg('暱稱已更新，並同步更新自主淨灘分數榜顯示！');
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B2545]/75 backdrop-blur-xs overflow-y-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-label="帳號登入與個人設定"
    >
      <div className="min-h-full flex items-center justify-center py-4">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[88vh] overflow-y-auto p-6 md:p-7 shadow-2xl space-y-5 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="sticky float-right top-0 p-1.5 text-slate-400 hover:text-[#0B2545] rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

        {authUser ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0284C7]">帳號與遊戲暱稱設定</div>
              <h3 className="text-xl font-bold text-[#0B2545]">
                你好，{authUser.nickname}
              </h3>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">登入帳號</span>
                <span className="font-mono-tabular font-semibold text-[#0B2545]">
                  {authUser.username}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">帳號身分</span>
                <span className="font-semibold text-[#0284C7]">
                  {authUser.role === 'teacher' ? '教師帳號' : '學生帳號'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                {authUser.role === 'teacher'
                  ? '您擁有「教師驗收挑戰獨立題庫資料庫」管理權限，且遊玩自主淨灘遊戲也可將分數記錄在分數榜上。'
                  : '您可於「自主淨灘遊戲」使用此暱稱記錄分數與查看名次；學生帳號不具備教師題庫資料庫存取權限。'}
              </div>
            </div>

            <form onSubmit={handleUpdateNickname} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  排行榜顯示暱稱（1 至 24 字元）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editNickname}
                    onChange={(e) => setEditNickname(e.target.value)}
                    maxLength={24}
                    placeholder="輸入你想在分數榜顯示的暱稱"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg text-[#0B2545]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-[#0284C7] text-white text-xs font-semibold rounded-lg hover:bg-[#0369A1] disabled:bg-slate-300 cursor-pointer shrink-0"
                  >
                    {submitting ? '儲存中...' : '更新暱稱'}
                  </button>
                </div>
              </div>
            </form>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>登出帳號</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-[#0B2545] cursor-pointer"
              >
                完成
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0284C7]">
                海洋守護者會員系統
              </div>
              <h3 className="text-xl font-bold text-[#0B2545]">
                {mode === 'login' ? '帳號登入' : roleTab === 'teacher' ? '註冊教師帳號' : '註冊學生帳號'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {roleTab === 'teacher'
                  ? '教師帳號擁有專屬獨立題庫資料庫可編輯出題，亦可參與自主淨灘分數榜排名。'
                  : '學生登入並設定暱稱後，即可將自主淨灘遊戲成績與名次記錄在分數榜上。'}
              </p>
            </div>

            {/* 身分切換列 */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('student');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  roleTab === 'student'
                    ? 'bg-white text-[#0B2545] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B2545]'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>學生身分</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('teacher');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  roleTab === 'teacher'
                    ? 'bg-[#0B2545] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0B2545]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>教師身分</span>
              </button>
            </div>

            {/* 登入 / 註冊切換 */}
            <div className="flex border-b border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`flex-1 pb-2.5 border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'login'
                    ? 'border-[#0284C7] text-[#0284C7]'
                    : 'border-transparent text-slate-500 hover:text-[#0B2545]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>登入帳號</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                className={`flex-1 pb-2.5 border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'register'
                    ? 'border-[#0284C7] text-[#0284C7]'
                    : 'border-transparent text-slate-500 hover:text-[#0B2545]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>註冊新帳號</span>
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    帳號名稱
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="輸入註冊時設定的帳號"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl text-[#0B2545]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    密碼
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="輸入密碼"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl text-[#0B2545]"
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-[#0284C7] text-white text-sm font-semibold rounded-xl hover:bg-[#0369A1] disabled:bg-slate-300 cursor-pointer"
                >
                  {submitting ? '登入驗證中...' : '登入帳號'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    設定帳號名稱（英數字 2-32 字元）
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={roleTab === 'teacher' ? '例：teacher_lin' : '例：ocean_stu01'}
                    maxLength={32}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl text-[#0B2545]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {roleTab === 'teacher' ? '教師暱稱（顯示於淨灘分數榜）' : '遊戲暱稱（顯示於淨灘分數榜）'}
                  </label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={roleTab === 'teacher' ? '例：林老師' : '例：守護小海龜'}
                    maxLength={24}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl text-[#0B2545]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    設定登入密碼（至少 4 字元）
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="輸入密碼"
                    maxLength={64}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl text-[#0B2545]"
                  />
                </div>

                {roleTab === 'teacher' && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0B2545]">
                      <KeyRound className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>
                        {teacherInviteMode === 'needs_setup'
                          ? '首次設定全站教師授權碼'
                          : '輸入教師授權碼'}
                      </span>
                    </label>
                    <input
                      type="password"
                      value={teacherPasscode}
                      onChange={(e) => setTeacherPasscode(e.target.value)}
                      placeholder={
                        teacherInviteMode === 'needs_setup'
                          ? '設定一組 4 字元以上的教師授權碼'
                          : '請輸入教師授權碼驗證身分'
                      }
                      maxLength={64}
                      className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-lg text-[#0B2545]"
                    />
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {teacherInviteMode === 'needs_setup'
                        ? '目前系統尚未設定教師授權碼，第一位註冊教師將建立該授權碼以保護教師題庫權限。'
                        : '為防止學生自行註冊為教師而取得題庫權限，註冊教師帳號需驗證授權碼。'}
                    </p>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-[#0B2545] text-white text-sm font-semibold rounded-xl hover:bg-[#13315C] disabled:bg-slate-300 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {submitting
                      ? '建立帳號中...'
                      : roleTab === 'teacher'
                      ? '註冊教師帳號並建立獨立題庫'
                      : '註冊學生帳號'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
