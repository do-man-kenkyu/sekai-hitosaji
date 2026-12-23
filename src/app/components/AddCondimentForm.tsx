import { useState, useMemo, useRef } from 'react';
import { X, Search, Image, Plus, Repeat, ChevronDown, Loader2, Sparkles, Check } from 'lucide-react';
import { Asterisk as Star } from './Asterisk';
import { TasteProfile, PurchaseLocation, PREFECTURES, Condiment } from '../types';
import { TASTE_KEYS, TASTE_MIN, TASTE_MAX, normalizeTaste } from '../utils/taste';
import { TasteRadarChart } from './TasteRadarChart';
import { Language, t, CATEGORY_KEYS, PURCHASE_LOCATION_KEYS } from '../i18n/translations';
import { uploadCondimentImage } from '../../lib/storage';
import { matchCondimentPhoto, photoMatchAvailable, PhotoMatchCandidate } from '../../lib/photoMatch';
import { nameKey } from '../condimentAliases';
import { prefectureLabel } from '../i18n/labels';

interface AddCondimentFormProps {
  onAdd: (condiment: {
    name: string;
    category: string;
    description: string;
    origin: string;
    imageUrl: string;
    dishImageUrl?: string;
    recommendedDishes: string[];
    pairingCondiments: string[];
    repeatRating: number;
    purchaseLocation: PurchaseLocation;
    purchaseRegion?: string;
    tasteProfile: TasteProfile;
  }) => void;
  onClose: () => void;
  language: Language;
  condiments: Condiment[];
  userId?: string;
  editingCondiment?: Condiment | null;
  // 写真から「同じ調味料」を探すための、投稿済みの調味料（翻訳前の元の名前）
  matchCandidates?: Condiment[];
}

// 購入した地域の入力候補（自由に入力もできる）
const PURCHASE_COUNTRIES = {
  ja: ['日本', '韓国', '中国', '台湾', '香港', 'タイ', 'ベトナム', 'インドネシア', 'マレーシア', 'シンガポール', 'フィリピン', 'インド', 'アメリカ', 'カナダ', 'メキシコ', 'ブラジル', 'イギリス', 'フランス', 'ドイツ', 'イタリア', 'スペイン', 'オーストラリア'],
  en: ['Japan', 'South Korea', 'China', 'Taiwan', 'Hong Kong', 'Thailand', 'Vietnam', 'Indonesia', 'Malaysia', 'Singapore', 'Philippines', 'India', 'USA', 'Canada', 'Mexico', 'Brazil', 'UK', 'France', 'Germany', 'Italy', 'Spain', 'Australia'],
};

const purchaseLocations: PurchaseLocation[] = [
  'スーパー',
  'コンビニ',
  '道の駅',
  '専門店',
  'オンライン',
  'デパート',
  'その他'
];

const categories = [
  '醤油',
  '味噌',
  '塩',
  '砂糖',
  '酢',
  '油',
  'スパイス',
  'ソース',
  'その他'
];

