import { X, MapPin, Utensils, ShoppingBag, User, BarChart2, Globe } from 'lucide-react';
import { Asterisk as Star, Rating } from './Asterisk';
import { CategorySpoon } from './CategorySpoon';
import { AggregatedCondiment, User as UserType } from '../types';
import { TasteRadarChart } from './TasteRadarChart';
import { Comments } from './Comments';
import { Language, t, PURCHASE_LOCATION_KEYS, CATEGORY_KEYS } from '../i18n/translations';

interface CondimentReviewsProps {
  aggregated: AggregatedCondiment;
  onClose: () => void;
  onViewUser: (userId: string, nickname: string) => void;
  language: Language;
  currentUser: UserType | null;
  // 産地・購入場所を押したとき、同じ条件の調味料一覧へ移動する
  onFilterByOrigin?: (origin: string) => void;
  onFilterByPurchase?: (purchaseLocation: string) => void;
  onFilterByDish?: (dish: string) => void;
}

export function CondimentReviews({ aggregated, onClose, onViewUser, language, currentUser, onFilterByOrigin, onFilterByPurchase, onFilterByDish }: CondimentReviewsProps) {
  const locale = language === 'ja' ? 'ja-JP' : 'en-US';

  return (
    <div className="fixed inset-0 z-50 bg-white/50 backdrop-blur-md flex justify-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="relative w-full max-w-[640px] bg-white flex flex-col" role="dialog" aria-modal="true" aria-label={aggregated.name}>
      <button onClick={onClose} aria-label={t(language, 'close')} className="absolute top-3 right-3 sm:top-5 sm:right-5 z-10 p-1 bg-white">
        <X size={40} strokeWidth={0.9} />
      </button>

      <div className="flex-1 overflow-y-auto">
        <div className="px-5 sm:px-14 pt-10 pb-10">
          {aggregated.representativeImage ? (
            <img src={aggregated.representativeImage} alt={aggregated.name} className="mx-auto h-72 sm:h-[460px] max-w-full object-contain" />
          ) : (
            <CategorySpoon category={aggregated.category} variant="bowl" className="mx-auto h-72 w-auto" />
          )}

          <div className="mt-8 flex items-baseline justify-between gap-4">
            <h2 className="text-2xl sm:text-[34px] font-semibold leading-snug tracking-[0.04em]">{aggregated.name}</h2>
            <span className="font-gothic text-sm sm:text-xl whitespace-nowrap">{t(language, CATEGORY_KEYS[aggregated.category])}</span>
          </div>
          <div className="mt-2 flex items-center gap-4">
            <Rating value={aggregated.averageRepeatRating} size={26} />
            <span className="whitespace-nowrap">
              <span className="text-xl sm:text-[30px] font-semibold tracking-normal">{aggregated.averageRepeatRating.toFixed(1)}</span>
              <span className="ml-1.5 text-base sm:text-xl font-bold">({aggregated.postCount}{t(language, 'countUnit')})</span>
            </span>
          </div>
          {aggregated.origin && (
            <button onClick={() => onFilterByOrigin?.(aggregated.origin)} className="mt-2 text-base sm:text-xl font-semibold hover:underline underline-offset-4">{aggregated.origin}</button>
          )}

          <div className="mt-6 border-t border-black pt-4">
            <h3 className="text-base sm:text-xl font-semibold tracking-[0.06em]">{language === 'ja' ? '味覚グラフ' : 'Taste graph'}</h3>
            <TasteRadarChart tasteProfile={aggregated.averageTasteProfile} size="large" language={language} />
          </div>

          <div className="mt-4 border-t border-black pt-4">
            <h3 className="mb-4 text-base sm:text-xl font-semibold tracking-[0.06em]">{language === 'ja' ? 'レビュー' : 'Reviews'}</h3>

            <div className="space-y-4">
              {aggregated.posts.map((post, index) => (
                <div key={post.id} className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">

                  {/* Post image — prominent at top */}
                  {post.imageUrl && (
                    <div className="relative min-h-32 border-b border-[#cccccc]">
                      <img
                        src={post.imageUrl}
                        alt={post.name}
                        loading="lazy"
                        // 縦長の写真も切れないよう、写真の形のまま全体を見せる
                        className="block mx-auto max-w-full max-h-[420px] sm:max-h-[560px]"
                      />
                      <div className="absolute top-2.5 left-2.5">
                        <span className="bg-[#000000]/70 text-[#dddddd] text-[10px] px-2 py-0.5 rounded-none backdrop-blur-sm">
                          {/* 一覧は新しい順だが、番号は投稿された順（いちばん早い投稿が #1） */}
                          #{aggregated.posts.length - index}
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-black/70 px-2 py-1">
                        <Star size={12} className="text-white" />
                        <span className="text-white text-xs font-bold">{post.repeatRating}/5</span>
                      </div>
                    </div>
                  )}

                  <div className="p-4">
                    {/* Posted by */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-[#f2f2f2] rounded-full flex items-center justify-center text-[#1a1a1a] font-bold text-sm flex-shrink-0">
                          {post.postedBy.nickname[0]}
                        </div>
                        <div>
                          <button
                            onClick={(e) => { e.stopPropagation(); onViewUser(post.postedBy.userId, post.postedBy.nickname); }}
                            className="text-sm font-bold text-[#000000] hover:text-[#1a1a1a] transition-colors"
                          >
                            {post.postedBy.nickname}
                          </button>
                          <p className="text-[10px] text-[#666666]">{new Date(post.createdAt).toLocaleDateString(locale)}</p>
                        </div>
                      </div>
                      {!post.imageUrl && (
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} size={11} className={i < post.repeatRating ? 'text-[#000000] fill-[#000000]' : 'text-[#cccccc]'} />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Taste badges */}
                    {post.postedBy.tasteBadges.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {post.postedBy.tasteBadges.slice(0, 3).map((badge, i) => (
                          <span key={i} className="px-2 py-0.5 bg-[#f2f2f2] text-[#1a1a1a] text-[10px] rounded-none border border-[#cccccc]">
                            {badge}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Description */}
                    <p className="text-sm text-[#000000] leading-relaxed mb-3">{post.description}</p>

                    {/* Recommended dishes */}
                    {post.recommendedDishes.length > 0 && (
                      <div className="mb-3 p-3 bg-[#f7f7f7] rounded-xl border border-[#dddddd]">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Utensils size={11} className="text-[#000000]" />
                          <span className="text-[10px] font-bold text-[#000000] uppercase tracking-wide">
                            {t(language, 'bestWith')}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {post.recommendedDishes.map((dish, i) => (
                            // 押すとその料理に合う調味料の一覧へ移動する
                            <button
                              key={i}
                              type="button"
                              onClick={() => onFilterByDish?.(dish.trim())}
                              className="px-2.5 py-1 bg-white border border-[#cccccc] text-[#333333] text-xs rounded-lg font-medium hover:border-[#000000] hover:bg-[#f7f7f7] transition-colors"
                            >
                              {dish}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Meta tags
                        枠付きで押せそうに見えるため、実際に押せるようにしてある。
                        押すと同じ購入場所・同じ産地の調味料一覧へ移動する。 */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFilterByPurchase?.(post.purchaseLocation)}
                        className="flex items-center gap-1 px-2.5 py-1 bg-[#f2f2f2] text-[#1a1a1a] text-[10px] rounded-lg border border-[#dddddd] hover:bg-[#f7f7f7] hover:border-[#000000] transition-colors"
                      >
                        <ShoppingBag size={10} />
                        {t(language, PURCHASE_LOCATION_KEYS[post.purchaseLocation])}
                      </button>
                      {post.origin && (
                        <button
                          type="button"
                          onClick={() => onFilterByOrigin?.(post.origin)}
                          className="flex items-center gap-1 px-2.5 py-1 bg-[#f2f2f2] text-[#1a1a1a] text-[10px] rounded-lg border border-[#dddddd] hover:bg-[#f7f7f7] hover:border-[#000000] transition-colors"
                        >
                          <MapPin size={10} />
                          {post.origin}
                        </button>
                      )}
                      {/* 購入した地域（投稿した人が入力したときだけ） */}
                      {post.purchaseRegion && (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-white text-[#1a1a1a] text-[10px] rounded-lg border border-[#dddddd]">
                          <Globe size={10} />
                          {language === 'ja' ? `購入: ${post.purchaseRegion}` : `Bought in ${post.purchaseRegion}`}
                        </span>
                      )}
                    </div>

                    {/* Taste radar (collapsible) */}
                    <details className="mt-3">
                      <summary className="text-xs text-[#000000] cursor-pointer hover:text-[#1a1a1a] font-medium flex items-center gap-1 select-none">
                        <BarChart2 size={11} />
                        {t(language, 'tasteProfile')}
                      </summary>
                      <div className="mt-2 bg-[#f7f7f7] rounded-xl p-3 border border-[#dddddd]">
                        <TasteRadarChart tasteProfile={post.tasteProfile} size="small" language={language} />
                      </div>
                    </details>

                    {/* Comments */}
                    <Comments condimentId={post.id} currentUser={currentUser} language={language} />
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
    </div>
  );
}
