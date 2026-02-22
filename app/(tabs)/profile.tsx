import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/hooks/useAuth';
import * as profileService from '@/services/profile';
import { Profile } from '@/types/database';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('😊');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [targetBodyFat, setTargetBodyFat] = useState('');

  useEffect(() => {
    if (!user) return;
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      const data = await profileService.getProfile(user!.id);
      if (data) {
        setProfile(data);
        setDisplayName(data.display_name);
        setAvatarEmoji(data.avatar_emoji || '😊');
        setHeight(data.height_cm?.toString() || '');
        setWeight(data.weight_kg?.toString() || '');
        setTargetBodyFat(data.target_body_fat_pct?.toString() || '');
      }
    } catch (e) {
      console.error('Failed to load profile:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await profileService.updateProfile(user.id, {
        display_name: displayName || '사용자',
        avatar_emoji: avatarEmoji,
        height_cm: parseFloat(height) || null,
        weight_kg: parseFloat(weight) || null,
        target_body_fat_pct: parseFloat(targetBodyFat) || null,
      });
      Alert.alert('완료', '프로필이 저장되었습니다.');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : '저장에 실패했습니다.';
      Alert.alert('오류', message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('정말 로그아웃할까요?')) {
        signOut();
      }
    } else {
      Alert.alert('로그아웃', '정말 로그아웃할까요?', [
        { text: '취소', style: 'cancel' },
        { text: '로그아웃', style: 'destructive', onPress: signOut },
      ]);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>프로필</Text>
      </View>

      <View style={styles.content}>
        {/* Avatar card */}
        <View style={styles.avatarCard}>
          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => setShowEmojiPicker(true)}
            activeOpacity={0.8}
          >
            <View style={styles.avatarCircle}>
              <Text style={styles.avatar}>{avatarEmoji}</Text>
            </View>
            <View style={styles.avatarEditBadge}>
              <Ionicons name="pencil" size={12} color={Colors.primary} />
            </View>
          </TouchableOpacity>
          <Text style={styles.displayNameText}>{displayName || '사용자'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        {/* Emoji Picker Modal */}
        <EmojiPicker
          visible={showEmojiPicker}
          selected={avatarEmoji}
          onSelect={(emoji) => { setAvatarEmoji(emoji); setShowEmojiPicker(false); }}
          onClose={() => setShowEmojiPicker(false)}
        />

        {/* Info card */}
        <View style={styles.formCard}>
          <Text style={styles.sectionLabel}>기본 정보</Text>

          <View style={styles.field}>
            <Text style={styles.label}>닉네임</Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="닉네임"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldHalf}>
              <Text style={styles.label}>키 (cm)</Text>
              <TextInput
                style={styles.input}
                value={height}
                onChangeText={setHeight}
                keyboardType="decimal-pad"
                placeholder="170.5"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
            <View style={styles.fieldHalf}>
              <Text style={styles.label}>몸무게 (kg)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
                placeholder="70.5"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>목표 체지방률 (%)</Text>
            <TextInput
              style={styles.input}
              value={targetBodyFat}
              onChangeText={setTargetBodyFat}
              keyboardType="decimal-pad"
              placeholder="15.0"
              placeholderTextColor={Colors.textMuted}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveText}>저장</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleSignOut}
          activeOpacity={0.6}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.logoutText}>로그아웃</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const EMOJI_OPTIONS = [
  '😊', '😎', '🤗', '😄', '🥰', '🤓', '😏', '🙂',
  '💪', '🏋️', '🧘', '🏃', '🚴', '⚽', '🎾', '🏊',
  '🥗', '🍎', '🥑', '🍕', '🍣', '🥩', '🍗', '🥕',
  '🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🦁', '🐸',
  '🌟', '🔥', '💎', '🎯', '🚀', '🌈', '🎵', '🌸',
];

function EmojiPicker({
  visible,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={styles.emojiModalBackdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.emojiModalContent}>
          <Text style={styles.emojiModalTitle}>이모지 선택</Text>
          <ScrollView contentContainerStyle={styles.emojiGrid}>
            {EMOJI_OPTIONS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={[
                  styles.emojiOption,
                  emoji === selected && styles.emojiOptionSelected,
                ]}
                onPress={() => onSelect(emoji)}
              >
                <Text style={styles.emojiOptionText}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.headerBackground,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'NotoSansKR_600SemiBold',
    color: Colors.headerText,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  avatarCard: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginBottom: 16,
    ...Colors.shadow.light,
  },
  avatarButton: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatar: {
    fontSize: 44,
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    ...Colors.shadow.light,
  },
  displayNameText: {
    fontSize: 20,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
  },
  formCard: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    ...Colors.shadow.light,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: 'NotoSansKR_600SemiBold',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  field: {
    marginBottom: 14,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  fieldHalf: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontFamily: 'NotoSansKR_500Medium',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.inputFieldBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.text,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
    ...Colors.shadow.light,
  },
  disabled: {
    opacity: 0.6,
  },
  saveText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'NotoSansKR_600SemiBold',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  logoutText: {
    color: Colors.error,
    fontSize: 15,
    fontFamily: 'NotoSansKR_500Medium',
  },
  emojiModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiModalContent: {
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 24,
    width: '80%',
    maxHeight: '60%',
    ...Colors.shadow.medium,
  },
  emojiModalTitle: {
    fontSize: 17,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  emojiOption: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  emojiOptionSelected: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  emojiOptionText: {
    fontSize: 28,
  },
});
