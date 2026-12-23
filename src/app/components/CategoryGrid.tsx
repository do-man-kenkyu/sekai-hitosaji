import { Language, t, CATEGORY_KEYS } from '../i18n/translations';
import { CategorySpoon } from './CategorySpoon';
import { SectionTitle } from './SectionTitle';

interface CategoryGridProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  language: Language;
}

const categories = [
  '醤油', '味噌', '塩', '砂糖', '酢', '油',
  'スパイス', 'ソース', 'ドレッシング', 'タレ',
  'だし', '辛味', 'ハーブ', '柑橘', 'その他',
];

export function CategoryGrid({ selectedCategory, onSelectCategory, language }: CategoryGridProps) {
  return (
    <div className="mb-12 sm:mb-16">
      <SectionTitle>{t(language, 'browseByCategory')}</SectionTitle>
      <div className="mt-6 sm:mt-10 grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-x-2 gap-y-6 sm:gap-y-10">
        {['すべて', ...categories].map(category => (
          <button key={category} onClick={() => onSelectCategory(category)} aria-pressed={selectedCategory === category} className="group flex flex-col items-center gap-2">
            <CategorySpoon category={category} variant="bowl" className="h-24 sm:h-36 w-auto transition-transform duration-300 group-hover:-translate-y-1" />
            <span className={`text-[13px] sm:text-lg font-semibold text-center leading-tight ${selectedCategory === category ? 'underline underline-offset-8 decoration-2' : ''}`}>
              {category === 'すべて' ? t(language, 'all') : CATEGORY_KEYS[category] ? t(language, CATEGORY_KEYS[category]) : category}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
