// おすすめ料理の入力を、カンマで1品ずつに分ける。
// 日本語入力では「、」で書く人が多いので、「,」「，」「､」「、」と改行のどれでも区切る。
// 「そば・うどん」のような1つの書き方もあるため「・」と空白では区切らない。
export function splitDishes(input: string | string[]): string[] {
  const parts = (Array.isArray(input) ? input : [input]).flatMap(s => (s ?? '').split(/[,，､、\n]/));
  return [...new Set(parts.map(s => s.trim()).filter(Boolean))];
}
