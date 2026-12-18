import { Condiment, AggregatedCondiment, TasteProfile } from '../types';
import { TASTE_KEYS, normalizeTaste } from './taste';

export function aggregateCondiments(condiments: Condiment[]): AggregatedCondiment[] {
  const grouped = new Map<string, Condiment[]>();

  condiments.forEach(condiment => {
    // 全角・半角や空白の違い（「Doro sauce」と「Doro sauce 」など）は同じ調味料として扱う
    const key = condiment.name.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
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

    aggregated.push({
      name: posts[0].name.trim(),
      category: posts[0].category,
      origin: posts[0].origin,
      averageRepeatRating,
      postCount: posts.length,
      posts: sortedPosts,
      averageTasteProfile: avgTaste,
      representativeImage: sortedPosts.find(p => p.imageUrl)?.imageUrl || ''
    });
  });

  return aggregated.sort((a, b) => b.averageRepeatRating - a.averageRepeatRating);
}
