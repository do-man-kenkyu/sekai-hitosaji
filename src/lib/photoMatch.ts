// 投稿写真から「すでに投稿されているどの調味料と同じか」を Gemini に判定してもらう。
//
// 同じ商品でも、人によって写真の撮り方は違うので、画像そのものを比べるのではなく、
// ラベルに書かれた商品名を読み取って、投稿済みの調味料名の一覧と照らし合わせてもらう。
// 結果はあくまで提案で、投稿する人が「同じ調味料として投稿する」を押したときだけ名前をそろえる。
// Gemini の鍵が無い・失敗したときは null を返し、何も提案しない。

import { geminiAvailable, geminiGenerateJSON } from './geminiTranslate';
import { PREFECTURES } from '../app/types';

export interface PhotoMatchCandidate {
  name: string;
  category: string;
  origin: string;
}

export interface PhotoMatchResult {
  /** 投稿済みの調味料のうち、同じと判断したもの（無ければ null） */
  match: PhotoMatchCandidate | null;
  /** ラベルから読み取った商品名（読み取れなければ null） */
  detectedName: string | null;
  /** ラベルの製造者の住所などから読み取った産地（PREFECTURES のどれか。分からなければ null） */
  origin: string | null;
}

// 同じと判断する確からしさの下限（これより低い判定は提案しない）
const MIN_CONFIDENCE = 0.6;
// Gemini に送る画像の長辺（ラベルが読める程度に縮めて、通信量と待ち時間を減らす）
const MAX_SIDE = 512;
// これより長くかかるときはあきらめる（投稿する人を待たせないため。入力はその間も続けられる）
const TIMEOUT_MS = 8000;
const DEADLINE_MS = 12000;

async function toSmallJpegBase64(file: Blob): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
    return dataUrl.split(',')[1] ?? null;
  } catch {
    return null;
  }
}

type GeminiAnswer = { match: string | null; confidence: number; detected_name: string | null; origin?: string | null };

const isAnswer = (v: unknown): v is GeminiAnswer => {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (o.match === null || typeof o.match === 'string')
    && typeof o.confidence === 'number'
    && (o.detected_name === null || o.detected_name === undefined || typeof o.detected_name === 'string')
    && (o.origin === null || o.origin === undefined || typeof o.origin === 'string');
};

export const photoMatchAvailable = geminiAvailable;

export async function matchCondimentPhoto(file: Blob, candidates: PhotoMatchCandidate[]): Promise<PhotoMatchResult | null> {
  if (!geminiAvailable()) return null;
  const image = await toSmallJpegBase64(file);
  if (!image) return null;

  const list = candidates.map(c => ({ name: c.name, category: c.category }));
  const prompt =
    'This photo was posted on a condiment review site. Read the product name and brand on the label.\n' +
    'Below is the list of condiments that have already been posted. If the photo shows the same product as one of them ' +
    '(same product, even if the name is written in another language, spelling or abbreviation), set "match" to that item\'s ' +
    '"name" copied exactly from the list. If it is a different product or you are not sure, set "match" to null.\n' +
    'Also find where the product is made, from the manufacturer\'s or seller\'s address printed on the label ' +
    '(製造者・販売者・製造所 etc.). Set "origin" to exactly one of these values: ' + JSON.stringify(PREFECTURES) +
    ' ("海外" means made outside Japan). If you cannot read it, set "origin" to null. Do not guess.\n' +
    'Return ONLY JSON: {"match": string|null, "confidence": number between 0 and 1, ' +
    '"detected_name": the product name read from the label in its original language, or null, "origin": string|null}.\n\n' +
    'Already posted condiments:\n' + JSON.stringify(list);

  const answer = await geminiGenerateJSON(
    [{ inline_data: { mime_type: 'image/jpeg', data: image } }, { text: prompt }],
    isAnswer,
    { timeoutMs: TIMEOUT_MS, deadlineMs: DEADLINE_MS }
  );
  if (!answer) return null;

  const match = answer.match && answer.confidence >= MIN_CONFIDENCE
    ? candidates.find(c => c.name === answer.match) ?? null
    : null;
  const detected = answer.detected_name?.trim();
  // 決められた値（都道府県・海外）以外は使わない
  const origin = answer.origin && (PREFECTURES as readonly string[]).includes(answer.origin) ? answer.origin : null;
  return { match, detectedName: detected ? detected : null, origin };
}
