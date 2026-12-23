# CLAUDE.md

このファイルは、このリポジトリで作業する Claude Code (claude.ai/code) へのガイダンスを提供します。

## コマンド

```bash
pnpm dev        # 開発サーバー起動 (http://localhost:5173)
pnpm build      # 本番ビルド
```

lint・テストのスクリプトは未設定。

### デプロイ
`main` ブランチへの push で `.github/workflows/deploy.yml` が GitHub Pages にデプロイする。本番は `/sekai-hitosaji/` のサブパスで配信されるため、`vite.config.ts` は `build` 時のみ `base: '/sekai-hitosaji/'` を設定している。`public/` 配下の画像パスは `src/app/assetPath.ts` の `withBase()` を通すこと。

公開先は2か所あり、どちらも公開パスは `/sekai-hitosaji/`：
- GitHub Pages：https://do-man-kenkyu.github.io/sekai-hitosaji/ （`main` へのマージで自動公開）
- 企業サーバー：https://www.oliversauce.com/sekai-hitosaji/ （自動では更新されない。ソースコード一式の zip を企業に送り、先方で `pnpm build` して `dist` を差し替えてもらう）

## 変更を反映するときの決まり（毎回これに従う）

コードを変更したら、ユーザーに確認を取らずに次の流れで GitHub Pages まで反映する。

1. 変更する
2. `pnpm build` が通ることを確認する（lint・テストは未設定）。画面に関わる変更は、手元で起動してスマホ幅で表示を確認する
3. 作業ブランチにコミットして push する。前のプルリクエストがマージ済みなら、作業ブランチを最新の `main` から作り直してから始める
4. `main` 向けのプルリクエストを作る（説明は日本語。変更内容と確認したことを書く）
5. マージする（`gh api -X PUT repos/do-man-kenkyu/sekai-hitosaji/pulls/<番号>/merge -f merge_method=merge`）
6. 公開の Actions（Deploy to GitHub Pages）が成功したことを確認し、ユーザーに確認してほしい点を伝える

例外：
- ユーザーが「マージはしないで」「確認してから公開したい」と言ったときは、4 のプルリクエスト作成で止める
- Supabase で SQL の実行が必要な変更は、5 のマージの前にユーザーに SQL の実行を頼み、終わってからマージする（SQL はこちらからは実行できない）
- 企業サーバー向けには、マージ後の `main` から zip（`道満調味料研究所 DB1/` と `世界のひとさじ.url` を除く）を作り、送付用のメール文と一緒にユーザーに渡す

## 環境変数

`.env` ファイルが必要：

```
VITE_SUPABASE_URL=https://nevibbruoyfflqdwlqaa.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_P2BsX2LUlEd1mdYIXcCS1A_AbP7Cr76
```

これが存在しない場合、Supabase クライアントがモジュール読み込み時に `throw` するため、アプリが真っ白になる（コンソールエラーも出ない）。

