import { Platform } from 'react-native';
import { supabase } from './supabase';
import { compressImage } from '@/utils/image';

async function uriToBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    const arrayBuffer = await blob.arrayBuffer();
    return new Uint8Array(arrayBuffer);
  }

  const { File } = await import('expo-file-system');
  const file = new File(uri);
  return await file.bytes();
}

export async function uploadMealPhoto(userId: string, uri: string): Promise<string> {
  const compressed = await compressImage(uri);
  const date = new Date().toISOString().split('T')[0];
  const fileName = `${userId}/${date}/${Date.now()}.jpg`;

  const bytes = await uriToBytes(compressed);

  const { error } = await supabase.storage
    .from('meal-photos')
    .upload(fileName, bytes, {
      contentType: 'image/jpeg',
    });

  if (error) throw new Error('사진 업로드에 실패했습니다. 네트워크 연결을 확인해주세요.');
  return fileName;
}

export async function uploadInBodyPhoto(userId: string, uri: string): Promise<string> {
  const compressed = await compressImage(uri);
  const date = new Date().toISOString().split('T')[0];
  const fileName = `${userId}/${date}/${Date.now()}.jpg`;

  const bytes = await uriToBytes(compressed);

  const { error } = await supabase.storage
    .from('inbody-photos')
    .upload(fileName, bytes, {
      contentType: 'image/jpeg',
    });

  if (error) throw new Error('사진 업로드에 실패했습니다. 네트워크 연결을 확인해주세요.');
  return fileName;
}

export async function getMealPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('meal-photos')
    .createSignedUrl(path, 3600);
  if (error || !data) throw error;
  return data.signedUrl;
}

export async function getInBodyPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('inbody-photos')
    .createSignedUrl(path, 3600);
  if (error || !data) throw error;
  return data.signedUrl;
}

