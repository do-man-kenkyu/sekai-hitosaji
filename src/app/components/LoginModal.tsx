import { useState } from 'react';
import { X, Mail, Lock, Eye, EyeOff, Loader2, RefreshCw, Check } from 'lucide-react';
import { signIn, signUp, resendConfirmationEmail } from '../../lib/auth';
import { PREFECTURES } from '../types';
import { getTermsSections, getPrivacySections, CONTACT_EMAIL } from '../legalContent';
import { Language, t } from '../i18n/translations';
import { calculateAge } from '../utils/age';
import { tasteBadgeLabel, prefectureLabel } from '../i18n/labels';

// 登録できる最低年齢
const MIN_AGE = 15;

// 入力欄で選べる最も新しい生年月日（= ちょうど MIN_AGE 歳になる日）。
// toISOString() はUTCに変換されて日付が1日ずれることがあるため、
// 現地時間のまま組み立てる。
function maxAllowedBirthdate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear() - MIN_AGE}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const TASTE_BADGES = [
  '辛党','甘党','塩味好き','酸味好き','苦味好き','旨味好き',
  'グルメ','健康志向','伝統派','冒険派','万能型',
  'スパイスマニア','発酵食品好き','無添加派',
  '減塩派','糖質控えめ','和食派','洋食派','中華好き','エスニック好き',
];

interface Props {
  onClose: () => void;
  onSuccess: () => void;
  language?: Language;
}

