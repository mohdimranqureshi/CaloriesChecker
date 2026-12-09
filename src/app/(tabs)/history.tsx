import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius } from '@/constants/theme';
import { getHistory } from '@/services/storage';
import type { HistoryEntry } from '@/types';

const isToday = (timestamp: number) => new Date(timestamp).toDateString() === new Date().toDateString();

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function HistoryScreen() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  useFocusEffect(
    useCallback(() => {
      getHistory().then(setEntries);
    }, []),
  );

  const todayTotal = useMemo(
    () => entries.filter((e) => isToday(e.createdAt)).reduce((sum, e) => sum + e.analysis.totalCalories, 0),
    [entries],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={entries}
        keyExtractor={(entry) => entry.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>History</Text>
            <View style={styles.todayCard}>
              <Text style={styles.todayLabel}>Today</Text>
              <Text style={styles.todayValue}>{todayTotal} kcal</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="nutrition-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No scans yet. Your analyzed meals will appear here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/result', params: { id: item.id } })}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Image source={{ uri: item.imageUri }} style={styles.thumb} />
            <View style={styles.rowInfo}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.analysis.dishName}
              </Text>
              <Text style={styles.rowDate}>{formatDate(item.createdAt)}</Text>
            </View>
            <Text style={styles.rowCalories}>{item.analysis.totalCalories} kcal</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: 20, paddingBottom: 32, flexGrow: 1 },
  header: { marginBottom: 16, gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  todayCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  todayLabel: { color: '#fff', fontSize: 15, fontWeight: '600' },
  todayValue: { color: '#fff', fontSize: 22, fontWeight: '800' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 60 },
  emptyText: { color: colors.textMuted, textAlign: 'center', maxWidth: 260 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    marginBottom: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.border },
  rowInfo: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowDate: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  rowCalories: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
});
