import { Language } from '../i18n/translations';
import { withBase } from '../assetPath';

// 言語を選ぶ画面。
// その端末で初めて開いたときだけ表示し、選ぶまで閉じられない。選んだ言語は端末に保存し、次からはその言語で開く。
// あとから変えるときは、右上の「JP | EN」を押す。
// 日本語が読めない人にも分かるよう、案内文とボタンは日本語と英語を並べて書く。

const CHOICES: { value: Language; label: string; sub: string }[] = [
  { value: 'ja', label: '日本語', sub: 'Japanese' },
  { value: 'en', label: 'English', sub: '英語' },
];

interface Props {
  /** 前に選んだ言語（強調する）。無ければ null */
  highlight: Language | null;
  onSelect: (lang: Language) => void;
}

export function LanguageChooser({ highlight, onSelect }: Props) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-md flex items-center justify-center p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-chooser-title"
    >
      <div className="w-full max-w-sm bg-white border border-black px-6 py-8 text-center">
        <img src={withBase('/design/spoon-title.webp')} alt="" width={1150} height={250} className="mx-auto w-40 h-auto mb-5" />
        <h2 id="language-chooser-title" className="text-lg font-semibold leading-snug">使用する言語を選んでください</h2>
        <span className="block font-century font-bold text-base mt-1 mb-6 tracking-normal">Please choose your language</span>
        <div className="grid gap-3">
          {CHOICES.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => onSelect(c.value)}
              className={`w-full px-4 py-3.5 border border-black hover:bg-black hover:text-white transition-colors ${highlight === c.value ? 'bg-[#f2f2f2]' : 'bg-white'}`}
            >
              <span className="text-lg font-semibold">{c.label}</span>
              <span className="ml-3 text-xs">{c.sub}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#666666] mt-5 leading-relaxed">
          あとから右上の「JP | EN」で変更できます。<br />
          You can change it later with “JP | EN” at the top right.
        </p>
      </div>
    </div>
  );
}
