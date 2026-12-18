import { Condiment, AggregatedCondiment, TasteProfile } from '../types';
import { TASTE_KEYS, normalizeTaste } from './taste';
import { nameKey } from '../condimentAliases';

export function aggregateCondiments(condiments: Condiment[]): AggregatedCondiment[] {
  const grouped = new Map<string, Condiment[]>();

  condiments.forEach(condiment => {
    // 全角・半角や空白の違い（「Doro sauce」と「Doro sauce 」など）は同じ調味料として扱う
    const key = nameKey(condiment.name);
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key)!.push(condiment);
  });

  const aggregated: AggregatedCondiment[] = [];

  grouped.forEach((posts, _key) => {
    const totalRepeatRating = posts.reduce((sum, p) => sum + (p.repeatRating || 0), 0);
    const averageRepeatRating = totalRepeatRating / posts.length;

    // 同じ調味料のすべての投稿の平均（各項目 1〜5 にそろえてから平均する）
    const normalized = posts.map(p => normalizeTaste(p.tasteProfile));
    const avgTaste = Object.fromEntries(
      TASTE_KEYS.map(k => [k, normalized.reduce((sum, tp) => sum + tp[k], 0) / posts.length])
    ) as unknown as TasteProfile;

    const sortedPosts = [...posts].sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // 名前はいちばん多い書き方、カテゴリ・産地は代表の名前で投稿された最新の投稿から取る
    // （別名で投稿された投稿は「海外」など違う産地になっていることがあるため）
    const nameCounts = new Map<string, number>();
    sortedPosts.forEach(p => nameCounts.set(p.name.trim(), (nameCounts.get(p.name.trim()) ?? 0) + 1));
    const displayName = [...nameCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    // 産地は任意なので、産地が入っている投稿を優先する
    const representative =
      sortedPosts.find(p => !p.isAlias && p.origin) ?? sortedPosts.find(p => p.origin) ?? sortedPosts.find(p => !p.isAlias) ?? sortedPosts[0];

    aggregated.push({
      name: displayName,
      category: representative.category,
      origin: representative.origin,
      averageRepeatRating,
      postCount: posts.length,
      posts: sortedPosts,
      averageTasteProfile: avgTaste,
      representativeImage: sortedPosts.find(p => p.imageUrl)?.imageUrl || ''
    });
  });

  return aggregated.sort((a, b) => b.averageRepeatRating - a.averageRepeatRating);
}
