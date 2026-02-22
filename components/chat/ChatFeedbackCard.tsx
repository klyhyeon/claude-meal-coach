import { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { AiFeedback } from '@/types/chat';

interface Props {
  feedback: AiFeedback;
}

function getScoreColor(score: number): string {
  if (score >= 7) return Colors.score.high;
  if (score >= 4) return Colors.score.medium;
  return Colors.score.low;
}

function getScoreEmoji(score: number): string {
  if (score >= 8) return '🎉';
  if (score >= 6) return '👍';
  if (score >= 4) return '💪';
  return '📝';
}

function NutritionBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <View style={barStyles.row}>
      <Text style={barStyles.label}>{label}</Text>
      <View style={barStyles.track}>
        <View style={[barStyles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={barStyles.value}>{value}g</Text>
    </View>
  );
}

export const ChatFeedbackCard = memo(function ChatFeedbackCard({ feedback }: Props) {
  const { nutrition } = feedback;
  const scoreColor = getScoreColor(feedback.score);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBg}>
            <Ionicons name="nutrition" size={16} color={Colors.primary} />
          </View>
          <Text style={styles.headerTitle}>식단 분석</Text>
        </View>
        <View style={[styles.scoreBadge, { backgroundColor: scoreColor + '14' }]}>
          <Text style={styles.scoreEmoji}>{getScoreEmoji(feedback.score)}</Text>
          <Text style={[styles.scoreText, { color: scoreColor }]}>{feedback.score}/10</Text>
        </View>
      </View>

      {/* Coach message */}
      <Text style={styles.message}>{feedback.message}</Text>

      {/* Calories */}
      <View style={styles.calorieRow}>
        <View style={styles.calorieLeft}>
          <Ionicons name="flame" size={16} color={Colors.accent} />
          <Text style={styles.calorieLabel}>예상 칼로리</Text>
        </View>
        <Text style={styles.calorieValue}>~{feedback.estimated_calories}kcal</Text>
      </View>

      {/* Nutrition bars */}
      <View style={styles.nutritionSection}>
        <NutritionBar label="탄수화물" value={nutrition.carbs_g} max={300} color={Colors.nutrition.carbs} />
        <NutritionBar label="단백질" value={nutrition.protein_g} max={150} color={Colors.nutrition.protein} />
        <NutritionBar label="지방" value={nutrition.fat_g} max={80} color={Colors.nutrition.fat} />
        <NutritionBar label="식이섬유" value={nutrition.fiber_g} max={30} color={Colors.nutrition.fiber} />
      </View>

      {/* Strengths & Improvements */}
      {feedback.strengths.length > 0 && (
        <View style={styles.section}>
          {feedback.strengths.map((s, i) => (
            <View key={i} style={styles.pointRow}>
              <View style={styles.pointIconBg}>
                <Ionicons name="checkmark" size={12} color={Colors.success} />
              </View>
              <Text style={styles.pointText}>{s}</Text>
            </View>
          ))}
        </View>
      )}
      {feedback.suggestions.length > 0 && (
        <View style={styles.section}>
          {feedback.suggestions.map((s, i) => (
            <View key={i} style={styles.pointRow}>
              <View style={[styles.pointIconBg, { backgroundColor: Colors.warningSoft }]}>
                <Ionicons name="bulb" size={12} color={Colors.warning} />
              </View>
              <Text style={styles.pointText}>{s}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Identified foods */}
      {feedback.identified_foods.length > 0 && (
        <View style={styles.foodsRow}>
          {feedback.identified_foods.map((f, i) => (
            <View key={i} style={styles.foodTag}>
              <Text style={styles.foodTagText}>{f}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    width: '100%',
    ...Colors.shadow.light,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBg: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  scoreEmoji: {
    fontSize: 14,
  },
  scoreText: {
    fontSize: 14,
    fontFamily: 'NotoSansKR_700Bold',
  },
  message: {
    fontSize: 14,
    fontFamily: 'NotoSansKR_400Regular',
    lineHeight: 21,
    color: Colors.text,
    marginBottom: 14,
  },
  calorieRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.accentSoft,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  calorieLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calorieLabel: {
    fontSize: 13,
    fontFamily: 'NotoSansKR_500Medium',
    color: Colors.textSecondary,
  },
  calorieValue: {
    fontSize: 18,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
  },
  nutritionSection: {
    marginTop: 14,
    marginBottom: 4,
  },
  section: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 8,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  pointIconBg: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.successSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 0,
  },
  pointText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'NotoSansKR_400Regular',
    lineHeight: 20,
    color: Colors.text,
  },
  foodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 6,
  },
  foodTag: {
    backgroundColor: Colors.primarySoft,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  foodTagText: {
    fontSize: 12,
    fontFamily: 'NotoSansKR_500Medium',
    color: Colors.primaryDark,
  },
});

const barStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    width: 56,
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: 'NotoSansKR_500Medium',
  },
  track: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.divider,
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  value: {
    width: 40,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'right',
    fontFamily: 'NotoSansKR_500Medium',
  },
});
