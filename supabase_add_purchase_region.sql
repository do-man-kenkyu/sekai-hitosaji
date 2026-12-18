-- =========================================================
-- 「購入した地域（国・都道府県）」の列を追加
-- Supabase の SQL Editor に貼って一度だけ実行してください（何度実行しても壊れません）
--
-- 産地（origin）は調味料そのものの情報として残し、
-- 投稿した人がどこで買ったかは、この任意の列に入れる。
-- =========================================================
ALTER TABLE public.condiments
  ADD COLUMN IF NOT EXISTS purchase_region TEXT
  CHECK (purchase_region IS NULL OR char_length(purchase_region) <= 100);
