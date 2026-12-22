import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { ChunkyButton } from '../components/ChunkyButton';
import { markPrivacySeen } from '../game/settings';
import { APP_NAME, LAST_UPDATED, SECTIONS, SUMMARY, type Block } from '../legal/privacyPolicy';
import { colors } from '../theme';

const GO = { color: '#22A06B', shade: '#17784F' };

/**
 * The privacy policy, shown in full inside the app (no web link, so no
 * parental gate is needed). It's the first screen on first launch, for the
 * grown-up setting the game up, and it's in Settings anytime (`from=settings`).
 * The text lives in src/legal/privacyPolicy.ts.
 */
export default function PrivacyScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromSettings = from === 'settings';

  const done = () => {
    markPrivacySeen();
    if (fromSettings && router.canGoBack()) router.back();
    else router.replace('/'); // first launch: home sends us on to the profile
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        {fromSettings ? (
          <Pressable onPress={done} hitSlop={12} accessibilityRole="button">
            <Text style={styles.headerLink}>← Back</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
        <Text style={styles.headerTitle}>Privacy</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!fromSettings && (
          <View style={styles.intro}>
            <Text style={styles.emoji}>👋</Text>
            <Text style={styles.title}>Hello, grown-ups!</Text>
            <Text style={styles.subtitle}>Before your child plays, here&apos;s how {APP_NAME} handles privacy.</Text>
          </View>
        )}

        <View style={styles.summary}>
          {SUMMARY.map((item) => (
            <View key={item.emoji} style={styles.summaryRow}>
              <Text style={styles.summaryEmoji}>{item.emoji}</Text>
              <Text style={styles.summaryText}>{item.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.policy}>
          <Text style={styles.policyTitle}>Privacy Policy</Text>
          <Text style={styles.updated}>Last updated: {LAST_UPDATED}</Text>
          {SECTIONS.map((section) => (
            <View key={section.heading} style={styles.section}>
              <Text style={styles.heading} accessibilityRole="header">
                {section.heading}
              </Text>
              {section.blocks.map((block, i) => (
                <PolicyBlock key={i} block={block} />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>

      {!fromSettings && (
        <View style={styles.footer}>
          <ChunkyButton color={GO.color} shade={GO.shade} onPress={done}>
            <Text style={styles.buttonText}>Continue</Text>
          </ChunkyButton>
        </View>
      )}
    </SafeAreaView>
  );
}

function PolicyBlock({ block }: { block: Block }) {
  if (typeof block === 'string') {
    // Selectable, so the email address can be copied (no mail link: it would leave the app).
    return (
      <Text style={styles.paragraph} selectable>
        {block}
      </Text>
    );
  }
  return (
    <View style={styles.bullets}>
      {block.bullets.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={[styles.paragraph, styles.bulletText]} selectable>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    minHeight: 40,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  headerLink: { fontSize: 17, fontWeight: '800', color: colors.muted, width: 70 },
  headerTitle: { fontSize: 20, fontWeight: '900', color: colors.ink },
  headerSpacer: { width: 70 },
  content: { padding: 20, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  intro: { alignItems: 'center', gap: 6 },
  emoji: { fontSize: 52 },
  title: { fontSize: 28, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  subtitle: { fontSize: 16, fontWeight: '600', color: colors.muted, textAlign: 'center' },
  summary: {
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 5,
    padding: 16,
    gap: 12,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryEmoji: { fontSize: 26 },
  summaryText: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  policy: {
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    padding: 18,
    gap: 14,
  },
  policyTitle: { fontSize: 22, fontWeight: '900', color: colors.ink },
  updated: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: -10 },
  section: { gap: 6 },
  heading: { fontSize: 17, fontWeight: '900', color: colors.ink },
  paragraph: { fontSize: 15, lineHeight: 21, color: colors.ink },
  bulletText: { flex: 1 },
  bullets: { gap: 4 },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bulletDot: { fontSize: 15, lineHeight: 21, color: colors.muted },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 2,
    borderTopColor: colors.line,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  buttonText: { color: '#fff', fontSize: 22, fontWeight: '900' },
});
