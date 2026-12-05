/**
 * The About screen, opened from the ⓘ button. Same layout as the other apps'
 * About window: About / Libraries / RFCs / License tabs. (RFCs takes the
 * place of Shortcuts: a phone has no keyboard shortcuts, and the desktop
 * IP Toolkit lists its RFC references in the same menu.)
 */
import { useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Segmented } from '../ui/Segmented';
import { colors, mono } from '../ui/theme';
import {
  APP_NAME,
  FIRST_DRAFT,
  GITHUB_LABEL,
  GITHUB_URL,
  LIBRARIES,
  LICENSE_NAME,
  LICENSE_TEXT,
  RFCS,
  RUNTIME,
  TAGLINE,
  VERSION,
} from './info';

const TABS = ['About', 'Libraries', 'RFCs', 'License'] as const;
type Tab = (typeof TABS)[number];

type Props = { visible: boolean; onClose: () => void };

export function AboutSheet({ visible, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('About');
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        <View style={styles.bar}>
          <Text style={styles.title}>About</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <View style={styles.tabs}>
          <Segmented options={TABS} value={tab} onChange={(t) => setTab(t as Tab)} />
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          {tab === 'About' && <AboutTab />}
          {tab === 'Libraries' && <LibrariesTab />}
          {tab === 'RFCs' && <RfcsTab />}
          {tab === 'License' && <LicenseTab />}
        </ScrollView>
      </View>
    </Modal>
  );
}

function AboutTab() {
  const rows: [string, string][] = [
    ['Concept, design & testing', 'Ron Staples'],
    ['Built with', 'Claude AI'],
    ['First draft', FIRST_DRAFT],
    ['Version', VERSION],
    ['Runtime', RUNTIME],
    ['License', LICENSE_NAME],
  ];
  return (
    <View>
      <View style={styles.hero}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityLabel="IP Toolkit logo" />
        <Text style={styles.appName}>{APP_NAME}</Text>
        <Text style={styles.tagline}>{TAGLINE}</Text>
      </View>
      <View style={styles.group}>
        {rows.map(([k, v], i) => (
          <View key={k} style={[styles.row, i > 0 && styles.rowSeparator]}>
            <Text style={styles.key}>{k}</Text>
            <Text style={styles.value}>{v}</Text>
          </View>
        ))}
        <Pressable
          onPress={() => Linking.openURL(GITHUB_URL)}
          accessibilityRole="link"
          style={({ pressed }) => [styles.row, styles.rowSeparator, pressed && { opacity: 0.5 }]}
        >
          <Text style={styles.key}>GitHub</Text>
          <Text style={[styles.value, styles.link]}>{GITHUB_LABEL}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function LibrariesTab() {
  return (
    <View>
      <Text style={styles.lead}>{APP_NAME} is built on these open-source libraries:</Text>
      <View style={styles.group}>
        {LIBRARIES.map((lib, i) => (
          <View key={lib.name} style={[styles.libRow, i > 0 && styles.rowSeparator]}>
            <View style={styles.libTop}>
              <Text style={styles.libName}>{lib.name}</Text>
              <Text style={styles.libVersion}>{lib.version}</Text>
            </View>
            <View style={styles.libTop}>
              <Text style={styles.libPurpose}>{lib.purpose}</Text>
              <Text style={styles.libLicense}>{lib.license}</Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.small}>
        These in turn use smaller supporting libraries, all under permissive licenses (MIT, Apache-2.0, BSD, ISC).
        The address math is the app's own code: no networking library is used.
      </Text>
    </View>
  );
}

function RfcsTab() {
  return (
    <View>
      <Text style={styles.lead}>Standards the tools follow:</Text>
      <View style={styles.group}>
        {RFCS.map(([num, title], i) => (
          <View key={num} style={[styles.row, i > 0 && styles.rowSeparator]}>
            <Text style={[styles.key, styles.rfcNum]}>{num}</Text>
            <Text style={styles.value}>{title}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function LicenseTab() {
  // The license has hard line breaks; join each paragraph so it wraps to the screen.
  const paragraphs = LICENSE_TEXT.trim().split('\n\n').map((p) => p.split(/\s+/).join(' '));
  return (
    <View>
      <Text style={styles.lead}>
        {APP_NAME} is free software under the MIT License: you can use, copy, modify and share it, as long as the
        copyright notice below comes with it. It comes with no warranty.
      </Text>
      <View style={[styles.group, styles.licenseBox]}>
        {paragraphs.map((p, i) => (
          <Text key={i} style={styles.licenseText}>{p}</Text>
        ))}
      </View>
      <Text style={styles.small}>The libraries listed on the Libraries tab keep their own licenses.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  title: { color: colors.label, fontSize: 20, fontWeight: '700' },
  done: { color: colors.blue, fontSize: 17, fontWeight: '600' },
  tabs: { paddingHorizontal: 16, paddingBottom: 8, width: '100%', maxWidth: 720, alignSelf: 'center' },
  body: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' },

  hero: { alignItems: 'center', marginVertical: 16 },
  logo: { width: 96, height: 96, borderRadius: 22, marginBottom: 12 },
  appName: { color: colors.label, fontSize: 26, fontWeight: '700' },
  tagline: { color: colors.secondaryLabel, fontSize: 15, marginTop: 4, textAlign: 'center' },

  group: { backgroundColor: colors.grouped, borderRadius: 12, overflow: 'hidden' },
  row: { paddingVertical: 11, paddingHorizontal: 16 },
  rowSeparator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  key: { color: colors.secondaryLabel, fontSize: 13, marginBottom: 2 },
  value: { color: colors.label, fontSize: 16 },
  link: { color: colors.blue },
  rfcNum: { fontFamily: mono },

  lead: { color: colors.secondaryLabel, fontSize: 15, marginBottom: 12, lineHeight: 21 },
  small: { color: colors.tertiaryLabel, fontSize: 13, marginTop: 12, lineHeight: 18 },

  libRow: { paddingVertical: 10, paddingHorizontal: 16 },
  libTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  libName: { color: colors.label, fontSize: 15, fontFamily: mono, flexShrink: 1 },
  libVersion: { color: colors.secondaryLabel, fontSize: 14, fontFamily: mono },
  libPurpose: { color: colors.secondaryLabel, fontSize: 13, marginTop: 2, flexShrink: 1 },
  libLicense: { color: colors.secondaryLabel, fontSize: 13, marginTop: 2 },

  licenseBox: { padding: 16, gap: 10 },
  licenseText: { color: colors.label, fontSize: 14, lineHeight: 20 },
});
