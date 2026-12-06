// ユーザーが書いた文章（調味料データ・コメントなど）をその場で翻訳するための共通処理。
// Google 翻訳の非公式エンドポイントを使う。
//
// - 訳した結果は Supabase の translations テーブルで全員と共有する。
//   ほかの人がすでに訳した文は Google に頼まず、そこから読む
//   （大人数が同じ回線から一斉に開いても Google に断られないように）。
//   テーブルが無い・読めないときは、従来どおり各自で Google に頼む。
// - Google は短時間に続けて頼むとすぐ断ってくる。断られたらしばらく Google を休み、
//   その間は Gemini（AIチャットと同じ鍵）でまとめて訳す。
// - 同じ文を何度も投げないよう、ページを開いている間はモジュール内にキャッシュする。
// - 一度に大量のリクエストを投げると Google 側に断られる（429）ため、同時実行数を絞る。
// - 失敗した結果はキャッシュしない（次回また翻訳を試みられるように）。

import { supabase } from '../lib/supabase';
import { geminiTranslate } from '../lib/geminiTranslate';

const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

// 同時に投げるリクエストの上限（多いと Google に断られやすい）
const MAX_CONCURRENT = 2;

// Google に断られたら、この時刻まで Google には頼まず Gemini に回す
let googleCooldownUntil = 0;
const GOOGLE_COOLDOWN_MS = 2 * 60 * 1000;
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

// ===== 全員で共有する翻訳キャッシュ（Supabase の translations テーブル） =====

// テーブルが無い・権限が無いなどで使えないと分かったら、以後は問い合わせない
let sharedDisabled = false;

function disableSharedIfMissing(error: { code?: string; message?: string } | null) {
  if (!error) return;
  // 42P01: テーブルが無い / PGRST205: スキーマに無い / 42501: 権限が無い
  if (['42P01', 'PGRST205', '42501'].includes(error.code ?? '') || /does not exist|schema cache/i.test(error.message ?? '')) {
    sharedDisabled = true;
  }
}

async function sha256Hex(text: string): Promise<string | null> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null; // crypto.subtle が使えない環境（http など）では共有しない
  }
}

// 同じ瞬間に頼まれた分をまとめて 1 回の問い合わせにする（投稿 1 件で十数語、一覧で数百語になるため）
const LOOKUP_CHUNK = 50;
let lookupQueue: { id: string; resolve: (v: string | null) => void }[] = [];
let lookupTimer: ReturnType<typeof setTimeout> | null = null;

async function flushLookups() {
  lookupTimer = null;
  const batch = lookupQueue;
  lookupQueue = [];
  for (let i = 0; i < batch.length; i += LOOKUP_CHUNK) {
    const chunk = batch.slice(i, i + LOOKUP_CHUNK);
    const ids = [...new Set(chunk.map(x => x.id))];
    let found = new Map<string, string>();
    if (!sharedDisabled) {
      try {
        const { data, error } = await supabase.from('translations').select('id, translated_text').in('id', ids);
        disableSharedIfMissing(error);
        if (!error && data) found = new Map(data.map(r => [r.id, r.translated_text]));
      } catch {
        // 通信エラーなどは「共有キャッシュに無かった」扱いにして Google に頼む
      }
    }
    chunk.forEach(x => x.resolve(found.get(x.id) ?? null));
  }
}

function lookupShared(id: string): Promise<string | null> {
  if (sharedDisabled) return Promise.resolve(null);
  return new Promise(resolve => {
    lookupQueue.push({ id, resolve });
    if (!lookupTimer) lookupTimer = setTimeout(flushLookups, 30);
  });
}

function saveShared(id: string, sourceLang: string, targetLang: string, sourceText: string, translated: string) {
  if (sharedDisabled || !translated.trim()) return;
  supabase
    .from('translations')
    // 先に誰かが保存していたら何もしない（訳は書き換えない）
    .upsert(
      { id, source_lang: sourceLang, target_lang: targetLang, source_text: sourceText, translated_text: translated },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .then(({ error }) => disableSharedIfMissing(error), () => {});
}

/** 共有キャッシュ → Google の順に訳を探す */
async function translateShared(text: string, targetLang: string, sourceLang: string): Promise<string | null> {
  const id = await sha256Hex(`${sourceLang}>${targetLang}:${text}`);
  if (id) {
    const shared = await lookupShared(id);
    if (shared !== null) return shared;
  }
  let result: string | null = null;
  if (Date.now() >= googleCooldownUntil) {
    result = await withLimit(() =>
      Date.now() >= googleCooldownUntil ? fetchTranslation(text, targetLang, sourceLang) : Promise.resolve(null)
    );
    if (result === null) googleCooldownUntil = Date.now() + GOOGLE_COOLDOWN_MS;
  }
  // Google に断られた・休み中なら Gemini で訳す（鍵が無ければ null のまま）
  if (result === null) result = await geminiTranslate(text, targetLang);
  if (result !== null && id) saveShared(id, sourceLang, targetLang, text, result);
  return result;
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

  const p = translateShared(trimmed, targetLang, sourceLang).then(result => {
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
