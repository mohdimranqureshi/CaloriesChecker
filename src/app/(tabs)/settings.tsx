import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius } from '@/constants/theme';
import { confirmAction, notify } from '@/services/dialog';
import { hasBuiltInApiKey } from '@/services/apiKey';
import { clearApiKey, clearHistory, getApiKey, saveApiKey } from '@/services/storage';

const KEY_URL = 'https://aistudio.google.com/apikey';

export default function SettingsScreen() {
  const [input, setInput] = useState('');
  const [saved, setSaved] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getApiKey().then((key) => {
        setInput(key ?? '');
        setSaved(Boolean(key));
      });
    }, []),
  );

  const save = async () => {
    if (!input.trim()) return;
    await saveApiKey(input);
    setSaved(true);
    notify('Saved', 'Your API key is stored on this device.');
  };

  const remove = async () => {
    await clearApiKey();
    setInput('');
    setSaved(false);
  };

  const confirmClearHistory = () =>
    confirmAction('Clear history?', 'All saved scans and photos will be deleted.', 'Clear', () => clearHistory());

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Settings</Text>

          {!hasBuiltInApiKey && (
            <>
              <Text style={styles.label}>Gemini API key</Text>
              <Text style={styles.help}>
                Photos are analyzed with Google Gemini using your own key. It is kept in the device&apos;s secure
                storage and only sent to Google.
              </Text>
              <TextInput
                value={input}
                onChangeText={(text) => {
                  setInput(text);
                  setSaved(false);
                }}
                placeholder="Paste your API key"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                style={styles.input}
              />
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  onPress={save}
                  disabled={!input.trim() || saved}
                  style={[styles.button, styles.primary, (!input.trim() || saved) && styles.disabled]}
                >
                  <Text style={styles.primaryText}>{saved ? 'Saved' : 'Save key'}</Text>
                </Pressable>
                {saved && (
                  <Pressable accessibilityRole="button" onPress={remove} style={[styles.button, styles.danger]}>
                    <Text style={styles.dangerText}>Remove</Text>
                  </Pressable>
                )}
              </View>
              <Pressable onPress={() => Linking.openURL(KEY_URL)}>
                <Text style={styles.link}>Get a free API key from Google AI Studio</Text>
              </Pressable>
            </>
          )}

          <Text style={[styles.label, styles.section]}>Data</Text>
          <Pressable accessibilityRole="button" onPress={confirmClearHistory} style={[styles.button, styles.danger]}>
            <Text style={styles.dangerText}>Clear scan history</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 20 },
  label: { fontSize: 16, fontWeight: '700', color: colors.text },
  section: { marginTop: 32, marginBottom: 12 },
  help: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 12, lineHeight: 18 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.text,
  },
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  button: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: radius.md, alignItems: 'center' },
  primary: { flex: 1, backgroundColor: colors.primary },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.5 },
  danger: { backgroundColor: colors.dangerSoft },
  dangerText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
  link: { color: colors.primaryDark, fontWeight: '600', marginTop: 16 },
});
