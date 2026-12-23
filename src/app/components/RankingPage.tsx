import { useEffect, useState, type ReactNode } from 'react';
import { Trophy, Heart, MapPin, FileText, User, TrendingUp, Repeat } from 'lucide-react';
import { Asterisk as Star } from './Asterisk';
import { SectionTitle } from './SectionTitle';
import { CategorySpoon } from './CategorySpoon';
import { fetchAllLikeCounts } from '../../lib/database';
import { AggregatedCondiment, Condiment } from '../types';
import { Language, t, CATEGORY_KEYS } from '../i18n/translations';

interface Props {
  aggregatedCondiments: AggregatedCondiment[];
  condiments: Condiment[];
  language: Language;
  onViewReviews: (agg: AggregatedCondiment) => void;
  likedCondiments: string[];
}

type Tab = 'condiment_posts' | 'condiment_repeat' | 'condiment' | 'user_posts' | 'user_likes';
type Period = 'all' | '30d';
const DAY = 24 * 60 * 60 * 1000;

export function RankingPage({ aggregatedCondiments, condiments, language, onViewReviews, likedCondiments }: Props) {
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  // 流行が分かるよう、投稿数の多い調味料ランキングを最初に出す
  const [activeTab, setActiveTab] = useState<Tab>('condiment_posts');
  const [period, setPeriod] = useState<Period>('30d');

  useEffect(() => {
    fetchAllLikeCounts()
      .then(setLikeCounts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // 調味料ランキング（いいね数）
  const condimentRanked = [...aggregatedCondiments]
    .map(agg => ({
      agg,
      totalLikes: agg.posts.reduce((sum, p) => sum + (likeCounts[p.id] ?? 0), 0),
    }))
    .sort((a, b) => b.totalLikes - a.totalLikes);

  // 調味料ランキング（投稿数）：選んだ期間の投稿数が多い順。同じ数なら新しく投稿された方を上に
  const since = period === '30d' ? Date.now() - 30 * DAY : 0;
  const condimentByPosts = aggregatedCondiments
    .map(agg => ({ agg, count: agg.posts.filter(p => new Date(p.createdAt).getTime() >= since).length }))
    .filter(x => x.count > 0)
    .sort((a, b) => b.count - a.count
      || new Date(b.agg.posts[0]?.createdAt || 0).getTime() - new Date(a.agg.posts[0]?.createdAt || 0).getTime());

  // 調味料ランキング（リピートしたいか）：リピート度の平均が高い順。
  // 同じ平均なら投稿の多い方を上にする（1件だけの 5.0 ばかりが上に並ばないように）
  const condimentByRepeat = [...aggregatedCondiments]
    .sort((a, b) => b.averageRepeatRating - a.averageRepeatRating || b.postCount - a.postCount
      || new Date(b.posts[0]?.createdAt || 0).getTime() - new Date(a.posts[0]?.createdAt || 0).getTime());

  // ユーザー集計
  const userStats = condiments.reduce<Record<string, { nickname: string; postCount: number; totalLikes: number }>>((acc, c) => {
    const uid = c.postedBy.userId;
    if (!acc[uid]) acc[uid] = { nickname: c.postedBy.nickname, postCount: 0, totalLikes: 0 };
    acc[uid].postCount += 1;
    acc[uid].totalLikes += likeCounts[c.id] ?? 0;
    return acc;
  }, {});

  const userList = Object.entries(userStats).map(([uid, s]) => ({ uid, ...s }));
  const userByPosts = [...userList].sort((a, b) => b.postCount - a.postCount);
  const userByLikes = [...userList].sort((a, b) => b.totalLikes - a.totalLikes);

  const tabs: { key: Tab; label: string; icon: JSX.Element }[] = [
    { key: 'condiment_posts', label: language === 'ja' ? '投稿の多い調味料' : 'Most posted', icon: <TrendingUp size={14} /> },
    { key: 'condiment_repeat', label: language === 'ja' ? 'リピートしたい' : 'Would buy again', icon: <Repeat size={14} /> },
    { key: 'condiment', label: t(language, 'rankCondimentLikes'), icon: <Heart size={14} /> },
    { key: 'user_posts', label: t(language, 'postCountLabel'), icon: <FileText size={14} /> },
    { key: 'user_likes', label: t(language, 'likesEarned'), icon: <Star size={14} /> },
  ];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <SectionTitle>{t(language, 'ranking')}</SectionTitle>
      <p className="mt-2 mb-6 text-xs sm:text-sm text-[#666666]">{t(language, 'rankingSubtitle')}</p>

      {/* Tabs */}
      {/* スマホでも何のランキングか分かるよう、文字も出す（スマホは3列） */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 mb-5 bg-[#f2f2f2] rounded-xl p-1">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-[#1a1a1a] text-white shadow'
                : 'text-[#1a1a1a] hover:bg-[#eeeeee]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-[#666666]">
          <Trophy size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{t(language, 'loading')}</p>
        </div>
      ) : (
        <>
          {/* 投稿数の多い調味料ランキング */}
          {activeTab === 'condiment_posts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#666666]">
                  {language === 'ja' ? 'たくさん投稿されている調味料ほど上に表示します' : 'Condiments with the most posts come first'}
                </p>
                <div className="flex flex-shrink-0 rounded-lg border border-[#cccccc] overflow-hidden text-xs">
                  {(['30d', 'all'] as Period[]).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`px-2.5 py-1.5 font-medium ${period === p ? 'bg-[#1a1a1a] text-white' : 'bg-white text-[#1a1a1a] hover:bg-[#f7f7f7]'}`}
                    >
                      {p === '30d' ? (language === 'ja' ? '直近30日' : 'Last 30 days') : (language === 'ja' ? '全期間' : 'All time')}
                    </button>
                  ))}
                </div>
              </div>
              {condimentByPosts.length === 0 ? (
                <p className="text-center text-sm text-[#666666] py-12">{t(language, 'noData')}</p>
              ) : condimentByPosts.map(({ agg, count }, i) => (
                <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#1a1a1a]">
                    <FileText size={16} />
                    <span className="text-xs font-bold whitespace-nowrap">{count}{language === 'ja' ? '件' : ''}</span>
                  </div>
                </CondimentRow>
              ))}
            </div>
          )}

          {/* リピートしたい調味料ランキング */}
          {activeTab === 'condiment_repeat' && (
            <div className="space-y-3">
              <p className="text-xs text-[#666666]">
                {language === 'ja'
                  ? '投稿時の「リピート度（もう一度買いたいか）」の平均が高い順です。同じ平均なら投稿の多い調味料を上にしています'
                  : 'Sorted by the average "would buy again" rating. Ties are broken by the number of posts'}
              </p>
              {condimentByRepeat.length === 0 ? (
                <p className="text-center text-sm text-[#666666] py-12">{t(language, 'noData')}</p>
              ) : condimentByRepeat.map((agg, i) => (
                <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#1a1a1a]">
                    <Repeat size={16} className="text-[#000000]" />
                    <span className="text-xs font-bold">{agg.averageRepeatRating.toFixed(1)}</span>
                    <span className="text-[10px] text-[#666666] whitespace-nowrap">{agg.postCount}{language === 'ja' ? '件' : ' posts'}</span>
                  </div>
                </CondimentRow>
              ))}
            </div>
          )}

          {/* 調味料いいねランキング */}
          {activeTab === 'condiment' && (
            <div className="space-y-3">
              {condimentRanked.length === 0 ? (
                <p className="text-center text-sm text-[#666666] py-12">{t(language, 'noData')}</p>
              ) : condimentRanked.map(({ agg, totalLikes }, i) => {
                const isLiked = likedCondiments.includes(agg.posts[0].id);
                return (
                  <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                    <div className={`flex-shrink-0 flex flex-col items-center gap-0.5 ${isLiked ? 'text-red-500' : 'text-[#666666]'}`}>
                      <Heart size={16} className={isLiked ? 'fill-red-500' : ''} />
                      <span className="text-xs font-bold">{totalLikes}</span>
                    </div>
                  </CondimentRow>
                );
              })}
            </div>
          )}

          {/* 投稿数ランキング */}
          {activeTab === 'user_posts' && (
            <div className="space-y-3">
              {userByPosts.length === 0 ? (
                <p className="text-center text-sm text-[#666666] py-12">{t(language, 'noData')}</p>
              ) : userByPosts.map((u, i) => (
                <div
                  key={u.uid}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    i < 3 ? 'border-[#cccccc] bg-white' : 'border-[#e5e5e5] bg-white/60'
                  }`}
                >
                  <div className={`w-10 flex-shrink-0 text-center font-century font-bold leading-none tracking-normal ${i < 3 ? 'text-4xl' : 'text-xl'}`}>
                    {i + 1}
                  </div>
                  <div className="w-10 h-10 flex-shrink-0 rounded-full bg-[#f2f2f2] flex items-center justify-center">
                    <User size={18} className="text-[#1a1a1a]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#000000] truncate">{u.nickname}</p>
                    <p className="text-xs text-[#666666]">{t(language, 'postsCountText', { count: u.postCount })}</p>
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#1a1a1a]">
                    <FileText size={16} />
                    <span className="text-xs font-bold">{u.postCount}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* いいね獲得数ランキング */}
          {activeTab === 'user_likes' && (
            <div className="space-y-3">
              {userByLikes.length === 0 ? (
                <p className="text-center text-sm text-[#666666] py-12">{t(language, 'noData')}</p>
              ) : userByLikes.map((u, i) => (
                <div
                  key={u.uid}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    i < 3 ? 'border-[#cccccc] bg-white' : 'border-[#e5e5e5] bg-white/60'
                  }`}
                >
                  <div className={`w-10 flex-shrink-0 text-center font-century font-bold leading-none tracking-normal ${i < 3 ? 'text-4xl' : 'text-xl'}`}>
                    {i + 1}
                  </div>
                  <div className="w-10 h-10 flex-shrink-0 rounded-full bg-[#f2f2f2] flex items-center justify-center">
                    <User size={18} className="text-[#1a1a1a]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#000000] truncate">{u.nickname}</p>
                    <p className="text-xs text-[#666666]">{t(language, 'postsLikesText', { count: u.postCount, likes: u.totalLikes })}</p>
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-red-400">
                    <Heart size={16} />
                    <span className="text-xs font-bold">{u.totalLikes}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// 調味料ランキングの1行（順位・写真・名前・カテゴリ・産地・評価と、右側に数字）
function CondimentRow({ agg, rank, language, onClick, children }: {
  agg: AggregatedCondiment;
  rank: number;
  language: Language;
  onClick: () => void;
  children: ReactNode;
}) {
  const isTop3 = rank < 3;
  return (
    <button
      onClick={onClick}
      className={`w-full text-left flex items-center gap-3 p-3 rounded-xl border transition-all hover:border-[#000000] hover:bg-[#f7f7f7] ${
        isTop3 ? 'border-[#cccccc] bg-white' : 'border-[#e5e5e5] bg-white/60'
      }`}
    >
      <div className={`w-10 flex-shrink-0 text-center font-century font-bold leading-none tracking-normal ${rank < 3 ? 'text-4xl' : 'text-xl'}`}>
        {rank + 1}
      </div>
      <div className="w-14 h-14 flex-shrink-0 rounded-lg overflow-hidden bg-white border border-[#cccccc] p-1">
        {agg.representativeImage ? (
          <img src={agg.representativeImage} alt={agg.name} className="w-full h-full object-contain" />
        ) : (
          <CategorySpoon category={agg.category} variant="bowl" className="h-full w-auto mx-auto" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="font-bold text-sm text-[#000000] truncate">{agg.name}</span>
          <span className="px-1.5 py-0.5 border border-[#000000] text-[#1a1a1a] text-[10px] rounded-none flex-shrink-0">
            {t(language, CATEGORY_KEYS[agg.category])}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#666666]">
          {agg.origin && <span className="flex items-center gap-1"><MapPin size={11} className="text-[#000000]" />{agg.origin}</span>}
          <span className="flex items-center gap-1"><Star size={11} className="text-[#000000] fill-[#000000]" />{agg.averageRepeatRating.toFixed(1)}</span>
        </div>
      </div>
      {children}
    </button>
  );
}
