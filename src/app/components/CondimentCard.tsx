import { Heart, Bookmark } from 'lucide-react';
import { Rating } from './Asterisk';
import { CategorySpoon } from './CategorySpoon';
import { AggregatedCondiment } from '../types';
import { Language, t, CATEGORY_KEYS } from '../i18n/translations';

interface CondimentCardProps {
  aggregated: AggregatedCondiment;
  onViewReviews: (aggregated: AggregatedCondiment) => void;
  language: Language;
  onToggleLike: (condimentId: string) => void;
  onToggleBookmark: (condimentId: string) => void;
  likedCondiments: string[];
  bookmarkedCondiments: string[];
  // 産地を押したとき、同じ産地の調味料一覧へ移動する
  onFilterByOrigin?: (origin: string) => void;
  onFilterByDish?: (dish: string) => void;
}

export function CondimentCard({ aggregated, onViewReviews, language, onToggleLike, onToggleBookmark, likedCondiments, bookmarkedCondiments, onFilterByOrigin, onFilterByDish }: CondimentCardProps) {
  const latestPost = aggregated.posts[0];
  // 同じ調味料の投稿が複数あるときは、全員のおすすめ料理を多い順に並べる（最新の投稿だけにしない）
  const dishCounts = new Map<string, number>();
  aggregated.posts.forEach(p => p.recommendedDishes.forEach(d => {
    const dish = d.trim();
    if (dish && dish !== '-') dishCounts.set(dish, (dishCounts.get(dish) ?? 0) + 1);
  }));
  const dishes = [...dishCounts.entries()].sort((a, b) => b[1] - a[1]).map(([dish]) => dish);
  // 説明は任意なので、空でない最新の説明を出す
  const description = aggregated.posts.find(p => p.description?.trim())?.description ?? '';
  const isLiked = likedCondiments.includes(latestPost.id);
  const isBookmarked = bookmarkedCondiments.includes(latestPost.id);

  return (
    <article className="flex flex-col min-w-0">
      {/* 写真（枠を付けず、白地にそのまま置く） */}
      <button onClick={() => onViewReviews(aggregated)} className="group block h-44 sm:h-72 lg:h-80" aria-label={aggregated.name}>
        {aggregated.representativeImage ? (
          <img src={aggregated.representativeImage} alt="" loading="lazy" className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <CategorySpoon category={aggregated.category} variant="bowl" className="h-full w-auto mx-auto" />
        )}
      </button>

      {/* 名前とカテゴリ */}
      <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-3 gap-y-1">
        <h3 className="font-semibold text-[15px] sm:text-xl lg:text-[22px] leading-snug tracking-[0.04em] break-words min-w-0">{aggregated.name}</h3>
        <span className="font-gothic text-[11px] sm:text-sm whitespace-nowrap">{t(language, CATEGORY_KEYS[aggregated.category])}</span>
      </div>

      {/* 評価と投稿の件数（評価・味覚グラフ・おすすめ料理は、この件数すべての投稿から出している） */}
      <div className="mt-2 sm:mt-5 flex items-center flex-wrap gap-x-3 gap-y-1">
        <span className="sm:hidden"><Rating value={aggregated.averageRepeatRating} size={14} /></span>
        <span className="hidden sm:inline"><Rating value={aggregated.averageRepeatRating} size={22} /></span>
        <span className="whitespace-nowrap">
          <span className="font-semibold text-sm sm:text-xl tracking-normal">{aggregated.averageRepeatRating.toFixed(1)}</span>
          <span className="font-bold text-xs sm:text-base ml-1">({aggregated.postCount}{t(language, 'countUnit')})</span>
        </span>
      </div>

      {/* 産地。押すと同じ産地の調味料一覧へ */}
      <div className="mt-2 sm:mt-5 min-h-[1.5em] text-xs sm:text-base font-semibold">
        {aggregated.origin && (
          <button type="button" onClick={() => onFilterByOrigin?.(aggregated.origin)} className="text-xs sm:text-base font-semibold hover:underline underline-offset-4">{aggregated.origin}</button>
        )}
      </div>

      <div className="mt-2 sm:mt-3 border-t border-black py-2.5 sm:py-3.5 min-h-[3.5em] text-xs sm:text-[15px]">
        <p className="line-clamp-2 leading-relaxed">{description}</p>
      </div>

      {/* おすすめの料理。押すとその料理に合う調味料の一覧へ */}
      <div className="border-t border-black pt-2.5 sm:pt-4 pb-4 sm:pb-6 flex-1">
        {dishes.length > 0 && (
          <>
            <span className="block text-xs sm:text-base font-semibold tracking-[0.06em]">{t(language, 'bestWith')}</span>
            <div className="mt-1.5 sm:mt-2.5 flex flex-wrap items-center font-gothic text-xs sm:text-[15px] leading-relaxed">
              {dishes.slice(0, 3).map(dish => (
                <button key={dish} type="button" onClick={() => onFilterByDish?.(dish)} className="text-xs sm:text-[15px] text-left font-normal pr-2 mr-2 border-r border-black leading-tight my-0.5 last:border-0 hover:underline underline-offset-4">
                  {dish}
                </button>
              ))}
              {dishes.length > 3 && <span>+{dishes.length - 3}</span>}
            </div>
          </>
        )}
      </div>

      {/* いいね・ブックマーク ｜ 詳細を見る */}
      <div className="border-t border-black pt-2 sm:pt-3 flex items-center">
        <button onClick={() => onToggleLike(latestPost.id)} title={t(language, 'like')} aria-label={t(language, 'like')} aria-pressed={isLiked} className="p-1.5 sm:p-2 -ml-1.5 sm:-ml-2">
          <Heart size={20} strokeWidth={1.5} className={isLiked ? 'fill-black' : ''} />
        </button>
        <button onClick={() => onToggleBookmark(latestPost.id)} title={t(language, 'bookmark')} aria-label={t(language, 'bookmark')} aria-pressed={isBookmarked} className="p-1.5 sm:p-2">
          <Bookmark size={20} strokeWidth={1.5} className={isBookmarked ? 'fill-black' : ''} />
        </button>
        <span className="h-6 w-px bg-black mx-1.5 sm:mx-3 flex-shrink-0" />
        <button onClick={() => onViewReviews(aggregated)} className="flex-1 py-2 text-xs sm:text-base font-semibold tracking-[0.06em] whitespace-nowrap hover:underline underline-offset-4">
          {t(language, 'viewDetails')}
        </button>
      </div>
    </article>
  );
}
