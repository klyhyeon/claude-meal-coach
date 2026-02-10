import { useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Rect, Text as SvgText } from 'react-native-svg';
import { Colors } from '@/constants/Colors';
import { InBodyEntry } from '@/types/inbody';
import { formatShortDate } from '@/utils/date';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_WIDTH = SCREEN_WIDTH - 48;

interface Props {
  entries: InBodyEntry[];
}

interface TooltipData {
  x: number;
  y: number;
  value: number;
  index: number;
}

function useTooltip() {
  const [data, setData] = useState<TooltipData | null>(null);

  const toggle = ({ x, y, value, index }: TooltipData) => {
    setData((prev) => (prev?.index === index ? null : { x, y, value, index }));
  };

  const decorator = (suffix: string) => {
    if (!data) return undefined;
    const label = `${data.value}${suffix}`;
    const boxW = label.length * 7.5 + 12;
    return () => (
      <>
        <Rect
          x={data.x - boxW / 2}
          y={data.y - 32}
          width={boxW}
          height={22}
          rx={6}
          fill="rgba(0,0,0,0.78)"
        />
        <SvgText
          x={data.x}
          y={data.y - 17}
          fill="#fff"
          fontSize="12"
          fontWeight="bold"
          textAnchor="middle"
        >
          {label}
        </SvgText>
      </>
    );
  };

  return { data, toggle, decorator };
}

export function InBodyChart({ entries }: Props) {
  const sorted = [...entries].reverse();
  const weightTip = useTooltip();
  const fatTip = useTooltip();

  if (sorted.length < 2) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyText}>기록이 2개 이상이면 차트가 표시돼요</Text>
      </View>
    );
  }

  // 같은 날짜가 중복되면 시간을 붙여서 구분
  const labels = sorted.map((e, i) => {
    const base = formatShortDate(e.measured_date);
    const hasDup = sorted.some(
      (o, j) => j !== i && formatShortDate(o.measured_date) === base
    );
    if (hasDup) {
      const t = new Date(e.created_at);
      return `${base} ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
    }
    return base;
  });

  const weights = sorted.map((e) => e.weight_kg ?? 0);
  const fats = sorted.map((e) => e.body_fat_pct ?? 0);
  const displayLabels =
    labels.length > 6 ? labels.filter((_, i) => i % 2 === 0) : labels;

  const baseChartConfig = {
    backgroundColor: Colors.card,
    backgroundGradientFrom: Colors.card,
    backgroundGradientTo: Colors.card,
    decimalPlaces: 1,
    labelColor: () => Colors.textSecondary,
  };

  return (
    <View style={styles.container}>
      <Text style={styles.chartTitle}>체중 변화</Text>
      <Text style={styles.chartHint}>점을 터치하면 수치를 볼 수 있어요</Text>
      <LineChart
        data={{
          labels: displayLabels,
          datasets: [{ data: weights, color: () => Colors.primary, strokeWidth: 2 }],
        }}
        width={CHART_WIDTH}
        height={180}
        yAxisSuffix="kg"
        chartConfig={{
          ...baseChartConfig,
          color: () => Colors.primary,
          propsForDots: { r: '5', strokeWidth: '2', stroke: Colors.primary },
        }}
        onDataPointClick={weightTip.toggle}
        decorator={weightTip.decorator('kg')}
        bezier
        style={styles.chart}
      />

      {fats.some((f) => f > 0) && (
        <>
          <Text style={styles.chartTitle}>체지방률 변화</Text>
          <LineChart
            data={{
              labels: displayLabels,
              datasets: [{ data: fats, color: () => Colors.warning, strokeWidth: 2 }],
            }}
            width={CHART_WIDTH}
            height={180}
            yAxisSuffix="%"
            chartConfig={{
              ...baseChartConfig,
              color: () => Colors.warning,
              propsForDots: { r: '5', strokeWidth: '2', stroke: Colors.warning },
            }}
            onDataPointClick={fatTip.toggle}
            decorator={fatTip.decorator('%')}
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
    marginBottom: 2,
    marginTop: 12,
  },
  chartHint: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 8,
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
