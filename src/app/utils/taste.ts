// 味覚グラフの項目と、値をそろえるための処理。
// - 各項目は 1〜5 の 5 段階。0 だとグラフが中心につぶれて見えるので、最小は 1 にする。
// - 「辛み」は後から追加した項目なので、以前の投稿には値が無い。その場合も 1 として扱う。
import type { TasteProfile } from '../types';

export const TASTE_KEYS = [
  'sweetness', 'sourness', 'bitterness', 'umami', 'saltiness', 'spiciness', 'richness', 'aroma',
] as const;
export type TasteKey = typeof TASTE_KEYS[number];

export const TASTE_MIN = 1;
export const TASTE_MAX = 5;

const clamp = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return TASTE_MIN;
  return Math.min(TASTE_MAX, Math.max(TASTE_MIN, n));
};

/** 欠けている項目や 0 を 1 に直し、1〜5 の範囲にそろえた味覚データを返す */
export function normalizeTaste(tp: Partial<Record<TasteKey, unknown>> | null | undefined): TasteProfile {
  const src = tp ?? {};
  return Object.fromEntries(TASTE_KEYS.map(k => [k, clamp(src[k])])) as unknown as TasteProfile;
}

/** 新しく投稿するときの初期値（すべて 1） */
export const defaultTaste = (): TasteProfile => normalizeTaste({});
