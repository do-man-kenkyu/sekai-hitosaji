import { Globe, X } from 'lucide-react';
import { Language } from '../i18n/translations';

// 言語を選ぶ画面。
// - サイトを開くたびに表示し、選ぶまで閉じられない（dismissible = false）。
//   選んだ言語は端末に保存し、次に開いたときはその言語のボタンを強調しておく。
// - 右上の言語ボタンから開いたときは、閉じるボタンでやめられる。
// 日本語が読めない人にも分かるよう、案内文とボタンは日本語と英語を並べて書く。

const CHOICES: { value: Language; flag: string; label: string; sub: string }[] = [
  { value: 'ja', flag: '🇯🇵', label: '日本語', sub: 'Japanese' },
  { value: 'en', flag: '🇺🇸', label: 'English', sub: '英語' },
];

interface Props {
  current: Language;
  highlightCurrent: boolean;
  dismissible: boolean;
  onSelect: (lang: Language) => void;
  onClose: () => void;
}

export function LanguageChooser({ current, highlightCurrent, dismissible, onSelect, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-[#3d1f00]/90 flex items-center justify-center p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-chooser-title"
    >
      <div className="relative w-full max-w-sm bg-[#faf7f2] rounded-2xl shadow-2xl p-6 text-center">
        {dismissible && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 p-1.5 rounded-full text-[#a07850] hover:bg-[#ede4d3]"
          >
            <X size={20} />
          </button>
        )}
        <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-[#ede4d3] flex items-center justify-center">
          <Globe size={26} className="text-[#7c4a1e]" />
        </div>
        <h2 id="language-chooser-title" className="text-lg font-bold text-[#3d1f00] leading-snug">
          使用する言語を選んでください
        </h2>
        <p className="text-sm text-[#7c4a1e] mt-1 mb-5">Please choose your language</p>
        <div className="grid gap-3">
          {CHOICES.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => onSelect(c.value)}
              className={`flex items-center gap-3 w-full px-4 py-3.5 rounded-xl border-2 text-left transition-colors ${
                current === c.value && highlightCurrent
                  ? 'border-[#7c4a1e] bg-[#fdf5ea]'
                  : 'border-[#e2d5c0] bg-white hover:border-[#c17f3a] hover:bg-[#fdf5ea]'
              }`}
            >
              <span className="text-2xl" aria-hidden="true">{c.flag}</span>
              <span className="flex flex-col">
                <span className="text-base font-bold text-[#3d1f00]">{c.label}</span>
                <span className="text-xs text-[#a07850]">{c.sub}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#a07850] mt-4 leading-relaxed">
          あとから右上の「Language」ボタンで変更できます。<br />
          You can change it later with the “Language” button at the top right.
        </p>
      </div>
    </div>
  );
}
