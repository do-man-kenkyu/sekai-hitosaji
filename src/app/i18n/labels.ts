// 保存値は日本語のまま、英語表示のときだけ見せ方を変えるための対訳表。
// （味覚バッジ・都道府県は DB に日本語で保存しているため、値そのものは翻訳しない）
import { Language } from './translations';

const TASTE_BADGE_EN: Record<string, string> = {
  '辛党': 'Spice lover', '甘党': 'Sweet tooth', '塩味好き': 'Salty fan', '酸味好き': 'Sour fan',
  '苦味好き': 'Bitter fan', '旨味好き': 'Umami fan', 'グルメ': 'Gourmet', '健康志向': 'Health-conscious',
  '伝統派': 'Traditionalist', '冒険派': 'Adventurous', '万能型': 'All-rounder', 'スパイスマニア': 'Spice enthusiast',
  '発酵食品好き': 'Fermented-food fan', '無添加派': 'Additive-free', '減塩派': 'Low-sodium', '糖質控えめ': 'Low-carb',
  '和食派': 'Japanese cuisine', '洋食派': 'Western cuisine', '中華好き': 'Chinese cuisine', 'エスニック好き': 'Ethnic cuisine',
};

const PREFECTURE_EN: Record<string, string> = {
  '北海道': 'Hokkaido', '青森県': 'Aomori', '岩手県': 'Iwate', '宮城県': 'Miyagi', '秋田県': 'Akita',
  '山形県': 'Yamagata', '福島県': 'Fukushima', '茨城県': 'Ibaraki', '栃木県': 'Tochigi', '群馬県': 'Gunma',
  '埼玉県': 'Saitama', '千葉県': 'Chiba', '東京都': 'Tokyo', '神奈川県': 'Kanagawa', '新潟県': 'Niigata',
  '富山県': 'Toyama', '石川県': 'Ishikawa', '福井県': 'Fukui', '山梨県': 'Yamanashi', '長野県': 'Nagano',
  '岐阜県': 'Gifu', '静岡県': 'Shizuoka', '愛知県': 'Aichi', '三重県': 'Mie', '滋賀県': 'Shiga',
  '京都府': 'Kyoto', '大阪府': 'Osaka', '兵庫県': 'Hyogo', '奈良県': 'Nara', '和歌山県': 'Wakayama',
  '鳥取県': 'Tottori', '島根県': 'Shimane', '岡山県': 'Okayama', '広島県': 'Hiroshima', '山口県': 'Yamaguchi',
  '徳島県': 'Tokushima', '香川県': 'Kagawa', '愛媛県': 'Ehime', '高知県': 'Kochi', '福岡県': 'Fukuoka',
  '佐賀県': 'Saga', '長崎県': 'Nagasaki', '熊本県': 'Kumamoto', '大分県': 'Oita', '宮崎県': 'Miyazaki',
  '鹿児島県': 'Kagoshima', '沖縄県': 'Okinawa', '海外': 'Outside Japan',
};

export const tasteBadgeLabel = (lang: Language, badge: string) =>
  lang === 'ja' ? badge : TASTE_BADGE_EN[badge] ?? badge;

export const prefectureLabel = (lang: Language, prefecture: string) =>
  lang === 'ja' ? prefecture : PREFECTURE_EN[prefecture] ?? prefecture;
