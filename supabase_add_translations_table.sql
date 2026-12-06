-- =========================================================
-- 翻訳結果を全員で共有するためのテーブル
-- Supabase の SQL Editor に貼って一度だけ実行してください
--
-- 投稿・コメントの自動翻訳は、これまで閲覧者の端末ごとに Google 翻訳へ依頼していた。
-- 大人数が同じ回線から一斉に英語表示で開くと Google に断られ、日本語のまま表示されてしまう。
-- 一度訳した結果をここに保存し、ほかの人はここから読むことで、
-- 同じ文を Google に頼むのは全体で 1 回だけにする。
--
-- このテーブルが無くてもサイトは動く（その場合は従来どおり端末ごとに翻訳する）。
-- =========================================================
CREATE TABLE IF NOT EXISTS public.translations (
  -- 「元の言語>訳す言語:原文」の SHA-256（16進数64文字）。ブラウザ側で計算する
  id              TEXT PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
  source_lang     TEXT NOT NULL CHECK (char_length(source_lang) BETWEEN 2 AND 10),
  target_lang     TEXT NOT NULL CHECK (target_lang IN ('ja', 'en', 'zh', 'ko', 'fr', 'es', 'vi')),
  source_text     TEXT NOT NULL CHECK (char_length(source_text) BETWEEN 1 AND 5000),
  translated_text TEXT NOT NULL CHECK (char_length(translated_text) BETWEEN 1 AND 10000),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- 誰でも（未ログインでも）読める。翻訳はもともと公開している投稿の訳なので問題ない
DROP POLICY IF EXISTS "translations_select_all" ON public.translations;
CREATE POLICY "translations_select_all" ON public.translations
  FOR SELECT USING (true);

-- 誰でも追加できる（未ログインの閲覧者の端末でも訳を保存できるように）。
-- 更新・削除のポリシーは作らないので、一度保存された訳は書き換えられない
DROP POLICY IF EXISTS "translations_insert_all" ON public.translations;
CREATE POLICY "translations_insert_all" ON public.translations
  FOR INSERT WITH CHECK (true);
