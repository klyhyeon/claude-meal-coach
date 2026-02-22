import { useState, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Text,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { useImagePicker } from '@/hooks/useImagePicker';

interface Props {
  onSend: (text: string, images: string[]) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: Props) {
  const [text, setText] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const { selectedImages, pickFromGallery, pickFromCamera, removeImage, clearImages } = useImagePicker();
  const inputRef = useRef<TextInput>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed && selectedImages.length === 0) return;

    onSend(trimmed, selectedImages);
    setText('');
    clearImages();
  };

  const handleAttach = () => {
    if (Platform.OS === 'web') {
      // 웹에서는 바로 갤러리(파일 선택) 열기
      pickFromGallery();
    } else {
      Alert.alert('사진 추가', '어디서 가져올까요?', [
        { text: '카메라', onPress: pickFromCamera },
        { text: '앨범', onPress: pickFromGallery },
        { text: '취소', style: 'cancel' },
      ]);
    }
  };

  const hasContent = text.trim().length > 0 || selectedImages.length > 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={styles.container}>
        {/* Selected images preview */}
        {selectedImages.length > 0 && (
          <ScrollView horizontal style={styles.imagePreview} showsHorizontalScrollIndicator={false}>
            {selectedImages.map((uri, i) => (
              <View key={i} style={styles.previewImageContainer}>
                <Image source={{ uri }} style={styles.previewImage} />
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeImage(i)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={22} color={Colors.error} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TouchableOpacity
            onPress={handleAttach}
            style={styles.attachButton}
            disabled={disabled}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.6}
          >
            <Ionicons
              name="add-circle"
              size={28}
              color={disabled ? Colors.textMuted : Colors.primary}
            />
          </TouchableOpacity>

          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={text}
            onChangeText={setText}
            placeholder="오늘 뭘 드셨나요?"
            placeholderTextColor={Colors.textMuted}
            multiline
            maxLength={1000}
            editable={!disabled}
            onKeyPress={(e) => {
              if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !(e.nativeEvent as unknown as KeyboardEvent).shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <TouchableOpacity
            onPress={handleSend}
            style={[styles.sendButton, hasContent && !disabled && styles.sendButtonActive]}
            disabled={!hasContent || disabled}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.7}
          >
            <Ionicons
              name="arrow-up"
              size={18}
              color={hasContent && !disabled ? '#FFFFFF' : Colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.inputBackground,
    borderTopWidth: 1,
    borderTopColor: Colors.inputBorder,
    ...Colors.shadow.light,
  },
  imagePreview: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  previewImageContainer: {
    marginRight: 8,
    position: 'relative',
  },
  previewImage: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  attachButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: Colors.inputFieldBg,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.text,
    maxHeight: 100,
    lineHeight: 20,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.divider,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  sendButtonActive: {
    backgroundColor: Colors.primary,
    ...Colors.shadow.light,
  },
});