お問い合わせフォームの通知メール送信（[EmailJS](https://www.emailjs.com/)）には以下が必要（未設定でも問い合わせ自体はSupabaseに保存され、コンソール警告が出るだけでアプリは動く）：

```
VITE_EMAILJS_SERVICE_ID=
VITE_EMAILJS_TEMPLATE_ID=
VITE_EMAILJS_PUBLIC_KEY=
```

## アーキテクチャ

### 状態管理
アプリ全体の状態は `src/app/App.tsx`（約1650行の単一コンポーネント）に集約されている。ルーターは使用していない。画面遷移は状態フラグによる条件付きレンダリングで実現。

主な状態フラグ：
- `activeTab`: `'home' | 'search' | 'trends' | 'ranking'`
- `showNavMenu`: 三本線のメニューの開閉
- `showLoginModal`, `showUserRegistration`, `showMyPage`, `showChat`, `showCombination`, `showAddForm`, `showAdminPanel`, `showContact`
- `showLegal`: `'terms' | 'privacy' | null`（LegalModal 表示用）
- `editingCondiment`: 投稿の編集対象
- `shareModalName`: ShareModal 表示用
- `selectedCondiment`: CondimentDetail 表示用
- `selectedAggregated`: CondimentReviews 表示用
- `selectedUserPosts`: UserPosts（特定ユーザーの投稿一覧）表示用
- `filterCategory` / `filterOrigin` / `filterPurchase`: 一覧の絞り込み（産地・購入場所バッジから設定）

### バックエンド（Supabase）

| ファイル | 役割 |
|---|---|
| `src/lib/supabase.ts` | クライアントのシングルトン |
| `src/lib/auth.ts` | `signUp` / `signIn` / `signOut` / `getProfile` / `updateProfile` |
| `src/lib/database.ts` | 調味料 CRUD、いいね・ブックマーク、`fetchAllLikeCounts()` |
| `src/lib/storage.ts` | `condiment-images` バケットへの画像アップロード |
| `src/lib/inquiries.ts` | お問い合わせの保存・取得（`inquiries` テーブル） |
| `src/lib/emailNotify.ts` | お問い合わせ時の EmailJS 通知メール送信 |
| `src/lib/trendArticles.ts` | トレンド欄の運営お知らせ記事 CRUD（PDF添付対応。テーブル・列が未作成でも落ちないよう判定関数あり） |
| `src/lib/database.types.ts` | DB スキーマに対応した TypeScript 型 |
| `supabase_schema.sql` | RLS ポリシー・トリガーを含む完全なスキーマ定義（新規プロジェクト時は Supabase SQL Editor で実行する） |

#### SQL マイグレーション（リポジトリ直下）
`supabase_schema.sql` 以外は既存プロジェクトに対する差分スクリプトで、いずれも Supabase SQL Editor で一度だけ実行する。

| ファイル | 内容 |
|---|---|
| `supabase_seed_condiments.sql` | 調味料22件の登録 |
| `supabase_add_pairing_column.sql` | `condiments` に「相性のよい調味料」列を追加 |
| `supabase_split_private_profile.sql` | 年齢・性別・居住地を非公開テーブルへ分離 |
| `supabase_add_fullname_birthdate.sql` | 氏名（管理者のみ閲覧）・生年月日を追加 |
| `supabase_migrate_profile_all.sql` | 上記プロフィール構造（`profile_private` / `profile_admin_only`）への一括移行 |
| `supabase_fix_profile_trigger.sql` | 新規登録時にプロフィールが反映されない不具合の修正 |
| `supabase_add_inquiries_table.sql` | お問い合わせテーブル追加 |
| `supabase_add_trend_articles.sql` / `supabase_update_trend_articles.sql` / `supabase_add_article_pdf.sql` / `supabase_make_article_body_optional.sql` | トレンドお知らせ記事テーブルの作成・更新・PDF添付・本文任意化 |
| `supabase_update_repo_url.sql` | リポジトリ移管に伴う `image_url` 一括置換 |
| `supabase_change_dohman_email.sql` | 「道満調味料研究所」アカウントのログインメール変更 |
| `supabase_add_purchase_region.sql` | `condiments` に「購入した地域（国・都道府県）」列 `purchase_region` を追加（任意項目） |

### その他のユーティリティ（`src/app/`）

| ファイル | 役割 |
|---|---|
| `admin.ts` | 管理者メール一覧 `ADMIN_EMAILS` と `isAdmin()` |
| `condimentAliases.ts` | 同じ調味料なのに名前が違う投稿の対応表（別名 → 代表の名前）。表示とカードのまとめ方だけに使い、投稿の名前は書き換えない。追加は投稿写真で同じ商品と確かめてから |
| `idleLogout.ts` | 1時間無操作で自動ログアウト（最終操作時刻を localStorage に保持） |
| `chatHistory.ts` | AIチャット履歴を sessionStorage に保持（ログアウト時に破棄） |
| `searchLog.ts` | 検索キーワードを月別に localStorage へ記録し管理パネルで集計 |
| `translate.ts` | ユーザー投稿文の翻訳（Google 翻訳の非公式エンドポイント、モジュール内キャッシュ） |
| `legalContent.ts` | 利用規約・プライバシーポリシー本文（ja/en） |
| `categoryImages.ts` | カテゴリ代表画像と絵文字フォールバック |
| `assetPath.ts` | `withBase()`（GitHub Pages の base パス付与） |
| `types.ts` | 共通型定義 |
| `utils/` | `age.ts`（年齢算出）・`aggregateCondiments.ts`（同名調味料の集約）・`csv.ts`（CSV出力）・`dishes.ts`（おすすめ料理をカンマで1品ずつに分ける。以前の投稿の読み込み時にも使う） |

### データフロー
1. マウント時に `App.tsx` が `supabase.auth.getSession()` と `fetchCondiments()` を呼ぶ
2. Supabase DB から取得できない・空の場合は localStorage（`condimentsVersion` が `4.3` のもの）→ インメモリのサンプルデータ（22件）の順にフォールバック
3. `onAuthStateChange` で `currentUser` を同期
4. `NotificationBell.tsx` では Supabase Realtime チャンネルでプッシュ通知を受信

### サンプルデータ（App.tsx インライン）
Supabase から取得できない場合のフォールバック用。道満調味料研究所の掲載商品22件（id: `dm-001`〜）：
みどりのラー油・薫る焦がし醤油・離宮の食べる七味・心のぽん酢醤油・生きてる醤油・北海道の鰹節香るだし醤油・底引きたまり・ひしほ・赤ぽん酢・伊達の旨塩・笹川流れの塩・深層海塩ハマネ焼塩・マスターネ。木桶醤油・いしる・トマトバ塩・ジンジャーママ しょうが生ふりかけ・卵かけごはんにかける醤油・卵に醤油・きくらげラー油・しろたまり・玉子ごはん専用昆布醤油・みんなのニラ醤油

### コンポーネント一覧（`src/app/components/`）

| ファイル | 役割 |
|---|---|
| `CondimentCard.tsx` | 調味料カード（枠なし、細い線で区切る） |
| `CondimentDetail.tsx` | 調味料詳細ページ（ヒーロー画像・レーダーチャート・コメント） |
| `CondimentReviews.tsx` | 調味料の詳細（写真・平均の味覚グラフ・レビュー一覧） |
| `CategoryGrid.tsx` | カテゴリ選択グリッド（さじの写真） |
| `ChatPage.tsx` | AIチャット（サイト掲載調味料データ優先・詳細ページへ遷移） |
| `RankingPage.tsx` | ランキングページ（投稿の多い調味料〈直近30日／全期間〉・リピートしたい〈リピート度の平均〉・調味料いいね・投稿数・いいね獲得数） |
| `TrendsPage.tsx` | トレンドページ |
| `UserRegistration.tsx` | 新規登録（Step1:利用規約同意 → Step2:プロフィール入力） |
| `LoginModal.tsx` | ログインモーダル |
| `AddCondimentForm.tsx` | 調味料投稿フォーム |
| `MyPage.tsx` | マイページ |
| `AdminPanel.tsx` | 管理パネル（年代別・地域別ユーザー数グラフ、区分ごとのユーザー一覧、検索ログ、お問い合わせ、お知らせ記事管理） |
| `CombinationPage.tsx` | 調味料組み合わせページ |
| `TasteRadarChart.tsx` | 味覚レーダーチャート |
| `Comments.tsx` | コメント・返信機能 |
| `NotificationBell.tsx` | 通知ベル（Realtime） |
| `TranslateModal.tsx` | 翻訳モーダル |
| `AdCarousel.tsx` | 広告カルーセル |
| `CategorySpoon.tsx` | カテゴリを表すさじの写真 |
| `SectionTitle.tsx` / `Asterisk.tsx` | 見出しと線 / 評価の「＊」 |
| `CondimentMap.tsx` | 産地マップ（Leaflet、海岸線の線画に都道府県庁所在地の座標で点を表示） |
| `ContactModal.tsx` | お問い合わせフォーム（Supabase保存 + EmailJS通知） |
| `LegalModal.tsx` | 利用規約・プライバシーポリシー閲覧モーダル |
| `PdfInline.tsx` | お知らせ記事のPDFインライン表示（pdfjs-dist、最大10ページ） |
| `ShareModal.tsx` | 調味料のシェア |
| `UserPosts.tsx` | 特定ユーザーの投稿一覧 |

### デザインシステム（白地・黒の線・明朝体）
デザイン案（PDF「SftW_draft_01」）に合わせ、白い背景に黒い文字と細い黒線だけで組む。色のついた背景・影・角丸・絵文字は使わない（角丸と影は `src/styles/theme.css` で 0 にしてある。丸いボタンだけ `rounded-full`）。

| 役割 | 指定 |
|---|---|
| 文字・線・主ボタン | `#000000` / `#1a1a1a` |
| 補足の文字 | `#666666` |
| 薄い線 | `#cccccc` |
| 薄い背景 | `#f7f7f7` / `#f2f2f2` |
| 見出し・ボタン（標準） | 明朝体（Shippori Mincho）`--font-mincho` |
| 説明文・入力欄（`p` と `input` は自動） | ゴシック体（Zen Kaku Gothic New）`font-gothic` |
| 英字の題名・大きな数字 | センチュリー系（Besley）`font-century` |

共通の部品：
- `SectionTitle.tsx`：見出しと右へ伸びる線
- `Asterisk.tsx`：評価の「＊」（星の代わり）。`Rating` は5段階表示
- `CategorySpoon.tsx`：調味料をのせたさじの写真（`public/design/spoon-*.webp`）。写真の無い「すべて」「その他」は線画
- `src/app/mapOutline.json`：調味料MAPの海岸線（Natural Earth、パブリックドメイン）

PDF内のびんの写真と題名横の銀のさじは、素材サイトの透かしが入った見本なので使わない。

### 多言語対応
7言語分の型・翻訳キーを持つ：`ja` / `en` / `zh` / `ko` / `fr` / `es` / `vi`
ただし現在は `App.tsx` の `LANGUAGE_OPTIONS` で **`ja` と `en` のみ有効**（他は `enabled: false`）。
文字列は `src/app/i18n/translations.ts` の `t(language, key)` を通す。
その端末で初めて開いたときだけ言語選択画面（`LanguageChooser.tsx`）を出し、選んだ言語を localStorage（`language` と `languageConfirmed`）に保存する。以後はヘッダー右上の「JP | EN」で切り替える。

### ナビゲーション構造
- **スマホ（SP）**: 下部固定タブバー（ホーム・トレンド・投稿する・AIチャット・マイページ）。投稿は真ん中の大きな丸いボタン。検索はホーム上部の検索欄から
- **三本線のメニュー（スマホ・PC共通、ヘッダー右）**: ホーム・調味料一覧・ランキング・トレンド・組み合わせ・AIチャット・お問い合わせ・利用規約・プライバシーポリシー
- **PC（sm:）**: ヘッダーに「ログイン ｜ 投稿」（ログイン中はマイページ・ログアウト）
- 管理者（`isAdmin`）ログイン時はヘッダーに管理パネルボタンが出る

### ホームの「最新の調味料」
いちばん新しい投稿があった調味料から順に12件（以前あった好みのカテゴリ優先の並べ替えは廃止）。投稿は画面に戻ったときと2分ごとに読み込み直す。

### AIチャット（ChatPage.tsx）の動作優先順位
1. サイト掲載調味料の名前が含まれる → サイトデータで回答 + 詳細ページカード表示（タップでページ遷移）
2. 内蔵知識ベース（醤油・みりん・ごま油・豆板醤など）に該当 → 知識ベースで回答
3. 目的別（辛い・旨味・発酵など）キーワード → サイトデータから絞り込み
4. 人気・おすすめ → サイトデータのリピート評価順
5. 上記なし → 汎用フォールバック

### Tailwind CSS
Tailwind CSS v4（`@tailwindcss/vite`）を使用。`tailwind.config.js` は存在せず、設定は `src/styles/index.css` で行う。

### 利用規約
`UserRegistration.tsx` は Step1（利用規約全文表示・同意チェック）→ Step2（プロフィール入力）の2ステップ構成。規約への同意なしでは Step2 に進めない。
