import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import { Colors } from '@/constants/Colors';

interface Props {
  onSubmit: (data: {
    measured_date: string;
    weight_kg?: number;
    muscle_mass_kg?: number;
    body_fat_pct?: number;
    bmi?: number;
    basal_metabolic_rate?: number;
  }) => void;
  onCancel: () => void;
  loading?: boolean;
}

export function InBodyForm({ onSubmit, onCancel, loading }: Props) {
  const [weight, setWeight] = useState('');
  const [muscle, setMuscle] = useState('');
  const [fat, setFat] = useState('');
  const [bmi, setBmi] = useState('');
  const [bmr, setBmr] = useState('');

  const handleSubmit = () => {
    if (!weight) {
      Alert.alert('알림', '체중은 필수 입력입니다.');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    onSubmit({
      measured_date: today,
      weight_kg: parseFloat(weight) || undefined,
      muscle_mass_kg: parseFloat(muscle) || undefined,
      body_fat_pct: parseFloat(fat) || undefined,
      bmi: parseFloat(bmi) || undefined,
      basal_metabolic_rate: parseInt(bmr) || undefined,
    });
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>새 인바디 기록</Text>

      <View style={styles.field}>
        <Text style={styles.label}>체중 (kg) *</Text>
        <TextInput
          style={styles.input}
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          placeholder="70.5"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>골격근량 (kg)</Text>
        <TextInput
          style={styles.input}
          value={muscle}
          onChangeText={setMuscle}
          keyboardType="decimal-pad"
          placeholder="30.2"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>체지방률 (%)</Text>
        <TextInput
          style={styles.input}
          value={fat}
          onChangeText={setFat}
          keyboardType="decimal-pad"
          placeholder="18.5"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>BMI</Text>
        <TextInput
          style={styles.input}
          value={bmi}
          onChangeText={setBmi}
          keyboardType="decimal-pad"
          placeholder="22.1"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>기초대사량 (kcal)</Text>
        <TextInput
          style={styles.input}
          value={bmr}
          onChangeText={setBmr}
          keyboardType="number-pad"
          placeholder="1550"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>취소</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.disabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          <Text style={styles.submitText}>저장</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    margin: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 20,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.text,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#F0F0F0',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 15,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  submitText: {
    fontSize: 15,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
