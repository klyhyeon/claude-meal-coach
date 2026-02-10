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

  const FileSystem = await import('expo-file-system');
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return decode(base64);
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

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}
