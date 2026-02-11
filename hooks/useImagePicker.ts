import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

export function useImagePicker() {
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  const MAX_IMAGES = 4;

  const pickFromGallery = async () => {
    const remaining = MAX_IMAGES - selectedImages.length;
    if (remaining <= 0) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: remaining,
    });

    if (!result.canceled) {
      const uris = result.assets.map((a) => a.uri);
      setSelectedImages((prev) => [...prev, ...uris].slice(0, MAX_IMAGES));
    }
  };

  const pickFromCamera = async () => {
    if (selectedImages.length >= MAX_IMAGES) return;

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return;

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (!result.canceled) {
      setSelectedImages((prev) => [...prev, result.assets[0].uri].slice(0, MAX_IMAGES));
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const clearImages = () => setSelectedImages([]);

  return { selectedImages, pickFromGallery, pickFromCamera, removeImage, clearImages };
}
