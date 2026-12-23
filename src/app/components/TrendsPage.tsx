import { useEffect, useMemo, useState } from 'react';
import { TrendingUp, MapPin, Flame, Crown, Utensils, BarChart2, Search, Newspaper, ExternalLink } from 'lucide-react';
import { Asterisk as Star } from './Asterisk';
import { Condiment } from '../types';
import { Language, t } from '../i18n/translations';
import { withBase } from '../assetPath';
import { fetchTrendArticles, TrendArticle } from '../../lib/trendArticles';
import { PdfInline } from './PdfInline';

interface TrendsPageProps {
  condiments: Condiment[];
  likedCondiments: string[];
  bookmarkedCondiments: string[];
  language: Language;
  onViewCondiment: (c: Condiment) => void;
}

interface TrendCard {
  id: string;
  title: string;
  icon: React.ReactNode;
  bgColor: string;
  iconBg: string;
  count?: number;
}

function InfoCard({ card, onClick }: { card: TrendCard; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`${card.bgColor} rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 h-40`}
    >
      <div className={`${card.iconBg} w-16 h-16 rounded-full flex items-center justify-center`}>
        {card.icon}
      </div>
      <p className="font-bold text-gray-800">{card.title}</p>
      {card.count !== undefined && (
        <p className="text-xs text-gray-500">{card.count}件</p>
      )}
    </button>
  );
}

