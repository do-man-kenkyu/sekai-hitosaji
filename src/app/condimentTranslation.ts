// 調味料データ（名前・説明・産地・味バッジ・おすすめ料理）の翻訳と、そのキャッシュ。
//
// category と purchaseLocation は翻訳しない。CATEGORY_KEYS / PURCHASE_LOCATION_KEYS の
// 「キー」として使われており、日本語のままでないと絞り込みが 0 件になるため。
// ニックネームも翻訳しない（人名・ハンドル名が別の言葉に化けるため）。

import { Condiment } from './types';
import { tryTranslate, needsTranslation } from './translate';

export type TranslatedFields = Pick<Condiment, 'name' | 'description' | 'origin' | 'recommendedDishes' | 'purchaseRegion'> & {
  postedBy: Condiment['postedBy'];
};

// v4: 元の言語を自動判定するようにしたため作り直す
// （v2 には翻訳失敗の結果が混ざっている、v3 は「元は日本語」前提だった）
const CACHE_KEY = 'condimentsTranslationCache_v4';

// 内容が変わったら（編集されたら）別のキーになるようにする
function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function translationKey(c: Condiment, lang: string): string {
  // 購入した地域は後から追加した項目。空のときは含めない（以前の投稿の翻訳キャッシュをそのまま使えるように）
  const content = [c.name, c.description, c.origin, ...c.postedBy.tasteBadges, ...c.recommendedDishes,
    ...(c.purchaseRegion?.trim() ? [c.purchaseRegion] : [])].join('\u0001');
  return `${lang}:${c.id}:${hash(content)}`;
}

function condimentTexts(c: Condiment): string[] {
  // 空欄（null）の項目があっても落ちないよう、文字列にそろえる
  return [c.name, c.description, c.origin, ...c.postedBy.tasteBadges, ...c.recommendedDishes,
    ...(c.purchaseRegion?.trim() ? [c.purchaseRegion] : [])].map(x => x ?? '');
}

/** この投稿に、lang で表示するために訳す必要のある項目があるか */
export function condimentNeedsTranslation(c: Condiment, lang: string): boolean {
  return condimentTexts(c).some(text => needsTranslation(text, lang));
}

/**
 * 訳せた項目だけ訳文にし、訳せなかった項目は原文のままにした結果を返す。
 * complete が true のときだけ全項目が訳せている（端末に保存するのはこのときだけ）。
 */
export async function translateCondiment(c: Condiment, lang: string): Promise<{ fields: TranslatedFields; complete: boolean }> {
  const texts = condimentTexts(c);
  const results = await Promise.all(texts.map(text => tryTranslate(text, lang)));
  const complete = results.every(r => r !== null);
  const r = results.map((x, i) => x ?? texts[i]);
  const nBadges = c.postedBy.tasteBadges.length;
  return {
    complete,
    fields: {
      name: r[0],
      description: r[1],
      origin: r[2],
      recommendedDishes: r.slice(3 + nBadges, 3 + nBadges + c.recommendedDishes.length),
      purchaseRegion: c.purchaseRegion?.trim() ? r[3 + nBadges + c.recommendedDishes.length] : c.purchaseRegion,
      postedBy: {
        ...c.postedBy,
        tasteBadges: r.slice(3, 3 + nBadges) as Condiment['postedBy']['tasteBadges'],
      },
    },
  };
}

export function loadTranslationCache(): Record<string, TranslatedFields> {
  try {
    // 古い形式のキャッシュは消しておく
    localStorage.removeItem('condimentsTranslationCache_v2');
    localStorage.removeItem('condimentsTranslationCache_v3');
    localStorage.removeItem('originalCondimentsJa');
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveTranslationCache(cache: Record<string, TranslatedFields>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // 容量オーバーなどは無視（キャッシュが無くても動く）
  }
}
