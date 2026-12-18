// 同じ調味料なのに、投稿した人によって名前が違うものの対応表。
// 左の「別名」で投稿されたものは、表示するときだけ右の「代表の名前」の調味料としてまとめる
// （投稿そのものの名前は書き換えない。編集画面では投稿した人が書いた名前のまま）。
//
// 追加するとき：投稿写真を見比べて同じ商品だと確かめてから、1行足す。
// 空白・全角半角・大文字小文字の違いは自動で無視されるので、書き分けは不要。
//
// 2026年12月：本番の投稿80件の写真を見比べて作成
export const CONDIMENT_ALIASES: Record<string, string> = {
  'どろ': 'どろソース',
  'Doro sauce': 'どろソース',
  'Ougon no aji': '黄金の味',
  'Sukiyaki': 'かけるすき焼き',
  'Truffle dressing': 'トリュフドレッシング',
  'かにみそ': 'かにみそディップ',
  'チキンとスパイスのバターカレー': 'チキンとスパイスバターカレー',
  'ホタテバター': 'ほたてとバター明太子',
  'ほたてみそ': '落部海族のほたてみそ',
  'ゆずみそ': '柚子味噌',
  'Mentaiko': '明太子なめ茸',
};

/** 名前の比べ方（カードのまとめ方と同じ）：全角半角・空白・大文字小文字の違いを無視する */
export const nameKey = (name: string) => name.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

const ALIAS_BY_KEY = new Map(Object.entries(CONDIMENT_ALIASES).map(([alias, canonical]) => [nameKey(alias), canonical]));

/** 別名なら代表の名前を、そうでなければ元の名前（前後の空白を除いたもの）を返す */
export function canonicalName(name: string): string {
  return ALIAS_BY_KEY.get(nameKey(name)) ?? name.trim();
}
