import * as FileSystem from 'expo-file-system';
import { supabase } from './supabase';
import { compressImage } from '@/utils/image';

export async function uploadMealPhoto(userId: string, uri: string): Promise<string> {
  const compressed = await compressImage(uri);
  const date = new Date().toISOString().split('T')[0];
  const fileName = `${userId}/${date}/${Date.now()}.jpg`;

  const base64 = await FileSystem.readAsStringAsync(compressed, {
    encoding: 'base64',
  });

  const { error } = await supabase.storage
    .from('meal-photos')
    .upload(fileName, decode(base64), {
      contentType: 'image/jpeg',
    });

  if (error) throw error;
  return fileName;
}

export async function uploadInBodyPhoto(userId: string, uri: string): Promise<string> {
  const compressed = await compressImage(uri);
  const date = new Date().toISOString().split('T')[0];
  const fileName = `${userId}/${date}/${Date.now()}.jpg`;

  const base64 = await FileSystem.readAsStringAsync(compressed, {
    encoding: 'base64',
  });

  const { error } = await supabase.storage
    .from('inbody-photos')
    .upload(fileName, decode(base64), {
      contentType: 'image/jpeg',
    });

  if (error) throw error;
  return fileName;
}

export function getMealPhotoUrl(path: string): string {
  const { data } = supabase.storage.from('meal-photos').getPublicUrl(path);
  return data.publicUrl;
}

export function getInBodyPhotoUrl(path: string): string {
  const { data } = supabase.storage.from('inbody-photos').getPublicUrl(path);
  return data.publicUrl;
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}
