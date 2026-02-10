import { supabase } from './supabase';
import { InBodyEntry } from '@/types/inbody';

export async function getInBodyEntries(userId: string): Promise<InBodyEntry[]> {
  const { data, error } = await supabase
    .from('inbody_entries')
    .select('*')
    .eq('user_id', userId)
    .order('measured_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as InBodyEntry[];
}

export async function addInBodyEntry(
  userId: string,
  entry: {
    measured_date: string;
    weight_kg?: number;
    muscle_mass_kg?: number;
    body_fat_pct?: number;
    bmi?: number;
    basal_metabolic_rate?: number;
    photo_url?: string;
  }
): Promise<InBodyEntry> {
  const { data, error } = await supabase
    .from('inbody_entries')
    .insert({ user_id: userId, ...entry })
    .select()
    .single();

  if (error) throw error;
  return data as InBodyEntry;
}

export async function deleteInBodyEntry(id: string): Promise<void> {
  const { error } = await supabase
    .from('inbody_entries')
    .delete()
    .eq('id', id);

  if (error) throw error;
}
