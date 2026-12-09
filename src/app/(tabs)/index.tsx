import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius } from '@/constants/theme';
import { AnalysisError, analyzeFood } from '@/services/gemini';
import { resolveBackend } from '@/services/apiKey';
import { addHistoryEntry } from '@/services/storage';

type Source = 'camera' | 'library';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.6,
  base64: true,
};

export default function ScanScreen() {
  const [hasKey, setHasKey] = useState(true);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      resolveBackend().then((backend) => setHasKey(Boolean(backend)));
    }, []),
  );

  const analyze = async (source: Source) => {
    setError(null);
    const backend = await resolveBackend();
    if (!backend) {
      setHasKey(false);
      return;
    }

    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(
        source === 'camera'
          ? 'Camera permission is needed to take a photo. Enable it in your device settings.'
          : 'Photo library permission is needed to choose a picture. Enable it in your device settings.',
      );
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
        : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    if (result.canceled) return;

    const asset = result.assets[0];
    if (!asset.base64) {
      setError('Could not read that image. Please try another one.');
      return;
    }

    setPreviewUri(asset.uri);
    setLoading(true);
    try {
      const analysis = await analyzeFood(asset.base64, asset.mimeType ?? 'image/jpeg', backend);
      const entry = await addHistoryEntry(asset.uri, analysis);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPreviewUri(null);
      router.push({ pathname: '/result', params: { id: entry.id } });
    } catch (e) {
      console.warn('Scan failed', e);
      setError(
        e instanceof AnalysisError ? e.message : `Something went wrong: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>CalorieCheck</Text>
        <Text style={styles.subtitle}>Snap or upload a meal to estimate its calories.</Text>
      </View>

      <View style={styles.preview}>
        {previewUri ? (
          <Image source={{ uri: previewUri }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="restaurant-outline" size={72} color={colors.primary} />
            <Text style={styles.placeholderText}>Your meal will show up here</Text>
          </View>
        )}
        {loading && (
          <View style={styles.overlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.overlayText}>Analyzing your meal…</Text>
          </View>
        )}
      </View>

      {!hasKey && (
        <Link href="/settings" asChild>
          <Pressable style={styles.banner}>
            <Ionicons name="key-outline" size={18} color={colors.primaryDark} />
            <Text style={styles.bannerText}>Add your free Gemini API key in Settings to start scanning.</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.primaryDark} />
          </Pressable>
        </Link>
      )}

      {error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => analyze('camera')}
          style={({ pressed }) => [styles.button, styles.primaryButton, (pressed || loading) && styles.pressed]}
        >
          <Ionicons name="camera" size={22} color="#fff" />
          <Text style={styles.primaryText}>Take photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => analyze('library')}
          style={({ pressed }) => [styles.button, styles.secondaryButton, (pressed || loading) && styles.pressed]}
        >
          <Ionicons name="images" size={22} color={colors.primaryDark} />
          <Text style={styles.secondaryText}>Upload</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  header: { paddingTop: 12, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 4 },
  preview: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
  },
  image: { flex: 1 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  placeholderText: { color: colors.primaryDark, fontSize: 15, fontWeight: '500' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  overlayText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  bannerText: { flex: 1, color: colors.primaryDark, fontSize: 13, fontWeight: '500' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 13 },
  actions: { flexDirection: 'row', gap: 12, paddingVertical: 16 },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: radius.md,
  },
  primaryButton: { backgroundColor: colors.primary },
  secondaryButton: { backgroundColor: colors.primarySoft },
  pressed: { opacity: 0.7 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryText: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
});
