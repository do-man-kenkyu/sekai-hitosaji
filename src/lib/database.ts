import { splitDishes } from '../app/utils/dishes';
import { supabase } from './supabase';
import type { Condiment, TasteProfile, User } from '../app/types';
import { normalizeTaste } from '../app/utils/taste';
import { calculateAge } from '../app/utils/age';

// ===== ユーザー =====

// 管理者専用。profile_private・profile_admin_only は RLS で本人（後者は管理者のみ）が閲覧可能。
export async function fetchAllUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, profile_private(birthdate, gender, prefecture, city), profile_admin_only(full_name)');
  if (error) throw error;
  return (data ?? []).map((row: any) => {
    const priv = Array.isArray(row.profile_private) ? row.profile_private[0] : row.profile_private;
    const adminOnly = Array.isArray(row.profile_admin_only) ? row.profile_admin_only[0] : row.profile_admin_only;
    return {
      id: row.id,
      nickname: row.nickname,
      email: '',
      fullName: adminOnly?.full_name ?? undefined,
      birthdate: priv?.birthdate ?? undefined,
      age: calculateAge(priv?.birthdate),
      prefecture: priv?.prefecture ?? '',
      city: priv?.city ?? '',
      gender: (priv?.gender ?? '回答しない') as User['gender'],
      tasteBadges: (row.taste_badges ?? []) as User['tasteBadges'],
    };
  });
}

// ===== 調味料 =====

function rowToCondiment(row: any): Condiment {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    origin: row.origin,
    // 以前の投稿には「刺身、煮物」と1つにまとめて保存されたものがあるので、ここで分ける
    recommendedDishes: splitDishes(row.recommended_dishes ?? []),
    pairingCondiments: row.pairing_condiments ?? [],
    repeatRating: row.repeat_rating,
    purchaseLocation: row.purchase_location,
    purchaseRegion: row.purchase_region ?? '',
    // 以前の投稿は「辛み」が無い・0 の項目がある。表示用に 1〜5 にそろえる
    tasteProfile: normalizeTaste(row.taste_profile),
    imageUrl: row.image_url,
    postedBy: {
      userId: row.user_id,
      nickname: row.profiles?.nickname ?? '不明',
      tasteBadges: row.profiles?.taste_badges ?? [],
    },
    createdAt: row.created_at,
  };
}

export async function fetchCondiments(): Promise<Condiment[]> {
  const { data, error } = await supabase
    .from('condiments')
    .select('*, profiles(nickname, taste_badges)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToCondiment);
}

export async function insertCondiment(
  condiment: Omit<Condiment, 'id' | 'createdAt' | 'postedBy'>,
  userId: string
): Promise<Condiment> {
  const { data, error } = await supabase
    .from('condiments')
    .insert({
      name: condiment.name,
      category: condiment.category,
      description: condiment.description,
      origin: condiment.origin,
      recommended_dishes: condiment.recommendedDishes,
      pairing_condiments: condiment.pairingCondiments ?? [],
      repeat_rating: condiment.repeatRating,
      purchase_location: condiment.purchaseLocation,
      purchase_region: condiment.purchaseRegion?.trim() || null,
      taste_profile: condiment.tasteProfile as any,
      image_url: condiment.imageUrl,
      user_id: userId,
    })
    .select('*, profiles(nickname, taste_badges)')
    .single();
  if (error) throw error;
  return rowToCondiment(data);
}

export async function updateCondiment(
  id: string,
  condiment: Omit<Condiment, 'id' | 'createdAt' | 'postedBy'>
): Promise<Condiment> {
  const { data, error } = await supabase
    .from('condiments')
    .update({
      name: condiment.name,
      category: condiment.category,
      description: condiment.description,
      origin: condiment.origin,
      recommended_dishes: condiment.recommendedDishes,
      pairing_condiments: condiment.pairingCondiments ?? [],
      repeat_rating: condiment.repeatRating,
      purchase_location: condiment.purchaseLocation,
      purchase_region: condiment.purchaseRegion?.trim() || null,
      taste_profile: condiment.tasteProfile as any,
      image_url: condiment.imageUrl,
    })
    .eq('id', id)
    .select('*, profiles(nickname, taste_badges)')
    .single();
  if (error) throw error;
  return rowToCondiment(data);
}

export async function deleteCondiment(id: string) {
  const { error } = await supabase.from('condiments').delete().eq('id', id);
  if (error) throw error;
}

// ===== いいね =====

export async function fetchLikedIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('likes')
    .select('condiment_id')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.condiment_id);
}

export async function toggleLike(userId: string, condimentId: string, liked: boolean) {
  if (liked) {
    const { error } = await supabase.from('likes').delete()
      .eq('user_id', userId).eq('condiment_id', condimentId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('likes').insert({ user_id: userId, condiment_id: condimentId });
    if (error) throw error;
  }
}

export async function fetchLikeCount(condimentId: string): Promise<number> {
  const { count, error } = await supabase
    .from('likes')
    .select('*', { count: 'exact', head: true })
    .eq('condiment_id', condimentId);
  if (error) throw error;
  return count ?? 0;
}

// ===== ブックマーク =====

export async function fetchBookmarkedIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('condiment_id')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.condiment_id);
}

export async function toggleBookmark(userId: string, condimentId: string, bookmarked: boolean) {
  if (bookmarked) {
    const { error } = await supabase.from('bookmarks').delete()
      .eq('user_id', userId).eq('condiment_id', condimentId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('bookmarks').insert({ user_id: userId, condiment_id: condimentId });
    if (error) throw error;
  }
}

export async function fetchAllLikeCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from('likes')
    .select('condiment_id');
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    counts[row.condiment_id] = (counts[row.condiment_id] ?? 0) + 1;
  }
  return counts;
}
