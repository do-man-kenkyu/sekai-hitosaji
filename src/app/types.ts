export type TasteBadge =
  | '辛党'
  | '甘党'
  | '塩味好き'
  | '酸味好き'
  | '苦味好き'
  | '旨味好き'
  | 'グルメ'
  | '健康志向'
  | '伝統派'
  | '冒険派'
  | '万能型'
  | 'スパイスマニア'
  | '発酵食品好き'
  | '無添加派'
  | '減塩派'
  | '糖質控えめ'
  | '和食派'
  | '洋食派'
  | '中華好き'
  | 'エスニック好き'
  | '本格派'
  | '時短重視'
  | 'コスパ重視'
  | '高級志向'
  | '地産地消'
  | '希少品コレクター'
  | '調味料オタク'
  | '料理好き'
  | '素材重視'
  | '香り重視'
  | '色彩重視'
  | '食感重視'
  | 'ベジタリアン対応'
  | 'ヴィーガン対応'
  | 'ハラル対応';

export interface User {
  id: string;
  nickname: string;
  email: string;
  fullName?: string; // 管理者のみ取得可能・登録後編集不可
  birthdate?: string; // YYYY-MM-DD、登録後編集不可
  age: number; // birthdate から算出（取得できない場合は0）
  prefecture: string;
  city: string;
  gender: '男性' | '女性' | 'その他' | '回答しない';
  tasteBadges: TasteBadge[];
}

// 各項目 1〜5（utils/taste.ts の normalizeTaste で範囲をそろえる）
export interface TasteProfile {
  sweetness: number;   // 甘味
  sourness: number;    // 酸味
  bitterness: number;  // 苦味
  umami: number;       // 旨味
  saltiness: number;   // 塩味
  spiciness: number;   // 辛み（後から追加。以前の投稿は 1 として扱う）
  richness: number;    // 濃厚さ
  aroma: number;       // 香り
}

export type PurchaseLocation =
  | 'スーパー'
  | 'コンビニ'
  | '道の駅'
  | '専門店'
  | 'オンライン'
  | 'デパート'
  | 'その他';

export interface Condiment {
  id: string;
  name: string;
  category: string;
  description: string;
  origin: string;
  recommendedDishes: string[];
  pairingCondiments?: string[]; // 相性のよい調味料（任意）
  repeatRating: number; // リピートしたいか 1-5
  purchaseLocation: PurchaseLocation;
  purchaseRegion?: string; // 購入した地域（国・都道府県）。任意
  tasteProfile: TasteProfile;
  imageUrl: string; // 必須
  dishImageUrl?: string; // 料理の画像（任意）
  postedBy: {
    userId: string;
    nickname: string;
    tasteBadges: TasteBadge[];
  };
  createdAt: string;
  // 表示用：別名（condimentAliases.ts）で投稿されたため、名前を代表の名前にそろえた投稿
  isAlias?: boolean;
}

export interface AggregatedCondiment {
  name: string;
  category: string;
  origin: string;
  averageRepeatRating: number;
  postCount: number;
  posts: Condiment[];
  averageTasteProfile: TasteProfile;
  representativeImage: string;
}

// AIチャットの1メッセージ。関連調味料は id のみ保持し、表示時に condiments から引き当てる
// （履歴を保存する際のサイズを最小限にするため）。
export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  relatedCondimentIds?: string[];
  error?: boolean;
}

export const PREFECTURES = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県',
  '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
  '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県',
  '岐阜県', '静岡県', '愛知県', '三重県',
  '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
  '鳥取県', '島根県', '岡山県', '広島県', '山口県',
  '徳島県', '香川県', '愛媛県', '高知県',
  '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県',
  '海外'
] as const;
