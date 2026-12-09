import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/constants/theme';
import type { Analysis, FoodItem } from '@/types';

const CONFIDENCE_LABEL = { low: 'Low confidence', medium: 'Medium confidence', high: 'High confidence' } as const;

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macro}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.macroValue}>{value} g</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

function ItemRow({ item }: { item: FoodItem }) {
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemMeta}>
          {item.portion} · P {item.protein}g · C {item.carbs}g · F {item.fat}g
        </Text>
      </View>
      <Text style={styles.itemCalories}>{item.calories} kcal</Text>
    </View>
  );
}

export function NutritionSummary({ analysis }: { analysis: Analysis }) {
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.dish}>{analysis.dishName}</Text>
        <Text style={styles.calories}>{analysis.totalCalories}</Text>
        <Text style={styles.caloriesUnit}>estimated kcal</Text>
        <View style={styles.macros}>
          <Macro label="Protein" value={analysis.totalProtein} color={colors.protein} />
          <Macro label="Carbs" value={analysis.totalCarbs} color={colors.carbs} />
          <Macro label="Fat" value={analysis.totalFat} color={colors.fat} />
        </View>
        <View style={styles.confidence}>
          <Ionicons name="analytics-outline" size={14} color={colors.primaryDark} />
          <Text style={styles.confidenceText}>{CONFIDENCE_LABEL[analysis.confidence]}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Breakdown</Text>
      <View style={styles.card}>
        {analysis.items.map((item, index) => (
          <View key={`${item.name}-${index}`}>
            {index > 0 && <View style={styles.divider} />}
            <ItemRow item={item} />
          </View>
        ))}
      </View>

      {analysis.notes ? <Text style={styles.notes}>{analysis.notes}</Text> : null}
      <Text style={styles.disclaimer}>
        Values are AI estimates and may differ from the real meal. Not medical or dietary advice.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dish: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  calories: { fontSize: 56, fontWeight: '800', color: colors.primaryDark, textAlign: 'center', marginTop: 8 },
  caloriesUnit: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  macros: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 16 },
  macro: { alignItems: 'center', gap: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroValue: { fontSize: 16, fontWeight: '700', color: colors.text },
  macroLabel: { fontSize: 12, color: colors.textMuted },
  confidence: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    marginTop: 16,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  confidenceText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.text },
  itemMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  itemCalories: { fontSize: 15, fontWeight: '700', color: colors.text },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  notes: { fontSize: 13, color: colors.textMuted, marginTop: 12, fontStyle: 'italic' },
  disclaimer: { fontSize: 12, color: colors.textMuted, marginTop: 12, textAlign: 'center' },
});
