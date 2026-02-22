import { supabase } from './supabase';
import { Profile } from '@/types/database';

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) throw new Error('프로필을 불러오지 못했습니다.');
  return data as Profile | null;
}

export async function updateProfile(
  userId: string,
  updates: {
    display_name: string;
    avatar_emoji: string;
    height_cm: number | null;
    weight_kg: number | null;
    target_body_fat_pct: number | null;
  }
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);

  if (error) throw new Error('프로필 저장에 실패했습니다.');
}
