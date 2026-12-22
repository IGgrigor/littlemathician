import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { PopIn } from '../components/Animations';
import { ChunkyButton } from '../components/ChunkyButton';
import {
  MAX_AGE,
  MIN_AGE,
  NAME_MAX_LENGTH,
  birthFromChoice,
  choiceFromProfile,
  currentYear,
  saveProfile,
  useProfile,
  type AgeChoice,
} from '../game/profile';
import { useRulesSeen } from '../game/settings';
import { colors } from '../theme';

const GO = { color: '#22A06B', shade: '#17784F' };
const PICK = { color: colors.shield, shade: colors.shieldShade };

/** Two quick steps: nickname, then birth year. Used on first launch and from the profile button. */
export default function ProfileScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEdit = edit === '1';
  const { profile } = useProfile();
  const rules = useRulesSeen();

  const [step, setStep] = useState<'name' | 'year'>('name');
  const [name, setName] = useState(profile?.name ?? '');
  const [choice, setChoice] = useState<AgeChoice | null>(() => choiceFromProfile(profile));

  const trimmed = name.trim();
  const thisYear = currentYear();
  // Oldest first, e.g. ages 15 … 4 → years thisYear-15 … thisYear-4.
  const years = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => thisYear - MAX_AGE + i);
  const rows = Array.from({ length: Math.ceil(years.length / 3) }, (_, r) => years.slice(r * 3, r * 3 + 3));

  const finish = () => {
    if (!trimmed || choice === null) return;
    saveProfile({ name: trimmed, ...birthFromChoice(choice, profile) });
    if (isEdit && router.canGoBack()) router.back();
    else router.replace(rules.seen ? '/' : '/rules'); // first launch: how to play is the last step
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {isEdit ? (
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
              <Text style={styles.headerLink}>Cancel</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <View style={styles.dots}>
            <View style={[styles.dot, styles.dotOn]} />
            <View style={[styles.dot, step === 'year' && styles.dotOn]} />
            {!isEdit && <View style={styles.dot} />}
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step === 'name' ? (
            <PopIn key="name" style={styles.step}>
              <Text style={styles.emoji}>👋</Text>
              <Text style={styles.title}>{isEdit ? 'Your name' : "Hi! What's your name?"}</Text>
              <Text style={styles.subtitle}>A nickname is fine.</Text>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={colors.muted}
                maxLength={NAME_MAX_LENGTH}
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="off"
                autoFocus={!isEdit}
                returnKeyType="next"
                onSubmitEditing={() => trimmed && setStep('year')}
                style={styles.input}
                accessibilityLabel="Your name"
              />

              <ChunkyButton
                color={GO.color}
                shade={GO.shade}
                onPress={() => setStep('year')}
                disabled={!trimmed}
                style={[styles.mainButton, !trimmed && styles.disabled]}
              >
                <Text style={styles.mainButtonText}>Next</Text>
              </ChunkyButton>
            </PopIn>
          ) : (
            <PopIn key="year" style={styles.step}>
              <Text style={styles.emoji}>🎂</Text>
              <Text style={styles.title}>What year were you born, {trimmed}?</Text>
              <Text style={styles.subtitle}>Not sure? Find how old you turn this year.</Text>

              <View style={styles.grid}>
                <WideChoice
                  label={`Older than ${MAX_AGE}`}
                  hint={`Born ${thisYear - MAX_AGE - 1} or earlier`}
                  selected={choice === 'older'}
                  onPress={() => setChoice('older')}
                />
                {rows.map((row) => (
                  <View key={row[0]} style={styles.row}>
                    {row.map((year) => {
                      const selected = year === choice;
                      return (
                        <ChunkyButton
                          key={year}
                          color={selected ? PICK.color : colors.card}
                          shade={selected ? PICK.shade : colors.line}
                          onPress={() => setChoice(year)}
                          style={[styles.yearButton, !selected && styles.yearButtonIdle]}
                          accessibilityLabel={`${year}, turning ${thisYear - year} this year`}
                        >
                          <Text style={[styles.yearText, selected && styles.selectedText]}>{year}</Text>
                          <Text style={[styles.ageText, selected && styles.selectedText]}>
                            {thisYear - year} this year
                          </Text>
                        </ChunkyButton>
                      );
                    })}
                  </View>
                ))}
                <WideChoice
                  label={`Younger than ${MIN_AGE}`}
                  hint={`Born ${thisYear - MIN_AGE + 1} or later`}
                  selected={choice === 'younger'}
                  onPress={() => setChoice('younger')}
                />
              </View>

              <ChunkyButton
                color={GO.color}
                shade={GO.shade}
                onPress={finish}
                disabled={choice === null}
                style={[styles.mainButton, choice === null && styles.disabled]}
              >
                <Text style={styles.mainButtonText}>{isEdit ? 'Save' : 'Next'}</Text>
              </ChunkyButton>
              <Pressable onPress={() => setStep('name')} hitSlop={10} accessibilityRole="button">
                <Text style={styles.backLink}>← Back</Text>
              </Pressable>
            </PopIn>
          )}

          <Text style={styles.privacy}>🔒 Saved only on this phone.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** A full-width answer above or below the year grid, for ages outside it. */
function WideChoice({
  label,
  hint,
  selected,
  onPress,
}: {
  label: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <ChunkyButton
      color={selected ? PICK.color : colors.card}
      shade={selected ? PICK.shade : colors.line}
      onPress={onPress}
      style={[styles.wideButton, !selected && styles.yearButtonIdle]}
      accessibilityLabel={`${label}, ${hint.toLowerCase()}`}
    >
      <Text style={[styles.wideText, selected && styles.selectedText]}>{label}</Text>
      <Text style={[styles.ageText, selected && styles.selectedText]}>{hint}</Text>
    </ChunkyButton>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    minHeight: 40,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  headerLink: { fontSize: 17, fontWeight: '800', color: colors.muted },
  headerSpacer: { width: 56 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.ink },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 20,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  step: { alignItems: 'stretch', gap: 14 },
  emoji: { fontSize: 64, textAlign: 'center' },
  title: { fontSize: 30, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  subtitle: { fontSize: 17, fontWeight: '600', color: colors.muted, textAlign: 'center', marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 5,
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 28,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  mainButton: { marginTop: 6 },
  mainButtonText: { color: '#fff', fontSize: 24, fontWeight: '900' },
  disabled: { opacity: 0.4 },
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  yearButton: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 18 },
  yearButtonIdle: { borderWidth: 2, borderColor: colors.line },
  yearText: { fontSize: 22, fontWeight: '900', color: colors.ink },
  wideButton: { paddingVertical: 10, paddingHorizontal: 6, borderRadius: 18 },
  wideText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  ageText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  selectedText: { color: '#fff' },
  backLink: { fontSize: 17, fontWeight: '800', color: colors.muted, textAlign: 'center', paddingVertical: 6 },
  privacy: { fontSize: 14, fontWeight: '600', color: colors.muted, textAlign: 'center' },
});
