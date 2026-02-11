import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Text as SvgText, Rect, G } from 'react-native-svg';
import { Colors } from '@/constants/Colors';
import { InBodyEntry } from '@/types/inbody';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_WIDTH = SCREEN_WIDTH - 48;

interface Props {
  entries: InBodyEntry[];
}

export function InBodyChart({ entries }: Props) {
  const sorted = [...entries].reverse();

  if (sorted.length < 2) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyText}>기록이 2개 이상이면 차트가 표시돼요</Text>
      </View>
    );
  }

  // created_at(UTC)를 로컬 시간으로 변환하여 라벨 생성
  const labels = sorted.map((e, i) => {
    const local = new Date(e.created_at);
    const base = `${local.getMonth() + 1}/${local.getDate()}`;
    const hasDup = sorted.some(
      (o, j) => j !== i && (() => {
        const ol = new Date(o.created_at);
        return `${ol.getMonth() + 1}/${ol.getDate()}` === base;
      })()
    );
    if (hasDup) {
      return `${base} ${local.getHours()}:${String(local.getMinutes()).padStart(2, '0')}`;
    }
    return base;
  });

  const weights = sorted.map((e) => e.weight_kg ?? 0);
  const fats = sorted.map((e) => e.body_fat_pct ?? 0);

  // 라벨이 잘리지 않도록 y축 상단 여백 확보 (투명 데이터셋으로 max 값 확장)
  const weightMax = Math.max(...weights);
  const weightPadded = weightMax + (weightMax - Math.min(...weights)) * 0.25 || weightMax + 2;
  const fatMax = Math.max(...fats);
  const fatPadded = fatMax + (fatMax - Math.min(...fats)) * 0.25 || fatMax + 2;
  const displayLabels =
    labels.length > 6 ? labels.map((l, i) => (i % 2 === 0 ? l : '')) : labels;

  const baseChartConfig = {
    backgroundColor: Colors.card,
    backgroundGradientFrom: Colors.card,
    backgroundGradientTo: Colors.card,
    decimalPlaces: 1,
    labelColor: () => Colors.textSecondary,
  };

  const renderDotLabel = (suffix: string) =>
    ({ x, y, index, indexData }: { x: number; y: number; index: number; indexData: number }) => {
      const label = `${indexData}${suffix}`;
      const labelWidth = label.length * 7 + 10;
      const labelHeight = 18;
      const labelY = y - 26;
      return (
        <G key={`dot-${index}`}>
          <Rect
            x={x - labelWidth / 2}
            y={labelY}
            width={labelWidth}
            height={labelHeight}
            rx={4}
            ry={4}
            fill="#222"
          />
          <SvgText
            x={x}
            y={labelY + 13}
            fill="#fff"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            {label}
          </SvgText>
        </G>
      );
    };

  return (
    <View style={styles.container}>
      <Text style={styles.chartTitle}>체중 변화</Text>
      <LineChart
        data={{
          labels: displayLabels,
          datasets: [
            { data: weights, color: () => Colors.primary, strokeWidth: 2 },
            { data: [weightPadded], withDots: false, color: () => 'transparent', strokeWidth: 0 },
          ],
        }}
        width={CHART_WIDTH}
        height={220}
        yAxisSuffix="kg"
        chartConfig={{
          ...baseChartConfig,
          color: () => Colors.primary,
          propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.primary },
        }}
        renderDotContent={renderDotLabel('kg')}
        bezier
        style={styles.chart}
      />

      {fats.some((f) => f > 0) && (
        <>
          <Text style={styles.chartTitle}>체지방률 변화</Text>
          <LineChart
            data={{
              labels: displayLabels,
              datasets: [
                { data: fats, color: () => Colors.warning, strokeWidth: 2 },
                { data: [fatPadded], withDots: false, color: () => 'transparent', strokeWidth: 0 },
              ],
            }}
            width={CHART_WIDTH}
            height={220}
            yAxisSuffix="%"
            chartConfig={{
              ...baseChartConfig,
              color: () => Colors.warning,
              propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.warning },
            }}
            renderDotContent={renderDotLabel('%')}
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
    fontFamily: 'NotoSansKR_600SemiBold',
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
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
  },
});
