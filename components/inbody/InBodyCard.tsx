import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native';
import { Colors } from '@/constants/Colors';
import { InBodyEntry } from '@/types/inbody';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';

interface Props {
  entry: InBodyEntry;
  onDelete?: (id: string) => void;
}

function Metric({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  if (value == null) return null;
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}{unit}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export function InBodyCard({ entry, onDelete }: Props) {
  const localDate = new Date(entry.created_at);
  const dateStr = format(localDate, 'M월 d일 (EEEE)', { locale: ko });
  const timeStr = format(localDate, 'HH:mm');

  const handleDelete = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('이 기록을 삭제할까요?')) {
        onDelete?.(entry.id);
      }
    } else {
      Alert.alert('삭제', '이 기록을 삭제할까요?', [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => onDelete?.(entry.id) },
      ]);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.date}>{dateStr}</Text>
          <Text style={styles.time}>{timeStr}</Text>
        </View>
        {onDelete && (
          <TouchableOpacity onPress={handleDelete}>
            <Text style={styles.deleteText}>삭제</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.metricsRow}>
        <Metric label="체중" value={entry.weight_kg} unit="kg" />
        <Metric label="골격근량" value={entry.muscle_mass_kg} unit="kg" />
        <Metric label="체지방률" value={entry.body_fat_pct} unit="%" />
        <Metric label="BMI" value={entry.bmi} unit="" />
        <Metric label="기초대사량" value={entry.basal_metabolic_rate} unit="kcal" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  date: {
    fontSize: 15,
    fontFamily: 'NotoSansKR_600SemiBold',
    color: Colors.text,
  },
  time: {
    fontSize: 12,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
    marginTop: 1,
  },
  deleteText: {
    fontSize: 13,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.error,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metric: {
    alignItems: 'center',
    minWidth: 60,
  },
  metricValue: {
    fontSize: 16,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
  },
  metricLabel: {
    fontSize: 11,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
    marginTop: 2,
  },
});
