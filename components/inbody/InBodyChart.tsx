import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Colors } from '@/constants/Colors';
import { InBodyEntry } from '@/types/inbody';
import { formatShortDate } from '@/utils/date';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface Props {
  entries: InBodyEntry[];
}

export function InBodyChart({ entries }: Props) {
  // entries를 날짜 오름차순으로 정렬
  const sorted = [...entries].reverse();

  if (sorted.length < 2) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyText}>기록이 2개 이상이면 차트가 표시돼요</Text>
      </View>
    );
  }

  const labels = sorted.map((e) => formatShortDate(e.measured_date));
  const weights = sorted.map((e) => e.weight_kg ?? 0);
  const fats = sorted.map((e) => e.body_fat_pct ?? 0);

  return (
    <View style={styles.container}>
      <Text style={styles.chartTitle}>체중 변화</Text>
      <LineChart
        data={{
          labels: labels.length > 6 ? labels.filter((_, i) => i % 2 === 0) : labels,
          datasets: [{ data: weights, color: () => Colors.primary, strokeWidth: 2 }],
        }}
        width={SCREEN_WIDTH - 48}
        height={180}
        yAxisSuffix="kg"
        chartConfig={{
          backgroundColor: Colors.card,
          backgroundGradientFrom: Colors.card,
          backgroundGradientTo: Colors.card,
          decimalPlaces: 1,
          color: () => Colors.primary,
          labelColor: () => Colors.textSecondary,
          propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.primary },
        }}
        bezier
        style={styles.chart}
      />

      {fats.some((f) => f > 0) && (
        <>
          <Text style={styles.chartTitle}>체지방률 변화</Text>
          <LineChart
            data={{
              labels: labels.length > 6 ? labels.filter((_, i) => i % 2 === 0) : labels,
              datasets: [{ data: fats, color: () => Colors.warning, strokeWidth: 2 }],
            }}
            width={SCREEN_WIDTH - 48}
            height={180}
            yAxisSuffix="%"
            chartConfig={{
              backgroundColor: Colors.card,
              backgroundGradientFrom: Colors.card,
              backgroundGradientTo: Colors.card,
              decimalPlaces: 1,
              color: () => Colors.warning,
              labelColor: () => Colors.textSecondary,
              propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.warning },
            }}
            bezier
            style={styles.chart}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
    marginTop: 12,
  },
  chart: {
    borderRadius: 12,
  },
  emptyChart: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
});
