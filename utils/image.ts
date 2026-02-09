import * as ImageManipulator from 'expo-image-manipulator';
import { Config } from '@/constants/Config';

export async function compressImage(uri: string): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: Config.IMAGE_MAX_WIDTH } }],
    { compress: Config.IMAGE_QUALITY, format: ImageManipulator.SaveFormat.JPEG }
  );
  return result.uri;
}