export function AddCondimentForm({ onAdd, onClose, language, condiments, userId, editingCondiment, matchCandidates = [] }: AddCondimentFormProps) {
  const isEditing = !!editingCondiment;
  const [uploadingImage, setUploadingImage] = useState(false);

  // ===== 写真から同じ調味料を探す =====
  // 投稿済みの調味料を名前ごとに1つにまとめた候補（カードのまとめ方と同じく、空白・全角半角の違いは無視）
  const photoCandidates = useMemo<PhotoMatchCandidate[]>(() => {
    const groups = new Map<string, Condiment[]>();
    matchCandidates.forEach(c => {
      const key = nameKey(c.name);
      if (!key) return;
      groups.set(key, [...(groups.get(key) ?? []), c]);
    });
    return [...groups.values()].map(posts => {
      // いちばん多く使われている書き方の名前を代表にする
      const counts = new Map<string, number>();
      posts.forEach(p => counts.set(p.name.trim(), (counts.get(p.name.trim()) ?? 0) + 1));
      const name = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const latest = [...posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      return { name, category: latest.category, origin: latest.origin };
    });
  }, [matchCandidates]);

  type PhotoCheck =
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'match'; candidate: PhotoMatchCandidate }
    | { status: 'detected'; name: string }
    | { status: 'applied'; name: string };
  const [photoCheck, setPhotoCheck] = useState<PhotoCheck>({ status: 'idle' });
  // 写真のラベルから産地を読み取って自動で入れたとき、その産地（案内表示用）
  const [originAutoFilled, setOriginAutoFilled] = useState<string | null>(null);

  const runPhotoCheck = async (file: File) => {
    // 編集中や、Gemini が使えないときは判定しない
    if (isEditing || !photoMatchAvailable()) return;
    setPhotoCheck({ status: 'checking' });
    const result = await matchCondimentPhoto(file, photoCandidates);
    // 産地が空欄なら、ラベルの製造者の住所などから読み取った産地を入れておく
    // （判定を待つ間に本人が産地を選んでいたら、そちらを優先する）
    const readOrigin = result?.origin;
    if (readOrigin && !originRef.current) {
      setFormData(prev => ({ ...prev, origin: readOrigin }));
      setOriginAutoFilled(readOrigin);
    }
    if (result?.match) {
      setPhotoCheck({ status: 'match', candidate: result.match });
    } else if (result?.detectedName) {
      setPhotoCheck({ status: 'detected', name: result.detectedName });
    } else {
      setPhotoCheck({ status: 'idle' });
    }
  };

  // 「同じ調味料として投稿する」：名前・カテゴリ・産地を投稿済みのものにそろえる（カードにまとまる）
  const applyPhotoMatch = (c: PhotoMatchCandidate) => {
    setFormData(prev => ({
      ...prev,
      name: c.name,
      category: categories.includes(c.category) ? c.category : prev.category,
      origin: c.origin || prev.origin,
    }));
    setPhotoCheck({ status: 'applied', name: c.name });
  };
  const [formData, setFormData] = useState({
    name: editingCondiment?.name ?? '',
    category: editingCondiment?.category ?? categories[0],
    description: editingCondiment?.description ?? '',
    origin: editingCondiment?.origin ?? '',
    imageUrl: editingCondiment?.imageUrl ?? '',
    dishImageUrl: editingCondiment?.dishImageUrl ?? '',
    repeatRating: editingCondiment?.repeatRating ?? 3,
    purchaseLocation: (editingCondiment?.purchaseLocation ?? 'スーパー') as PurchaseLocation,
    purchaseRegion: editingCondiment?.purchaseRegion ?? '',
  });
  // 写真の判定が返ってきた時点の産地を見るための参照（状態の更新は後から反映されるため）
  const originRef = useRef(formData.origin);
  originRef.current = formData.origin;
  // 新規は全項目 1 から。編集時は以前の投稿（辛み無し・0 あり）も 1〜5 にそろえる
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(normalizeTaste(editingCondiment?.tasteProfile));
  const [recommendedDishes, setRecommendedDishes] = useState<string[]>(editingCondiment?.recommendedDishes ?? []);
  const [newDish, setNewDish] = useState('');
  // 必須項目が足りないときの案内。以前は条件を満たさないと何も起きず、
  // 投稿ボタンが壊れているように見えていた。
  const [formError, setFormError] = useState('');
  const [pairingCondiments, setPairingCondiments] = useState<string[]>(editingCondiment?.pairingCondiments ?? []);
  const [newPairing, setNewPairing] = useState('');
  const [showPairingPicker, setShowPairingPicker] = useState(false);
  const [pairingSearch, setPairingSearch] = useState('');
  const [pairingCategory, setPairingCategory] = useState('すべて');

  // 投稿済み調味料から重複を除いた一覧
  const availableCondiments = useMemo(() => {
    const names = Array.from(new Set(condiments.map(c => c.name)));
    return names.map(name => {
      const found = condiments.find(c => c.name === name)!;
      return { name, category: found.category };
    });
  }, [condiments]);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // 「＋」ボタンを押さずに入力途中の料理があれば取り込む
    const pendingDish = newDish.trim();
    const finalDishes = pendingDish && !recommendedDishes.includes(pendingDish)
      ? [...recommendedDishes, pendingDish]
      : recommendedDishes;
    const pendingPairing = newPairing.trim();
    const finalPairings = pendingPairing && !pairingCondiments.includes(pendingPairing)
      ? [...pairingCondiments, pendingPairing]
      : pairingCondiments;
    // 足りない項目があれば、どれが足りないかを具体的に伝える
    const missing: string[] = [];
    if (!formData.name) missing.push(t(language, 'condimentName'));
    if (!formData.imageUrl) missing.push(t(language, 'condimentImage'));
    if (finalDishes.length === 0) missing.push(t(language, 'recommendedDishesLabel'));

    if (missing.length > 0) {
      setFormError(
        language === 'ja'
          ? `次の項目を入力してください：${missing.join('、')}`
          : `Please fill in: ${missing.join(', ')}`
      );
      return;
    }

    setFormError('');
    onAdd({
      ...formData,
      dishImageUrl: formData.dishImageUrl || undefined,
      recommendedDishes: finalDishes,
      pairingCondiments: finalPairings,
      tasteProfile
    });
    onClose();
  };

  const addDish = () => {
    if (newDish.trim() && !recommendedDishes.includes(newDish.trim())) {
      setRecommendedDishes([...recommendedDishes, newDish.trim()]);
      setNewDish('');
    }
  };

  const removeDish = (dish: string) => {
    setRecommendedDishes(recommendedDishes.filter(d => d !== dish));
  };

  const removePairing = (name: string) => {
    setPairingCondiments(pairingCondiments.filter(p => p !== name));
  };

  const addPairing = () => {
    const v = newPairing.trim();
    if (v && !pairingCondiments.includes(v)) {
      setPairingCondiments(prev => [...prev, v]);
      setNewPairing('');
    }
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // 写真のアップロードと並行して、同じ調味料が投稿済みかを調べる
    runPhotoCheck(file);
    if (userId) {
      setUploadingImage(true);
      try {
        const url = await uploadCondimentImage(file, userId);
        setFormData(prev => ({ ...prev, imageUrl: url }));
      } catch {
        const reader = new FileReader();
        reader.onloadend = () => setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
        reader.readAsDataURL(file);
      } finally {
        setUploadingImage(false);
      }
    } else {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const handleDishImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (userId) {
      try {
        const url = await uploadCondimentImage(file, userId);
        setFormData(prev => ({ ...prev, dishImageUrl: url }));
      } catch {
        const reader = new FileReader();
        reader.onloadend = () => setFormData(prev => ({ ...prev, dishImageUrl: reader.result as string }));
        reader.readAsDataURL(file);
      }
    } else {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, dishImageUrl: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  // 必須・任意をひと目で分かるようにする印（すべての項目の見出しに付ける）
  const Required = () => (
    <span className="ml-1.5 inline-block align-middle px-1.5 py-0.5 rounded-none bg-red-500 text-white text-[10px] font-bold leading-none">
      {language === 'ja' ? '必須' : 'Required'}
    </span>
  );
  const Optional = () => (
    <span className="ml-1.5 inline-block align-middle px-1.5 py-0.5 rounded-none bg-gray-200 text-gray-600 text-[10px] font-bold leading-none">
      {language === 'ja' ? '任意' : 'Optional'}
    </span>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEditing ? (language === 'ja' ? '投稿を編集' : 'Edit Post') : t(language, 'addCondimentTitle')}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* 入力の決まりを最初に説明する */}
          <p className="text-xs text-[#333333] bg-[#f7f7f7] border border-[#cccccc] rounded-lg px-3 py-2 leading-relaxed">
            {language === 'ja' ? (
              <><Required />の項目をすべて入力すると投稿できます。<Optional />の項目は空欄のままでもかまいません。</>
            ) : (
              <>Fill in every <Required /> item to post. <Optional /> items can be left blank.</>
            )}
          </p>

          {/* 写真を先に選ぶと、投稿済みの同じ調味料を提案できるので、いちばん上に置く */}
          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'condimentImageLabel').replace(/（必須）|\s*\(Required\)/, '')}<Required /></label>
            {formData.imageUrl && (
              <div className="mb-2 relative">
                <img
                  src={formData.imageUrl}
                  alt={t(language, 'condimentImage')}
                  className="w-full h-48 object-cover rounded-none"
                />
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, imageUrl: '' })}
                  className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <label className="cursor-pointer block">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFileUpload}
                className="hidden"
              />
              <div className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#1a1a1a] text-white rounded-none hover:bg-[#000000] transition-colors">
                {uploadingImage ? <Loader2 size={16} className="animate-spin" /> : <Image size={16} />}
                {uploadingImage ? 'アップロード中...' : t(language, 'uploadImage')}
              </div>
            </label>
                      {/* 写真から、投稿済みの同じ調味料を提案する */}
            {photoCheck.status === 'checking' && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[#1a1a1a]">
                <Loader2 size={14} className="animate-spin" />
                {language === 'ja'
                  ? '写真から、同じ調味料が投稿されていないか調べています…（このまま下の項目の入力を続けて大丈夫です）'
                  : 'Checking whether this condiment has already been posted… (you can keep filling in the form)'}
              </p>
            )}
            {photoCheck.status === 'match' && (
              <div className="mt-2 rounded-lg border-2 border-[#000000] bg-[#f7f7f7] p-3">
                <p className="flex items-start gap-1.5 text-sm text-[#000000]">
                  <Sparkles size={16} className="mt-0.5 flex-shrink-0 text-[#000000]" />
                  <span>
                    {language === 'ja'
                      ? <>この写真は、すでに投稿されている<strong>「{photoCheck.candidate.name}」</strong>と同じ調味料のようです。</>
                      : <>This looks like <strong>"{photoCheck.candidate.name}"</strong>, which has already been posted.</>}
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#1a1a1a]">
                  {language === 'ja'
                    ? '同じ調味料として投稿すると、評価や味覚がほかの人の投稿とまとめて平均されます。'
                    : 'If you post it as the same condiment, your ratings are averaged together with the other posts.'}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => applyPhotoMatch(photoCheck.candidate)}
                    className="flex-1 px-3 py-2 rounded-none bg-[#1a1a1a] text-white text-sm font-bold hover:bg-[#000000]"
                  >
                    {language === 'ja' ? '同じ調味料として投稿する' : 'Post as the same condiment'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoCheck({ status: 'idle' })}
                    className="px-3 py-2 rounded-none border border-[#000000] text-[#1a1a1a] text-sm hover:bg-white"
                  >
                    {language === 'ja' ? '別の調味料です' : "It's different"}
                  </button>
                </div>
              </div>
            )}
            {photoCheck.status === 'detected' && !formData.name.trim() && (
              <div className="mt-2 rounded-lg border border-[#cccccc] bg-[#f7f7f7] p-3 text-sm text-[#000000]">
                <p>
                  {language === 'ja' ? '写真から読み取った名前：' : 'Name read from the photo: '}
                  <strong>{photoCheck.name}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => { setFormData(prev => ({ ...prev, name: photoCheck.name })); setPhotoCheck({ status: 'idle' }); }}
                  className="mt-2 px-3 py-1.5 rounded-none border border-[#000000] text-[#1a1a1a] text-xs font-bold hover:bg-white"
                >
                  {language === 'ja' ? 'この名前を調味料名に入れる' : 'Use this name'}
                </button>
              </div>
            )}
            {photoCheck.status === 'applied' && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-green-700">
                <Check size={14} />
                {language === 'ja'
                  ? `「${photoCheck.name}」として入力しました。同じ調味料のカードにまとめて表示されます。`
                  : `Filled in as "${photoCheck.name}". It will be shown together with the other posts.`}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'condimentName')}<Required /></label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
              placeholder={language === 'ja' ? '例: 本醸造醤油' : 'e.g., Organic Soy Sauce'}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'category')}<Required /></label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{t(language, CATEGORY_KEYS[cat])}</option>
              ))}
            </select>
          </div>

          <div>
            {/* 説明は任意（必須はおすすめ料理） */}
            <label className="block text-sm font-medium mb-1">
              {t(language, 'condimentDescription')}<Optional />
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000] resize-y"
              placeholder={language === 'ja' ? '特徴や使い方など（空欄でもかまいません）' : 'Features or how to use it (can be left blank)'}
            />
          </div>

          <div>
            {/* 産地は調味料そのものの情報（作られた場所）。分からなければ空欄でよい */}
            <label className="block text-sm font-medium mb-1">{t(language, 'originPrefecture')}<Optional /></label>
            <p className="text-xs text-gray-500 mb-1.5">
              {language === 'ja'
                ? '調味料が作られた場所です（ラベルの製造者の住所などで分かります）。わからなければ空欄のままで大丈夫です。'
                : 'Where the condiment is made (see the maker\'s address on the label). Leave blank if you don\'t know.'}
            </p>
            <select
              value={formData.origin}
              onChange={(e) => { setFormData({ ...formData, origin: e.target.value }); setOriginAutoFilled(null); }}
              className="w-full px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
            >
              <option value="">{language === 'ja' ? 'わからない' : "Don't know"}</option>
              {PREFECTURES.map(pref => (
                <option key={pref} value={pref}>{prefectureLabel(language, pref)}</option>
              ))}
            </select>
            {originAutoFilled && formData.origin === originAutoFilled && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-green-700">
                <Check size={14} />
                {language === 'ja'
                  ? `写真のラベルから「${originAutoFilled}」と読み取って入力しました。違う場合は選び直してください。`
                  : `Filled in "${prefectureLabel(language, originAutoFilled)}" from the label in the photo. Change it if it's wrong.`}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 flex items-center gap-2">
              <Repeat size={16} />
              {t(language, 'repeatRatingLabel')}<Required />
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFormData({ ...formData, repeatRating: value })}
                  className={`p-2 transition-colors ${
                    value <= formData.repeatRating ? 'text-[#000000]' : 'text-gray-300'
                  }`}
                >
                  <Repeat size={32} strokeWidth={value <= formData.repeatRating ? 2.5 : 1.5} />
                </button>
              ))}
              <span className="ml-2 text-sm text-gray-600">{formData.repeatRating} / 5</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'purchaseLocationLabel')}<Required /></label>
            <select
              value={formData.purchaseLocation}
              onChange={(e) => setFormData({ ...formData, purchaseLocation: e.target.value as PurchaseLocation })}
              className="w-full px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
            >
              {purchaseLocations.map(loc => (
                <option key={loc} value={loc}>{t(language, PURCHASE_LOCATION_KEYS[loc])}</option>
              ))}
            </select>
          </div>

          {/* 購入した地域（国・都道府県）。投稿した人ごとに違ってよい。試食だけなら空欄 */}
          <div>
            <label className="block text-sm font-medium mb-1">
              {language === 'ja' ? '購入した地域（国・都道府県）' : 'Where you bought it (country / prefecture)'}<Optional />
            </label>
            <p className="text-xs text-gray-500 mb-1.5">
              {language === 'ja' ? '試食しただけの場合は空欄で大丈夫です。' : 'Leave blank if you only tasted it.'}
            </p>
            <input
              type="text"
              list="purchase-region-options"
              maxLength={100}
              value={formData.purchaseRegion}
              onChange={(e) => setFormData({ ...formData, purchaseRegion: e.target.value })}
              placeholder={language === 'ja' ? '例: 東京都、台湾、アメリカ など' : 'e.g. Tokyo, Taiwan, USA'}
              className="w-full px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
            />
            <datalist id="purchase-region-options">
              {PREFECTURES.filter(p => p !== '海外').map(p => <option key={p} value={prefectureLabel(language, p)} />)}
              {PURCHASE_COUNTRIES[language === 'ja' ? 'ja' : 'en'].map(c => <option key={c} value={c} />)}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">{t(language, 'tasteProfileLabel')}<Required /></label>
            {/* 各項目 1〜5。0 があるとグラフが中心につぶれるので最小は 1 */}
            <div className="space-y-3 mb-4">
              {TASTE_KEYS.map(key => (
                <div key={key}>
                  <div className="flex justify-between mb-1">
                    <span className="text-sm">{t(language, key)}</span>
                    <span className="text-sm text-gray-600">{tasteProfile[key]}</span>
                  </div>
                  <input
                    type="range"
                    min={TASTE_MIN}
                    max={TASTE_MAX}
                    value={tasteProfile[key]}
                    onChange={(e) => setTasteProfile({ ...tasteProfile, [key]: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>
              ))}
            </div>
            <div className="bg-gray-50 p-3 rounded-none">
              <TasteRadarChart tasteProfile={tasteProfile} size="small" language={language} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'recommendedDishesLabel')}<Required /></label>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDish}
                  onChange={(e) => setNewDish(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addDish())}
                  className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-[#000000]"
                  placeholder={t(language, 'recommendedDishesPlaceholder')}
                />
                <button
                  type="button"
                  onClick={addDish}
                  className="flex-shrink-0 px-3 py-2 bg-[#1a1a1a] text-white rounded-none hover:bg-[#000000] transition-colors"
                >
                  <Plus size={16} />
                </button>
              </div>
              {recommendedDishes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recommendedDishes.map((dish, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#f7f7f7] text-[#1a1a1a] text-sm rounded-none"
                    >
                      {dish}
                      <button
                        type="button"
                        onClick={() => removeDish(dish)}
                        className="hover:text-[#000000]"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 相性のよい調味料 */}
          <div>
            <label className="block text-sm font-medium mb-1">
              {language === 'ja' ? '相性のよい調味料' : 'Pairing Condiments'}<Optional />
            </label>
            <p className="text-xs text-gray-500 mb-2">
              {language === 'ja'
                ? '自由に入力するか、投稿済みの一覧から選べます'
                : 'Type freely, or pick from posted condiments'}
            </p>

            {/* 自由入力欄 */}
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newPairing}
                onChange={(e) => setNewPairing(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addPairing())}
                className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-none focus:outline-none focus:ring-2 focus:ring-neutral-900"
                placeholder={language === 'ja' ? '例: 醤油、オリーブオイル など' : 'e.g., soy sauce, olive oil'}
              />
              <button
                type="button"
                onClick={addPairing}
                className="flex-shrink-0 px-3 py-2 bg-neutral-900 text-white rounded-none hover:bg-neutral-700 transition-colors"
              >
                <Plus size={16} />
              </button>
            </div>

            {/* 選択済みタグ */}
            {pairingCondiments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {pairingCondiments.map((name, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-neutral-100 text-neutral-900 text-sm rounded-none">
                    <span className="text-neutral-900 text-xs">×</span>
                    {name}
                    <button type="button" onClick={() => removePairing(name)} className="hover:text-neutral-900 ml-0.5">
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* ピッカー開閉ボタン */}
            <button
              type="button"
              onClick={() => setShowPairingPicker(v => !v)}
              className="w-full flex items-center justify-between px-3 py-2 border border-neutral-300 rounded-lg bg-neutral-100 text-neutral-900 hover:bg-neutral-100 transition-colors text-sm"
            >
              <span className="flex items-center gap-2">
                <Plus size={15} />
                {language === 'ja' ? '調味料を選んで追加する' : 'Select condiments to add'}
              </span>
              <ChevronDown size={15} className={`transition-transform ${showPairingPicker ? 'rotate-180' : ''}`} />
            </button>

            {/* ピッカー本体 */}
            {showPairingPicker && (
              <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                {/* 検索・カテゴリフィルター */}
                <div className="p-2 bg-gray-50 border-b border-gray-100 space-y-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={pairingSearch}
                      onChange={e => setPairingSearch(e.target.value)}
                      placeholder={language === 'ja' ? '調味料名で絞り込み...' : 'Filter by name...'}
                      className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 bg-white"
                    />
                  </div>
                  <div className="flex gap-1 overflow-x-auto pb-0.5">
                    {['すべて', ...categories].map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPairingCategory(cat)}
                        className={`flex-shrink-0 px-2.5 py-1 text-xs rounded-full transition-colors ${
                          pairingCategory === cat
                            ? 'bg-neutral-900 text-white'
                            : 'bg-white border border-gray-200 text-gray-600 hover:border-neutral-300'
                        }`}
                      >
                        {cat === 'すべて' ? (language === 'ja' ? 'すべて' : 'All') : (t(language, CATEGORY_KEYS[cat]) || cat)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 調味料リスト */}
                <div className="max-h-48 overflow-y-auto">
                  {availableCondiments
                    .filter(c =>
                      c.name !== formData.name &&
                      (pairingCategory === 'すべて' || c.category === pairingCategory) &&
                      c.name.toLowerCase().includes(pairingSearch.toLowerCase())
                    )
                    .length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-4">
                      {language === 'ja' ? '該当する調味料がありません' : 'No condiments found'}
                    </p>
                  ) : (
                    availableCondiments
                      .filter(c =>
                        c.name !== formData.name &&
                        (pairingCategory === 'すべて' || c.category === pairingCategory) &&
                        c.name.toLowerCase().includes(pairingSearch.toLowerCase())
                      )
                      .map((c, i) => {
                        const selected = pairingCondiments.includes(c.name);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              if (selected) {
                                removePairing(c.name);
                              } else {
                                setPairingCondiments(prev => [...prev, c.name]);
                              }
                            }}
                            className={`w-full flex items-center justify-between px-4 py-2.5 text-sm border-b border-gray-50 transition-colors ${
                              selected
                                ? 'bg-neutral-100 text-neutral-900'
                                : 'hover:bg-gray-50 text-gray-800'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span>{c.name}</span>
                              <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-none">
                                {t(language, CATEGORY_KEYS[c.category]) || c.category}
                              </span>
                            </div>
                            {selected && (
                              <span className="text-neutral-900 text-xs font-medium">✓ 選択中</span>
                            )}
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t(language, 'dishImageLabel').replace(/（任意）|\s*\(Optional\)/, '')}<Optional /></label>
            {formData.dishImageUrl && (
              <div className="mb-2 relative">
                <img
                  src={formData.dishImageUrl}
                  alt={t(language, 'dishImage')}
                  className="w-full h-48 object-cover rounded-none"
                />
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, dishImageUrl: '' })}
                  className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <label className="cursor-pointer block">
              <input
                type="file"
                accept="image/*"
                onChange={handleDishImageFileUpload}
                className="hidden"
              />
              <div className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#1a1a1a] text-white rounded-none hover:bg-[#000000] transition-colors">
                <Image size={16} />
                {t(language, 'uploadImage')}
              </div>
            </label>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-none hover:bg-gray-50 transition-colors"
            >
              {t(language, 'cancel')}
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-[#1a1a1a] text-white rounded-none hover:bg-[#000000] transition-colors"
            >
              {isEditing ? (language === 'ja' ? '更新する' : 'Update') : t(language, 'add')}
            </button>
          </div>

          {/* 投稿できない理由をここに出す */}
          {formError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
