// ユーザーが書いた文章（調味料データ・コメントなど）をその場で翻訳するための共通処理。
// Google 翻訳の非公式エンドポイントを使う。
//
// - 同じ文を何度も投げないよう、ページを開いている間はモジュール内にキャッシュする。
// - 一度に大量のリクエストを投げると Google 側に断られる（429）ため、同時実行数を絞る。
// - 失敗した結果はキャッシュしない（次回また翻訳を試みられるように）。

const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

// 同時に投げるリクエストの上限
const MAX_CONCURRENT = 4;
let running = 0;
const queue: (() => void)[] = [];

async function withLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_CONCURRENT) {
    await new Promise<void>(resolve => queue.push(resolve));
  }
  running++;
  try {
    return await fn();
  } finally {
    running--;
    queue.shift()?.();
  }
}

async function fetchTranslation(text: string, targetLang: string, sourceLang: string): Promise<string | null> {
  // 一時的なエラー（429 など）は少し待って 1 回だけやり直す
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const url =
        `https://translate.googleapis.com/translate_a/single?client=gtx` +
        `&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data?.[0]?.[0]?.[0]) {
        return (data[0] as [string][]).map(item => item[0]).join('');
      }
      return null;
    } catch (e) {
      if (attempt === 0) {
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }
      console.error('翻訳に失敗しました', text, e);
    }
  }
  return null;
}

// 投稿は日本語とは限らない（留学生は英語などで書く）ので、元の言語は Google に自動判定させる。
// ただし、明らかに訳す必要のない文までリクエストを投げると、
// 日本語表示の人（大多数）まで大量に通信してしまうので、先に文字の種類で振り分ける。
const JAPANESE_CHARS = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f]/;
const NON_LATIN = /[^\u0000-\u024f\u2000-\u206f\u20a0-\u20cf\u2100-\u214f\u00a0-\u00ff\s]/;

/** この文を targetLang で表示するために翻訳が必要か */
export function needsTranslation(text: string, targetLang: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (targetLang === 'ja') {
    // かな・漢字を含む文は日本語とみなしてそのまま（「冷奴」「東京都」など漢字だけの語も含む）
    return !JAPANESE_CHARS.test(trimmed);
  }
  if (targetLang === 'en') {
    // ラテン文字だけの文は英語（またはそれに近い言語）とみなしてそのまま
    return NON_LATIN.test(trimmed) || JAPANESE_CHARS.test(trimmed);
  }
  return true;
}

/** 翻訳できたら訳文、失敗したら null を返す */
export async function tryTranslate(
  text: string,
  targetLang: string,
  sourceLang = 'auto'
): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed || targetLang === sourceLang) return text;
  if (sourceLang === 'auto' && !needsTranslation(trimmed, targetLang)) return text;

  const cacheKey = `${sourceLang}>${targetLang}:${trimmed}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  // 同じ文を同時に頼まれたら 1 回のリクエストにまとめる（「冷奴」などは何件も出てくる）
  const pending = inflight.get(cacheKey);
  if (pending) return pending;

  const p = withLimit(() => fetchTranslation(trimmed, targetLang, sourceLang)).then(result => {
    inflight.delete(cacheKey);
    if (result !== null) cache.set(cacheKey, result);
    return result;
  });
  inflight.set(cacheKey, p);
  return p;
}

/** 失敗したら原文をそのまま返す版（画面が空になるより良い） */
export async function translateText(
  text: string,
  targetLang: string,
  sourceLang = 'auto'
): Promise<string> {
  return (await tryTranslate(text, targetLang, sourceLang)) ?? text;
}
