import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NutritionSummary } from '@/components/NutritionSummary';
import { colors, radius } from '@/constants/theme';
import { confirmAction } from '@/services/dialog';
import { deleteHistoryEntry, getHistoryEntry } from '@/services/storage';
import type { HistoryEntry } from '@/types';

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<HistoryEntry | null | undefined>(undefined);

  useEffect(() => {
    getHistoryEntry(id).then((found) => setEntry(found ?? null));
  }, [id]);

  const confirmDelete = () =>
    confirmAction('Delete this scan?', 'It will be removed from your history.', 'Delete', async () => {
      await deleteHistoryEntry(id);
      router.back();
    });

  if (entry === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (entry === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.missing}>This scan could not be found.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Image source={{ uri: entry.imageUri }} style={styles.image} resizeMode="cover" />
      <NutritionSummary analysis={entry.analysis} />
      <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.delete}>
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
        <Text style={styles.deleteText}>Delete scan</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  missing: { color: colors.textMuted, fontSize: 15 },
  image: { width: '100%', height: 240, borderRadius: radius.lg, marginBottom: 16, backgroundColor: colors.border },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 24,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  deleteText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
});
