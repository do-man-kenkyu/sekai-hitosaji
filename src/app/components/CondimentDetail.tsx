import { useState } from 'react';
import { X, MapPin, Globe, Heart, Bookmark, ChevronRight, ShoppingBag, User, Sparkles } from 'lucide-react';
import { CategorySpoon } from './CategorySpoon';
import { Rating } from './Asterisk';
import { Condiment, User as UserType } from '../types';
import { TasteRadarChart } from './TasteRadarChart';
import { TranslateModal } from './TranslateModal';
import { Comments } from './Comments';
import { Language, t, CATEGORY_KEYS, PURCHASE_LOCATION_KEYS } from '../i18n/translations';

interface CondimentDetailProps {
  condiment: Condiment;
  onClose: () => void;
  language: Language;
  onToggleLike: (condimentId: string) => void;
  onToggleBookmark: (condimentId: string) => void;
  isLiked: boolean;
  isBookmarked: boolean;
  currentUser?: UserType | null;
  // 産地・購入場所を押したとき、同じ条件の調味料一覧へ移動する
  onFilterByOrigin?: (origin: string) => void;
  onFilterByPurchase?: (purchaseLocation: string) => void;
  onFilterByDish?: (dish: string) => void;
}

export function CondimentDetail({ condiment, onClose, language, onToggleLike, onToggleBookmark, isLiked, isBookmarked, currentUser, onFilterByOrigin, onFilterByPurchase, onFilterByDish }: CondimentDetailProps) {
  const [showTranslate, setShowTranslate] = useState(false);
  const [translateContent, setTranslateContent] = useState({ title: '', text: '' });
  const [selectedImage, setSelectedImage] = useState(condiment.imageUrl);
  const locale = language === 'ja' ? 'ja-JP' : 'en-US';

  const tasteLabels: Record<string, string> = {
    sweetness: t(language, 'sweetness'),
    sourness: t(language, 'sourness'),
    bitterness: t(language, 'bitterness'),
    umami: t(language, 'umami'),
    saltiness: t(language, 'saltiness'),
    spiciness: t(language, 'spiciness'),
    richness: t(language, 'richness'),
    aroma: t(language, 'aroma'),
  };

  const topTastes = Object.entries(condiment.tasteProfile)
    .filter(([, v]) => v > 1)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);

  return (
    <div
      className="fixed inset-0 bg-white/50 backdrop-blur-md z-[60] flex justify-center"
      onClick={onClose}
    >
    <div
      className="relative bg-white w-full max-w-[640px] flex flex-col"
      role="dialog" aria-modal="true" aria-label={condiment.name}
      onClick={(e) => e.stopPropagation()}
    >
      <button onClick={onClose} aria-label={t(language, 'close')} className="absolute top-3 right-3 sm:top-5 sm:right-5 z-10 p-1 bg-white">
        <X size={40} strokeWidth={0.9} />
      </button>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-5 sm:px-14 pt-10 pb-8 space-y-6">
          {selectedImage ? (
            <img src={selectedImage} alt={condiment.name} className="mx-auto h-72 sm:h-[420px] max-w-full object-contain" />
          ) : (
            <CategorySpoon category={condiment.category} variant="bowl" className="mx-auto h-72 w-auto" />
          )}
          {/* 調味料の写真と料理の写真の切り替え */}
          {condiment.dishImageUrl && (
            <div className="flex justify-center gap-2">
              {[condiment.imageUrl, condiment.dishImageUrl].filter(Boolean).map((url, i) => (
                <button key={i} onClick={() => setSelectedImage(url!)} className={`w-14 h-14 border ${selectedImage === url ? 'border-black' : 'border-[#cccccc]'}`}>
                  <img src={url!} alt="" className="w-full h-full object-contain bg-white p-0.5" />
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-2xl sm:text-[34px] font-semibold leading-snug tracking-[0.04em]">{condiment.name}</h2>
              <span className="font-gothic text-sm sm:text-xl whitespace-nowrap">{t(language, CATEGORY_KEYS[condiment.category])}</span>
            </div>
            <div className="mt-2 flex items-center gap-4">
              <Rating value={condiment.repeatRating} size={26} />
              <span className="text-xl sm:text-[30px] font-semibold tracking-normal">{condiment.repeatRating.toFixed(1)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between min-h-10">
              <span className="text-base sm:text-xl font-semibold">{condiment.origin}</span>
              <div className="flex items-center gap-1 -mr-2">
                <button onClick={() => onToggleLike(condiment.id)} aria-label={t(language, 'like')} aria-pressed={isLiked} className="p-2">
                  <Heart size={22} strokeWidth={1.5} className={isLiked ? 'fill-black' : ''} />
                </button>
                <button onClick={() => onToggleBookmark(condiment.id)} aria-label={t(language, 'bookmark')} aria-pressed={isBookmarked} className="p-2">
                  <Bookmark size={22} strokeWidth={1.5} className={isBookmarked ? 'fill-black' : ''} />
                </button>
                <button
                  onClick={() => {
                    setTranslateContent({ title: condiment.name, text: condiment.description });
                    setShowTranslate(true);
                  }}
                  aria-label={t(language, 'translate')}
                  className="p-2"
                >
                  <Globe size={22} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {/* Description */}
          {condiment.description && (
            <p className="border-t border-black pt-4 text-[15px] leading-relaxed">{condiment.description}</p>
          )}

          {/* Recommended dishes — prominent */}
          {condiment.recommendedDishes.length > 0 && (
            <div className="border-t border-black pt-4">
              <h3 className="text-base sm:text-xl font-semibold tracking-[0.06em]">{t(language, 'bestWith')}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {condiment.recommendedDishes.map((dish, i) => (
                  // 押すとその料理に合う調味料の一覧へ移動する
                  <button
                    key={i}
                    type="button"
                    onClick={() => onFilterByDish?.(dish.trim())}
                    className="flex items-center gap-1 px-3 py-1.5 bg-white border border-black text-sm hover:bg-black hover:text-white transition-colors"
                  >
                    {dish}
                    <ChevronRight size={13} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pairing condiments */}
          {condiment.pairingCondiments && condiment.pairingCondiments.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">
              <div className="px-4 py-2 border-b border-[#cccccc] bg-[#ffffff] flex items-center gap-2">
                <Sparkles size={13} className="text-[#000000]" />
                <span className="text-[10px] font-bold text-[#1a1a1a] tracking-widest uppercase">
                  {t(language, 'pairsWellWith')}
                </span>
              </div>
              <div className="px-4 py-3 flex flex-wrap gap-2">
                {condiment.pairingCondiments.map((name, i) => (
                  <span key={i} className="px-3 py-1.5 bg-[#f7f7f7] border border-[#dddddd] rounded-lg text-sm text-[#1a1a1a] font-medium">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Taste highlights + radar */}
          <div className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">
            <div className="px-4 py-2 border-b border-[#cccccc] bg-[#ffffff] flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#1a1a1a] tracking-widest uppercase">{t(language, 'tasteProfile')}</span>
            </div>
            <div className="px-4 pt-3 pb-1 flex flex-wrap gap-1.5">
              {topTastes.map(([key, val]) => (
                <span key={key} className="flex items-center gap-1 px-2.5 py-1 bg-[#f7f7f7] border border-[#dddddd] rounded-none text-xs text-[#1a1a1a] font-medium">
                  {tasteLabels[key]}
                  <span className="font-bold text-[#000000]">{val}</span>
                </span>
              ))}
            </div>
            <div className="px-4 pb-3">
              <TasteRadarChart tasteProfile={condiment.tasteProfile} size="medium" language={language} />
            </div>
          </div>

          {/* Details grid
              押すと同じ購入場所・同じ産地の調味料一覧に移動する。
              押せることが分かるよう、矢印と枠線の反応を付けている。 */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onFilterByPurchase?.(condiment.purchaseLocation)}
              className="text-left bg-white rounded-xl border border-[#cccccc] p-3 hover:border-[#000000] hover:bg-[#f7f7f7] transition-colors"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <ShoppingBag size={12} className="text-[#000000]" />
                <span className="text-[10px] font-bold text-[#1a1a1a] uppercase tracking-wide">{t(language, 'purchaseLocation')}</span>
              </div>
              <p className="text-sm font-medium text-[#000000] flex items-center justify-between gap-1">
                {t(language, PURCHASE_LOCATION_KEYS[condiment.purchaseLocation])}
                <ChevronRight size={14} className="text-[#000000] flex-shrink-0" />
              </p>
            </button>
            {condiment.origin && (
              <button
                type="button"
                onClick={() => onFilterByOrigin?.(condiment.origin)}
                className="text-left bg-white rounded-xl border border-[#cccccc] p-3 hover:border-[#000000] hover:bg-[#f7f7f7] transition-colors"
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <MapPin size={12} className="text-[#000000]" />
                  <span className="text-[10px] font-bold text-[#1a1a1a] uppercase tracking-wide">{t(language, 'origin')}</span>
                </div>
                <p className="text-sm font-medium text-[#000000] flex items-center justify-between gap-1">
                  {condiment.origin}
                  <ChevronRight size={14} className="text-[#000000] flex-shrink-0" />
                </p>
              </button>
            )}
            {/* 購入した地域（投稿した人が入力したときだけ） */}
            {condiment.purchaseRegion && (
              <div className="bg-white rounded-xl border border-[#cccccc] p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Globe size={12} className="text-[#000000]" />
                  <span className="text-[10px] font-bold text-[#1a1a1a] uppercase tracking-wide">{language === 'ja' ? '購入した地域' : 'Bought in'}</span>
                </div>
                <p className="text-sm font-medium text-[#000000]">{condiment.purchaseRegion}</p>
              </div>
            )}
          </div>

          {/* Dish photo */}
          {condiment.dishImageUrl && (
            <div className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">
              <div className="px-4 py-2 border-b border-[#cccccc] bg-[#ffffff]">
                <span className="text-[10px] font-bold text-[#1a1a1a] tracking-widest uppercase">{t(language, 'dishPhoto')}</span>
              </div>
              <div className="aspect-video">
                <img src={condiment.dishImageUrl} alt="dish" className="w-full h-full object-cover" />
              </div>
            </div>
          )}

          {/* Posted by */}
          <div className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">
            <div className="px-4 py-2 border-b border-[#cccccc] bg-[#ffffff] flex items-center gap-2">
              <User size={12} className="text-[#000000]" />
              <span className="text-[10px] font-bold text-[#1a1a1a] tracking-widest uppercase">{t(language, 'postedBy')}</span>
            </div>
            <div className="px-4 py-3">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 bg-[#f2f2f2] rounded-full flex items-center justify-center text-[#1a1a1a] font-bold text-sm">
                  {condiment.postedBy.nickname[0]}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#000000]">{condiment.postedBy.nickname}</p>
                  <p className="text-[10px] text-[#666666]">{new Date(condiment.createdAt).toLocaleDateString(locale)}</p>
                </div>
              </div>
              {condiment.postedBy.tasteBadges.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {condiment.postedBy.tasteBadges.map((badge, i) => (
                    <span key={i} className="px-2 py-0.5 bg-[#f2f2f2] text-[#1a1a1a] text-[10px] rounded-none border border-[#cccccc]">
                      {badge}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Comments */}
          <div className="bg-white rounded-2xl border border-[#cccccc] overflow-hidden">
            <Comments condimentId={condiment.id} currentUser={currentUser ?? null} language={language} />
          </div>

          <div className="h-4" />
        </div>
      </div>

      {showTranslate && (
        <TranslateModal
          title={translateContent.title}
          text={translateContent.text}
          onClose={() => setShowTranslate(false)}
          currentLanguage={language}
        />
      )}
    </div>
    </div>
  );
}
