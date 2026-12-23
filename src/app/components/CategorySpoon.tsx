import { withBase } from '../assetPath';

// カテゴリを「調味料をのせたさじ」で表す（画像は public/design/）
const SPOONS: Record<string, string> = {
  '醤油': 'shoyu', '味噌': 'miso', '塩': 'shio', '酢': 'su', '油': 'abura', 'スパイス': 'spice', 'ソース': 'sauce',
  '砂糖': 'sato', 'ドレッシング': 'dressing', 'タレ': 'tare', 'だし': 'dashi', '辛味': 'karami', 'ハーブ': 'herb', '柑橘': 'kankitsu',
};

/** variant="full" はさじ全体、"bowl" はさじの先（調味料の部分）だけ */
export function CategorySpoon({ category, variant = 'full', className = '' }: {
  category: string;
  variant?: 'full' | 'bowl';
  className?: string;
}) {
  const id = SPOONS[category];
  if (!id) {
    // 「すべて」「その他」など写真が無いものは、同じ形の線画にする
    return (
      <svg viewBox={variant === 'full' ? '0 0 250 1150' : '0 680 250 470'} className={className} aria-hidden="true"
        fill="none" stroke="#000" strokeWidth="5">
        <path d="M125 32c22 0 36 16 36 44 0 220-20 420-20 560 0 70 20 90 50 130 26 34 44 80 44 136 0 116-50 208-110 208S15 1018 15 902c0-56 18-102 44-136 30-40 50-60 50-130C109 496 89 296 89 76c0-28 14-44 36-44Z" />
      </svg>
    );
  }
  const bowl = variant === 'bowl';
  return (
    <img
      src={withBase(`/design/spoon-${id}.webp`)}
      alt=""
      width={250}
      height={bowl ? 470 : 1150}
      style={{ aspectRatio: bowl ? '250 / 470' : '250 / 1150' }}
      className={`${bowl ? 'object-cover object-bottom' : 'object-contain'} mix-blend-multiply ${className}`}
    />
  );
}
