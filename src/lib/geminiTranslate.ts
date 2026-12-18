// Google 翻訳に断られたときの予備として、Gemini でまとめて翻訳する。
// AIチャットと同じ VITE_GEMINI_API_KEY を使う。鍵が無いときは何もしない（null を返す）。
//
// 1 回の依頼で最大 MAX_BATCH 件をまとめて訳すので、投稿が 100 件あっても依頼は数十回で済む。
// 訳した結果は translate.ts 側で全員共有の translations テーブルに保存されるため、
// 同じ文を Gemini に頼むのも全体で 1 回だけになる。

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
const GEMINI_BASE = 'https://generativelanguage.googleapis.com';

// 翻訳は軽いモデルで十分。無料枠が残りやすい順に試す
const MODEL_PREFERENCE = [
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-1.5-flash',
];

const MAX_BATCH = 40;

const LANGUAGE_NAMES: Record<string, string> = {
  ja: 'Japanese', en: 'English', zh: 'Simplified Chinese', ko: 'Korean', fr: 'French', es: 'Spanish', vi: 'Vietnamese',
};

export const geminiAvailable = () => !!GEMINI_API_KEY && GEMINI_API_KEY.length >= 10;

let modelUrls: string[] | null = null;

// 使えるモデルの一覧は毎回取りに行くと 1 往復ぶん遅くなるので、端末に 1 日覚えておく
const MODEL_CACHE_KEY = 'geminiModels_v1';
const MODEL_CACHE_MS = 24 * 60 * 60 * 1000;

/** 時間切れつきの fetch（ms を過ぎたら中断して例外にする） */
async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getModelNames(): Promise<string[]> {
  try {
    const cached = JSON.parse(localStorage.getItem(MODEL_CACHE_KEY) ?? 'null');
    if (cached && Date.now() - cached.at < MODEL_CACHE_MS && Array.isArray(cached.models) && cached.models.length) {
      return cached.models;
    }
  } catch {
    // 読めなければ取り直す
  }
  const res = await fetchWithTimeout(`${GEMINI_BASE}/v1beta/models?key=${GEMINI_API_KEY}`, {}, 5000);
  if (!res.ok) throw new Error(`models HTTP ${res.status}`);
  const data = await res.json();
  const available: string[] = (data.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent') ?? true)
    .map((m: { name: string }) => m.name.replace('models/', ''))
    .filter((n: string) => n.includes('gemini') && !/vision|embedding|tts|image|audio|live/i.test(n));
  const ordered = [
    ...MODEL_PREFERENCE.filter(m => available.includes(m)),
    ...available.filter(m => /flash/.test(m) && !MODEL_PREFERENCE.includes(m)),
  ];
  try {
    localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify({ at: Date.now(), models: ordered }));
  } catch {
    // 保存できなくても動く
  }
  return ordered;
}

async function getModelUrls(): Promise<string[]> {
  if (modelUrls) return modelUrls;
  const names = await getModelNames();
  modelUrls = names.map(m => `${GEMINI_BASE}/v1beta/models/${m}:generateContent?key=${GEMINI_API_KEY}`);
  return modelUrls;
}

/**
 * Gemini に依頼して、返ってきた JSON を返す（使えるモデルを順に試す）。失敗したら null。
 * parts には文章（{ text }）や画像（{ inline_data: { mime_type, data } }）を入れる。
 * isValid で中身を確かめ、形がおかしければ次のモデルを試す。
 */
export async function geminiGenerateJSON<T>(
  parts: unknown[],
  isValid: (v: unknown) => v is T,
  // timeoutMs：1 回の依頼の待ち時間の上限。deadlineMs：全体（モデルを順に試す分も含む）の上限
  { timeoutMs = 20000, deadlineMs = 60000 }: { timeoutMs?: number; deadlineMs?: number } = {}
): Promise<T | null> {
  if (!geminiAvailable()) return null;
  const deadline = Date.now() + deadlineMs;
  let urls: string[];
  try {
    urls = await getModelUrls();
  } catch {
    return null;
  }
  for (const url of urls) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null; // 時間切れ：あきらめる
    try {
      const generationConfig: Record<string, unknown> = { temperature: 0, responseMimeType: 'application/json' };
      // 2.5 系は「思考」に出力枠を使って途中で切れることがあるので、思考をオフにする
      if (/2\.5/.test(url)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig }),
      }, Math.min(timeoutMs, remaining));
      if (!res.ok) continue; // 枠切れ（429）などは次のモデルへ
      const data = await res.json();
      const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
      const parsed: unknown = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
      if (isValid(parsed)) {
        // うまくいったモデルを先頭に回す
        modelUrls = [url, ...(modelUrls ?? []).filter(u => u !== url)];
        return parsed;
      }
    } catch {
      // 形式がおかしい・通信エラーなどは次のモデルへ
    }
  }
  return null;
}

/** texts をまとめて targetLang に訳す。件数・順番がそろった配列を返す。失敗したら null */
async function translateBatchOnce(texts: string[], targetLang: string): Promise<string[] | null> {
  const target = LANGUAGE_NAMES[targetLang] ?? targetLang;
  const prompt =
    `Translate each string in the JSON array below into ${target}. ` +
    `They are user posts on a condiment review site (product names, dish names, place names, short descriptions). ` +
    `Keep product and brand names readable (romanize or translate naturally). ` +
    `If a string is already in ${target}, return it unchanged. ` +
    `Return ONLY a JSON array of strings with exactly ${texts.length} items, in the same order.\n\n` +
    JSON.stringify(texts);
  return geminiGenerateJSON([{ text: prompt }], (v): v is string[] =>
    Array.isArray(v) && v.length === texts.length && v.every(x => typeof x === 'string' && x.trim() !== '')
  );
}

// 同じ瞬間に頼まれた分を言語ごとにまとめて送る
type Pending = { text: string; resolve: (v: string | null) => void };
const queues = new Map<string, Pending[]>();
let timer: ReturnType<typeof setTimeout> | null = null;
let chain: Promise<void> = Promise.resolve(); // Gemini への依頼は 1 本ずつ順番に送る

function flush() {
  timer = null;
  const all = [...queues.entries()];
  queues.clear();
  for (const [lang, items] of all) {
    for (let i = 0; i < items.length; i += MAX_BATCH) {
      const batch = items.slice(i, i + MAX_BATCH);
      chain = chain.then(async () => {
        const uniq = [...new Set(batch.map(b => b.text))];
        let result: string[] | null = null;
        try {
          result = await translateBatchOnce(uniq, lang);
        } catch {
          result = null;
        }
        const map = new Map(result ? uniq.map((t, k) => [t, result![k]]) : []);
        batch.forEach(b => b.resolve(map.get(b.text) ?? null));
      });
    }
  }
}

/** Gemini で 1 文を訳す（実際には近い時間の依頼とまとめて送る）。失敗・鍵なしは null */
export function geminiTranslate(text: string, targetLang: string): Promise<string | null> {
  if (!geminiAvailable()) return Promise.resolve(null);
  return new Promise(resolve => {
    const q = queues.get(targetLang) ?? [];
    q.push({ text, resolve });
    queues.set(targetLang, q);
    if (!timer) timer = setTimeout(flush, 300);
  });
}