export function TrendsPage({ condiments, likedCondiments, bookmarkedCondiments, language, onViewCondiment }: TrendsPageProps) {
  const isJa = language === 'ja';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedView, setSelectedView] = useState<'cards' | 'latest'>('cards');

  // 運営からのお知らせ記事。テーブル未作成なら空配列が返るので、その場合は何も表示しない。
  const [articles, setArticles] = useState<TrendArticle[]>([]);

  useEffect(() => {
    fetchTrendArticles()
      .then(list => setArticles(list.filter(a => a.published)))
      .catch(err => console.error('お知らせの取得に失敗:', err));
  }, []);

  // Top rated condiments (by repeatRating)
  const topRated = useMemo(() =>
    [...condiments].sort((a, b) => b.repeatRating - a.repeatRating).slice(0, 3),
    [condiments]
  );

  // Newest condiments
  const latestCondiments = useMemo(() =>
    [...condiments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6),
    [condiments]
  );

  // Category counts
  const categoryStats = useMemo(() => {
    const counts: Record<string, number> = {};
    condiments.forEach(c => {
      counts[c.category] = (counts[c.category] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [condiments]);

  // Most liked count
  const likedCount = likedCondiments.length;

  // Bookmarked count
  const bookmarkedCount = bookmarkedCondiments.length;

  // Recommended dishes count
  const dishesCount = useMemo(() => {
    const allDishes = new Set<string>();
    condiments.forEach(c => {
      c.recommendedDishes.forEach(d => allDishes.add(d));
    });
    return allDishes.size;
  }, [condiments]);

  const trendCards: TrendCard[] = [
    {
      id: 'top-rated',
      title: isJa ? '高評価ランキング' : 'Top Rated',
      icon: <Crown size={28} className="text-neutral-700" />,
      bgColor: 'bg-white',
      iconBg: 'bg-neutral-100',
      count: topRated.length,
    },
    {
      id: 'categories',
      title: isJa ? 'カテゴリ分析' : 'Categories',
      icon: <BarChart2 size={28} className="text-neutral-700" />,
      bgColor: 'bg-white',
      iconBg: 'bg-neutral-100',
      count: categoryStats.length,
    },
    {
      id: 'popular-dishes',
      title: isJa ? '人気の料理' : 'Popular Dishes',
      icon: <Utensils size={28} className="text-neutral-700" />,
      bgColor: 'bg-white',
      iconBg: 'bg-neutral-100',
      count: dishesCount,
    },
    {
      id: 'hot-trends',
      title: isJa ? '急上昇トレンド' : 'Hot Trends',
      icon: <Flame size={28} className="text-neutral-700" />,
      bgColor: 'bg-white',
      iconBg: 'bg-neutral-100',
    },
  ];

  const handleCardClick = (cardId: string) => {
    if (cardId === 'top-rated') {
      setSelectedView('latest');
    }
  };

  const filteredCondiments = useMemo(() => {
    if (!searchQuery.trim()) return latestCondiments;
    const q = searchQuery.toLowerCase();
    return condiments.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [searchQuery, condiments, latestCondiments]);

  if (condiments.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <TrendingUp size={48} className="mx-auto mb-4 opacity-40" />
        <p>{isJa ? '投稿がまだありません' : 'No posts yet'}</p>
      </div>
    );
  }

  return (
    <div className="pb-6">
      {/* Search bar + Home/List buttons */}
      {/* スマホ幅でははみ出さないよう、入力欄を縮められるようにして余白も詰める。
          min-w-0 が無いと input の既定幅が下限になり、横スクロールが発生する。 */}
      <div className="flex items-center gap-2 mb-6">
        <div className="relative flex-1 min-w-0">
          <Search size={18} className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder={isJa ? '検索' : 'Search'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 sm:pl-12 pr-3 py-2.5 sm:py-3 text-sm border-2 border-gray-900 rounded-lg focus:outline-none focus:border-neutral-900"
          />
        </div>
        <button
          onClick={() => setSelectedView('cards')}
          className={`px-3 sm:px-4 py-2.5 sm:py-3 text-sm rounded-lg font-semibold whitespace-nowrap flex-shrink-0 transition-colors ${
            selectedView === 'cards'
              ? 'bg-[#1a1a1a] text-white'
              : 'bg-white text-gray-700 border border-black'
          }`}
        >
          {isJa ? 'ホーム' : 'Home'}
        </button>
        <button
          onClick={() => setSelectedView('latest')}
          className={`px-3 sm:px-4 py-2.5 sm:py-3 text-sm rounded-lg font-semibold whitespace-nowrap flex-shrink-0 transition-colors ${
            selectedView === 'latest'
              ? 'bg-[#1a1a1a] text-white'
              : 'bg-white text-gray-700 border border-black'
          }`}
        >
          {isJa ? '一覧' : 'List'}
        </button>
      </div>

      {/* 運営からのお知らせ */}
      {articles.length > 0 && (
        <div className="mb-6">
          <h3 className="font-bold text-[#000000] text-lg mb-3 flex items-center gap-2">
            <Newspaper size={22} className="text-[#000000]" />
            {t(language, 'trendArticles')}
          </h3>
          <div className="space-y-3">
            {articles.map(article => {
              return (
                <div key={article.id} className="bg-white rounded-2xl border border-[#cccccc] shadow-sm overflow-hidden">
                  {article.imageUrl && (
                    <img
                      src={withBase(article.imageUrl)}
                      alt={article.title}
                      className="w-full h-40 object-cover"
                    />
                  )}
                  <div className="p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <h4 className="font-bold text-[#000000] text-xl flex-1">{article.title}</h4>
                      <span className="text-xs text-[#666666] flex-shrink-0">
                        {new Date(article.createdAt).toLocaleDateString(isJa ? 'ja-JP' : 'en-US', {
                          year: 'numeric', month: 'short', day: 'numeric',
                        })}
                      </span>
                    </div>
                    {/* 本文は任意。タイトルとPDFだけの記事もある。
                        「詳しく見る」で畳まず、最初から全文を出す。 */}
                    {article.body && (
                      <p className="text-base text-[#333333] whitespace-pre-wrap leading-relaxed">
                        {article.body}
                      </p>
                    )}
                    {/* PDFは開かなくても読めるよう、中身をその場に描画する */}
                    {article.pdfUrl && <PdfInline url={article.pdfUrl} language={language} />}
                    {/* リンクは説明文（あれば）とURLの両方を見せる */}
                    {article.linkUrl && (
                      <a
                        href={article.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 flex items-start gap-1.5 text-[#000000] hover:text-[#1a1a1a] hover:underline"
                      >
                        <ExternalLink size={20} className="mt-1 flex-shrink-0" />
                        <span className="min-w-0">
                          {article.linkLabel && (
                            <span className="block text-lg font-semibold">{article.linkLabel}</span>
                          )}
                          <span className="block text-lg break-all">{article.linkUrl}</span>
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Trend card as single box (same size as other cards) */}
      {selectedView === 'cards' && (
        <div className="mb-6">
          <button
            onClick={() => setSelectedView('latest')}
            className="w-full bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 h-40"
          >
            <div className="bg-neutral-100 w-16 h-16 rounded-full flex items-center justify-center">
              <TrendingUp size={28} className="text-neutral-700" />
            </div>
            <p className="font-bold text-gray-800">{isJa ? 'トレンド' : 'Trends'}</p>
            <p className="text-xs text-gray-500">{condiments.length}{isJa ? '件' : ' posts'}</p>
          </button>
        </div>
      )}

      {/* Latest condiments section */}
      {selectedView === 'latest' && (
        <div>
          <h3 className="font-bold text-gray-800 mb-4">
            {isJa ? '最新の調味料' : 'Latest Condiments'}
          </h3>
          <div className="space-y-4">
            {filteredCondiments.map(c => (
              <div
                key={c.id}
                onClick={() => onViewCondiment(c)}
                className="bg-white rounded-2xl shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
              >
                <img
                  src={c.imageUrl}
                  alt={c.name}
                  className="w-full h-72 object-contain"
                />
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-bold text-gray-900 flex-1">{c.name}</h4>
                    <span className="bg-neutral-100 text-neutral-900 text-xs px-2 py-1 rounded-none shrink-0">
                      {c.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-600 mb-2">
                    <span className="flex items-center gap-1">
                      <Star size={14} className="text-neutral-900" />
                      {c.repeatRating.toFixed(1)}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin size={14} />
                      {c.origin.length > 15 ? c.origin.slice(0, 15) + '...' : c.origin}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {c.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
