import { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/hooks/useAuth';
import { useInBody } from '@/hooks/useInBody';
import { InBodyCard } from '@/components/inbody/InBodyCard';
import { InBodyChart } from '@/components/inbody/InBodyChart';
import { InBodyForm } from '@/components/inbody/InBodyForm';

export default function InBodyScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { entries: rawEntries, loading, analyzing, addEntry, deleteEntry } = useInBody(user?.id);
  // 리스트: 오래된 순 → 최신순 (차트와 동일한 순서)
  const listEntries = [...rawEntries].reverse();
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (data: Parameters<typeof addEntry>[0]) => {
    setSubmitting(true);
    try {
      await addEntry(data);
      setShowForm(false);
    } catch (e: any) {
      Alert.alert('오류', e.message || '저장에 실패했습니다.');
    } finally {
      setSubmitting(false);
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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>인바디 기록</Text>
        <TouchableOpacity onPress={() => setShowForm(!showForm)}>
          <FontAwesome
            name={showForm ? 'times' : 'plus'}
            size={20}
            color={Colors.headerText}
          />
        </TouchableOpacity>
      </View>

      {/* AI 분석 중 배너 */}
      {analyzing && (
        <View style={styles.analyzingBanner}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.analyzingText}>AI 코치가 인바디를 분석하고 있어요...</Text>
        </View>
      )}

      {showForm ? (
        <InBodyForm
          onSubmit={handleSubmit}
          onCancel={() => setShowForm(false)}
          loading={submitting}
        />
      ) : (
        <FlatList
          data={listEntries}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={<InBodyChart entries={rawEntries} />}
          renderItem={({ item }) => (
            <InBodyCard entry={item} onDelete={deleteEntry} />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📊</Text>
              <Text style={styles.emptyTitle}>아직 기록이 없어요</Text>
              <Text style={styles.emptyText}>
                오른쪽 상단 + 버튼으로{'\n'}인바디 기록을 추가해보세요
              </Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.headerBackground,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'NotoSansKR_600SemiBold',
    color: Colors.headerText,
  },
  listContent: {
    paddingBottom: 24,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'NotoSansKR_600SemiBold',
    color: Colors.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  analyzingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight + '15',
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
  },
  analyzingText: {
    fontSize: 13,
    fontFamily: 'NotoSansKR_500Medium',
    color: Colors.primary,
  },
});