export function LoginModal({ onClose, onSuccess, language = 'ja' }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // ログイン用
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // 登録用
  const [nickname, setNickname] = useState('');
  const [fullName, setFullName] = useState('');
  const [birthdate, setBirthdate] = useState('');
  const [gender, setGender] = useState('回答しない');
  const [prefecture, setPrefecture] = useState('');
  const [city, setCity] = useState('');
  const [selectedBadges, setSelectedBadges] = useState<string[]>([]);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [signupDone, setSignupDone] = useState(false);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const handleResend = async () => {
    setResendState('sending');
    try {
      await resendConfirmationEmail(email);
      setResendState('sent');
    } catch {
      setResendState('idle');
    }
  };

  const toggleBadge = (badge: string) => {
    setSelectedBadges(prev =>
      prev.includes(badge) ? prev.filter(b => b !== badge) : [...prev, badge]
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email, password);
      onSuccess();
    } catch (err: any) {
      setError(err.message === 'Invalid login credentials'
        ? t(language, 'authErrCredentials')
        : (err?.message || err?.error_description || t(language, 'authErrLogin')));
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!nickname.trim()) { setError(t(language, 'authErrNickname')); return; }
    if (!fullName.trim()) { setError(t(language, 'authErrFullName')); return; }
    if (!birthdate) { setError(t(language, 'authErrBirthdate')); return; }
    if (calculateAge(birthdate) < MIN_AGE) {
      setError(t(language, 'authErrUnderAge', { age: MIN_AGE }));
      return;
    }
    if (password.length < 6) { setError(t(language, 'authErrPassword')); return; }
    if (!agreedToTerms) { setError(t(language, 'authErrAgree')); return; }
    setLoading(true);
    try {
      const { needsEmailConfirmation } = await signUp({
        email, password, nickname,
        fullName: fullName.trim(),
        birthdate,
        gender, prefecture, city,
        taste_badges: selectedBadges,
      });
      if (needsEmailConfirmation) {
        // メール確認待ち: 確認メール送信済みの画面を表示する
        setSignupDone(true);
      } else {
        // メール確認が無効な場合はそのままログイン完了
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message === 'User already registered'
        ? t(language, 'authErrRegistered')
        : (err?.message || err?.error_description || t(language, 'authErrSignUp')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold">
            {mode === 'login' ? t(language, 'authLogin') : t(language, 'authSignUpTitle')}
          </h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        {signupDone ? (
          <div className="p-8 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
              <Mail size={28} className="text-green-500" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#000000] mb-1">{t(language, 'authMailSentTitle')}</p>
              <p className="text-sm text-gray-600">
                {/* 言語によってメールアドレスの位置が変わるので、{email} の前後で分けて差し込む */}
                {t(language, 'authMailSentBody').split('{email}').map((part, i) => (
                  <span key={i}>
                    {i > 0 && <span className="font-medium text-[#1a1a1a]">{email}</span>}
                    {part}
                  </span>
                ))}
              </p>
            </div>
            <p className="text-xs text-gray-400">
              {t(language, 'authMailSpam')}
            </p>
            {resendState === 'sent' ? (
              <p className="w-full flex items-center justify-center gap-1.5 py-2.5 text-sm text-green-600 font-medium">
                <Check size={16} />
                {t(language, 'authResent')}
              </p>
            ) : (
              <button
                onClick={handleResend}
                disabled={resendState === 'sending'}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 border border-[#000000] text-[#1a1a1a] rounded-xl hover:bg-[#f7f7f7] transition-colors text-sm font-medium"
              >
                {resendState === 'sending'
                  ? <Loader2 size={16} className="animate-spin" />
                  : <RefreshCw size={16} />}
                {t(language, 'authResend')}
              </button>
            )}
            <button
              onClick={onClose}
              className="w-full bg-neutral-900 hover:bg-neutral-700 text-white font-semibold py-3 rounded-xl transition-colors"
            >
              {t(language, 'close')}
            </button>
          </div>
        ) : (
        <>
        <div className="flex border-b">
          <button
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${mode === 'login' ? 'border-neutral-900 text-neutral-700' : 'border-transparent text-gray-500'}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            {t(language, 'authLogin')}
          </button>
          <button
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${mode === 'signup' ? 'border-neutral-900 text-neutral-700' : 'border-transparent text-gray-500'}`}
            onClick={() => { setMode('signup'); setError(''); }}
          >
            {t(language, 'authSignUpTab')}
          </button>
        </div>

        <form onSubmit={mode === 'login' ? handleLogin : handleSignUp} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg p-3">
              {error}
            </div>
          )}

          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-sm font-semibold mb-1">{t(language, 'nickname')} <span className="text-neutral-900">*</span></label>
                <input
                  type="text" value={nickname} onChange={e => setNickname(e.target.value)}
                  placeholder={t(language, 'authNicknamePh')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">{t(language, 'authFullName')} <span className="text-neutral-900">*</span></label>
                <input
                  type="text" value={fullName} onChange={e => setFullName(e.target.value)}
                  placeholder={t(language, 'authFullNamePh')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                  required
                />
                <p className="text-xs text-gray-400 mt-1">{t(language, 'authFullNameNote')}</p>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-semibold mb-1">{t(language, 'authEmail')} <span className="text-neutral-900">*</span></label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="w-full border rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">{t(language, 'authPassword')} <span className="text-neutral-900">*</span></label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? t(language, 'authPasswordPh') : t(language, 'authPassword')}
                className="w-full border rounded-lg pl-9 pr-10 py-2 text-sm focus:outline-none focus:border-neutral-900"
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold mb-1">{t(language, 'authBirthdate')} <span className="text-neutral-900">*</span></label>
                  <input type="date" value={birthdate} onChange={e => setBirthdate(e.target.value)}
                    max={maxAllowedBirthdate()}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                    required
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    {t(language, 'authBirthdateNote', { age: MIN_AGE })}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">{t(language, 'gender')}</label>
                  <select value={gender} onChange={e => setGender(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900">
                    {/* 保存する値は日本語のまま、表示だけ言語に合わせる */}
                    <option value="回答しない">{t(language, 'noAnswer')}</option>
                    <option value="男性">{t(language, 'male')}</option>
                    <option value="女性">{t(language, 'female')}</option>
                    <option value="その他">{t(language, 'otherGender')}</option>
                  </select>
                </div>
              </div>

              {/* 居住地（今住んでいる地域）。出身地と取り違えないよう見出しと説明を付ける */}
              <fieldset>
                <legend className="block text-sm font-semibold mb-0.5">{t(language, 'authResidence')}</legend>
                <p className="text-xs text-gray-400 mb-2">{t(language, 'authResidenceNote')}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">{t(language, 'prefecture')}</label>
                    <select value={prefecture} onChange={e => setPrefecture(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900">
                      <option value="">{t(language, 'authSelect')}</option>
                      {PREFECTURES.map(p => <option key={p} value={p}>{prefectureLabel(language, p)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">{t(language, 'city')}</label>
                    <input type="text" value={city} onChange={e => setCity(e.target.value)}
                      placeholder={t(language, 'authCityPh')}
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                    />
                  </div>
                </div>
              </fieldset>

              <div>
                <label className="block text-sm font-semibold mb-2">{t(language, 'tasteBadges')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {TASTE_BADGES.map(badge => (
                    <button
                      key={badge} type="button"
                      onClick={() => toggleBadge(badge)}
                      className={`py-2 px-2 rounded-full text-xs border transition-all ${
                        selectedBadges.includes(badge)
                          ? 'bg-neutral-900 border-neutral-900 text-white'
                          : 'border-gray-200 text-gray-600 hover:border-neutral-300'
                      }`}
                    >
                      {tasteBadgeLabel(language, badge)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">{t(language, 'terms')}{language === 'ja' ? '・' : ' & '}{t(language, 'privacyPolicy')}</label>
                <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-3 bg-gray-50 text-xs text-gray-700 leading-relaxed">
                  <p className="font-bold text-gray-800 text-sm border-b pb-1">■ {t(language, 'terms')}</p>
                  {getTermsSections(language).map(({ title, body, list, contact }) => (
                    <div key={title}>
                      <p className="font-bold text-gray-800 mb-1">{title}</p>
                      {body && <p>{body}</p>}
                      {list && (
                        <ol className="list-decimal list-inside space-y-0.5">
                          {list.map((item, i) => <li key={i}>{item}</li>)}
                        </ol>
                      )}
                      {contact && (
                        <p className="mt-1 text-gray-500">【{t(language, 'contactWindow')}】{CONTACT_EMAIL}</p>
                      )}
                    </div>
                  ))}
                  <p className="font-bold text-gray-800 text-sm border-b pb-1 pt-2">■ {t(language, 'privacyPolicy')}</p>
                  {getPrivacySections(language).map(({ title, body, list, contact }) => (
                    <div key={title}>
                      <p className="font-bold text-gray-800 mb-1">{title}</p>
                      {body && <p>{body}</p>}
                      {list && (
                        <ol className="list-decimal list-inside space-y-0.5">
                          {list.map((item, i) => <li key={i}>{item}</li>)}
                        </ol>
                      )}
                      {contact && (
                        <p className="mt-1 text-gray-500">【{t(language, 'contactWindow')}】{CONTACT_EMAIL}</p>
                      )}
                    </div>
                  ))}
                </div>
                <label className="flex items-start gap-2 mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={e => setAgreedToTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-neutral-900 flex-shrink-0"
                  />
                  <span className="text-sm text-gray-700">
                    {t(language, 'authAgree')} <span className="text-neutral-900">*</span>
                  </span>
                </label>
              </div>
            </>
          )}

          <button
            type="submit" disabled={loading || (mode === 'signup' && !agreedToTerms)}
            className="w-full bg-neutral-900 hover:bg-neutral-700 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {mode === 'login' ? t(language, 'authLogin') : t(language, 'authRegisterBtn')}
          </button>
        </form>
        </>
        )}
      </div>
    </div>
  );
}
