import { useEffect, useState, type ReactNode } from 'react';
import { Trophy, Heart, Star, MapPin, FileText, User, TrendingUp, Repeat } from 'lucide-react';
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

const MEDAL = ['🥇', '🥈', '🥉'];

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
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 bg-[#f5ede0] rounded-xl flex items-center justify-center">
          <Trophy size={20} className="text-[#c17f3a]" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#3d1f00]">
            {t(language, 'ranking')}
          </h2>
          <p className="text-xs text-[#a07850]">
            {t(language, 'rankingSubtitle')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      {/* スマホでも何のランキングか分かるよう、文字も出す（スマホは3列） */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 mb-5 bg-[#f5ede0] rounded-xl p-1">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-[#7c4a1e] text-white shadow'
                : 'text-[#7c4a1e] hover:bg-[#ede4d3]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-[#a07850]">
          <Trophy size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{t(language, 'loading')}</p>
        </div>
      ) : (
        <>
          {/* 投稿数の多い調味料ランキング */}
          {activeTab === 'condiment_posts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#a07850]">
                  {language === 'ja' ? 'たくさん投稿されている調味料ほど上に表示します' : 'Condiments with the most posts come first'}
                </p>
                <div className="flex flex-shrink-0 rounded-lg border border-[#e2d5c0] overflow-hidden text-xs">
                  {(['30d', 'all'] as Period[]).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`px-2.5 py-1.5 font-medium ${period === p ? 'bg-[#7c4a1e] text-white' : 'bg-white text-[#7c4a1e] hover:bg-[#fdf5ea]'}`}
                    >
                      {p === '30d' ? (language === 'ja' ? '直近30日' : 'Last 30 days') : (language === 'ja' ? '全期間' : 'All time')}
                    </button>
                  ))}
                </div>
              </div>
              {condimentByPosts.length === 0 ? (
                <p className="text-center text-sm text-[#a07850] py-12">{t(language, 'noData')}</p>
              ) : condimentByPosts.map(({ agg, count }, i) => (
                <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#7c4a1e]">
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
              <p className="text-xs text-[#a07850]">
                {language === 'ja'
                  ? '投稿時の「リピート度（もう一度買いたいか）」の平均が高い順です。同じ平均なら投稿の多い調味料を上にしています'
                  : 'Sorted by the average "would buy again" rating. Ties are broken by the number of posts'}
              </p>
              {condimentByRepeat.length === 0 ? (
                <p className="text-center text-sm text-[#a07850] py-12">{t(language, 'noData')}</p>
              ) : condimentByRepeat.map((agg, i) => (
                <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#7c4a1e]">
                    <Repeat size={16} className="text-[#c17f3a]" />
                    <span className="text-xs font-bold">{agg.averageRepeatRating.toFixed(1)}</span>
                    <span className="text-[10px] text-[#a07850] whitespace-nowrap">{agg.postCount}{language === 'ja' ? '件' : ' posts'}</span>
                  </div>
                </CondimentRow>
              ))}
            </div>
          )}

          {/* 調味料いいねランキング */}
          {activeTab === 'condiment' && (
            <div className="space-y-3">
              {condimentRanked.length === 0 ? (
                <p className="text-center text-sm text-[#a07850] py-12">{t(language, 'noData')}</p>
              ) : condimentRanked.map(({ agg, totalLikes }, i) => {
                const isLiked = likedCondiments.includes(agg.posts[0].id);
                return (
                  <CondimentRow key={agg.name} agg={agg} rank={i} language={language} onClick={() => onViewReviews(agg)}>
                    <div className={`flex-shrink-0 flex flex-col items-center gap-0.5 ${isLiked ? 'text-red-500' : 'text-[#a07850]'}`}>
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
                <p className="text-center text-sm text-[#a07850] py-12">{t(language, 'noData')}</p>
              ) : userByPosts.map((u, i) => (
                <div
                  key={u.uid}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    i < 3 ? 'border-[#e2d5c0] bg-white' : 'border-[#eee8e0] bg-white/60'
                  }`}
                >
                  <div className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-lg font-bold text-lg ${
                    i === 0 ? 'bg-amber-50 text-amber-500' :
                    i === 1 ? 'bg-gray-50 text-gray-400' :
                    i === 2 ? 'bg-orange-50 text-orange-400' :
                    'bg-[#f5ede0] text-[#a07850] text-sm'
                  }`}>
                    {i < 3 ? MEDAL[i] : `${i + 1}`}
                  </div>
                  <div className="w-10 h-10 flex-shrink-0 rounded-full bg-[#f5ede0] flex items-center justify-center">
                    <User size={18} className="text-[#7c4a1e]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#2c1a06] truncate">{u.nickname}</p>
                    <p className="text-xs text-[#a07850]">{t(language, 'postsCountText', { count: u.postCount })}</p>
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 text-[#7c4a1e]">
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
                <p className="text-center text-sm text-[#a07850] py-12">{t(language, 'noData')}</p>
              ) : userByLikes.map((u, i) => (
                <div
                  key={u.uid}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    i < 3 ? 'border-[#e2d5c0] bg-white' : 'border-[#eee8e0] bg-white/60'
                  }`}
                >
                  <div className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-lg font-bold text-lg ${
                    i === 0 ? 'bg-amber-50 text-amber-500' :
                    i === 1 ? 'bg-gray-50 text-gray-400' :
                    i === 2 ? 'bg-orange-50 text-orange-400' :
                    'bg-[#f5ede0] text-[#a07850] text-sm'
                  }`}>
                    {i < 3 ? MEDAL[i] : `${i + 1}`}
                  </div>
                  <div className="w-10 h-10 flex-shrink-0 rounded-full bg-[#f5ede0] flex items-center justify-center">
                    <User size={18} className="text-[#7c4a1e]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#2c1a06] truncate">{u.nickname}</p>
                    <p className="text-xs text-[#a07850]">{t(language, 'postsLikesText', { count: u.postCount, likes: u.totalLikes })}</p>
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
      className={`w-full text-left flex items-center gap-3 p-3 rounded-xl border transition-all hover:border-[#c17f3a] hover:bg-[#fdf5ea] ${
        isTop3 ? 'border-[#e2d5c0] bg-white' : 'border-[#eee8e0] bg-white/60'
      }`}
    >
      <div className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-lg font-bold text-lg ${
        rank === 0 ? 'bg-amber-50 text-amber-500' :
        rank === 1 ? 'bg-gray-50 text-gray-400' :
        rank === 2 ? 'bg-orange-50 text-orange-400' :
        'bg-[#f5ede0] text-[#a07850] text-sm'
      }`}>
        {rank < 3 ? MEDAL[rank] : `${rank + 1}`}
      </div>
      <div className="w-14 h-14 flex-shrink-0 rounded-lg overflow-hidden bg-white border border-[#e2d5c0] p-1">
        {agg.representativeImage ? (
          <img src={agg.representativeImage} alt={agg.name} className="w-full h-full object-contain" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">🧂</div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="font-bold text-sm text-[#2c1a06] truncate">{agg.name}</span>
          <span className="px-1.5 py-0.5 border border-[#c17f3a] text-[#7c4a1e] text-[10px] rounded flex-shrink-0">
            {t(language, CATEGORY_KEYS[agg.category])}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#a07850]">
          {agg.origin && <span className="flex items-center gap-1"><MapPin size={11} className="text-[#c17f3a]" />{agg.origin}</span>}
          <span className="flex items-center gap-1"><Star size={11} className="text-[#c17f3a] fill-[#c17f3a]" />{agg.averageRepeatRating.toFixed(1)}</span>
        </div>
      </div>
      {children}
    </button>
  );
}
