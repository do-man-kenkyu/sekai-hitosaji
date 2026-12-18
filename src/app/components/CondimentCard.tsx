import { Eye, Star, Heart, Bookmark, MapPin } from 'lucide-react';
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
    <div className="bg-white rounded-xl border border-[#e2d5c0] overflow-hidden hover:border-[#c17f3a] hover:shadow-md transition-all cursor-pointer group">
      {/* Accent bar */}
      <div className="h-1 bg-[#7c4a1e]" />

      {/* Image */}
      <div className="h-36 sm:h-44 bg-white flex items-center justify-center overflow-hidden p-2">
        {aggregated.representativeImage ? (
          <img
            src={aggregated.representativeImage}
            alt={aggregated.name}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="text-5xl opacity-40">🧂</div>
        )}
      </div>

      <div className="p-3">
        {/* Name + category */}
        <div className="flex items-start justify-between gap-1 mb-1.5">
          <h3 className="font-bold text-[#2c1a06] text-sm leading-tight">{aggregated.name}</h3>
          <span className="px-1.5 py-0.5 border border-[#c17f3a] text-[#7c4a1e] text-[10px] rounded whitespace-nowrap flex-shrink-0">
            {t(language, CATEGORY_KEYS[aggregated.category])}
          </span>
        </div>

        {/* Rating */}
        <div className="flex items-center gap-1 mb-1.5">
          <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={11}
                className={i < Math.round(aggregated.averageRepeatRating) ? 'text-[#c17f3a] fill-[#c17f3a]' : 'text-[#e2d5c0]'}
              />
            ))}
          </div>
          <span className="text-xs text-[#7c4a1e] font-medium">{aggregated.averageRepeatRating.toFixed(1)}</span>
          <span className="text-[10px] text-[#a07850]">({aggregated.postCount}{t(language, 'countUnit')})</span>
        </div>

        {/* 同じ調味料の投稿が複数あるカードだと分かるように。
            評価・味覚グラフ・おすすめ料理は、同じ調味料のすべての投稿から出している
            （同じ人が複数回投稿した分も含むので「◯人」ではなく「◯件」と書く） */}
        {aggregated.postCount > 1 && (
          <p className="inline-block mb-1.5 px-1.5 py-0.5 rounded bg-[#7c4a1e] text-white text-[10px] font-bold">
            {language === 'ja'
              ? `この調味料の全${aggregated.postCount}件の投稿の平均`
              : `Average of all ${aggregated.postCount} posts`}
          </p>
        )}

        {/* Description */}
        {description && <p className="text-[#5c3d11] text-xs mb-1.5 line-clamp-2 leading-relaxed">{description}</p>}

        {/* Origin
            押すと同じ産地の調味料一覧へ。カード自体もクリックできるので、
            そちらが同時に反応しないよう stopPropagation している。 */}
        {aggregated.origin && (
          <div className="flex items-center gap-1 mb-2">
            <MapPin size={11} className="text-[#c17f3a] flex-shrink-0" />
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onFilterByOrigin?.(aggregated.origin); }}
              className="text-[10px] text-[#a07850] underline decoration-dotted underline-offset-2 hover:text-[#7c4a1e]"
            >
              {aggregated.origin}
            </button>
          </div>
        )}

        {/* Dishes
            押すとその料理に合う調味料の一覧へ。カード本体のクリックと重ならないよう stopPropagation する。 */}
        {dishes.length > 0 && (
          <div className="mb-2 p-2 bg-[#fdf5ea] rounded-lg border border-[#e8d5b0]">
            <p className="text-xs font-bold text-[#c17f3a] uppercase tracking-wide mb-1">{t(language, 'bestWith')}</p>
            <div className="flex flex-wrap gap-1">
              {dishes.slice(0, 3).map((dish, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onFilterByDish?.(dish); }}
                  className="px-2 py-0.5 bg-white border border-[#e2d5c0] text-[#5c3311] text-xs rounded font-medium hover:border-[#c17f3a] hover:bg-[#fdf5ea] transition-colors"
                >
                  {dish}
                </button>
              ))}
              {dishes.length > 3 && (
                <span className="px-1.5 py-0.5 text-[#a07850] text-[10px]">+{dishes.length - 3}</span>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={(e) => { e.stopPropagation(); onToggleLike(latestPost.id); }}
            className={`p-1.5 rounded-lg transition-colors ${
              isLiked ? 'bg-red-50 text-red-500' : 'bg-[#f5ede0] text-[#a07850] hover:bg-red-50 hover:text-red-400'
            }`}
            title={t(language, 'like')}
          >
            <Heart size={14} className={isLiked ? 'fill-red-500' : ''} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onToggleBookmark(latestPost.id); }}
            className={`p-1.5 rounded-lg transition-colors ${
              isBookmarked ? 'bg-amber-50 text-amber-600' : 'bg-[#f5ede0] text-[#a07850] hover:bg-amber-50 hover:text-amber-500'
            }`}
            title={t(language, 'bookmark')}
          >
            <Bookmark size={14} className={isBookmarked ? 'fill-amber-600' : ''} />
          </button>
          <button
            onClick={() => onViewReviews(aggregated)}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#3d1f00] text-[#e8d5b0] text-xs rounded-lg hover:bg-[#2a1200] transition-colors"
          >
            <Eye size={13} />
            {t(language, 'viewDetails')}
          </button>
        </div>
      </div>
    </div>
  );
}
