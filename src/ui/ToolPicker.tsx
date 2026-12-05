/**
 * The tool picker at the top: a large button showing the current tool, which
 * opens a sheet listing all seven (an inset grouped list with a checkmark,
 * like an iOS settings picker).
 */
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Tool } from '../lib/registry';
import { colors } from './theme';

type Props = { tools: Tool[]; current: Tool; onSelect: (id: string) => void };

export function ToolPicker({ tools, current, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const choose = (id: string) => {
    setOpen(false);
    onSelect(id);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Tool: ${current.name}. Change tool`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.caption}>TOOL</Text>
          <Text style={styles.name} numberOfLines={1}>{current.name}</Text>
          <Text style={styles.blurb} numberOfLines={2}>{current.blurb}</Text>
        </View>
        <View style={styles.chevron} />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        transparent={false}
        onRequestClose={() => setOpen(false)}
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
          <View style={styles.sheetBar}>
            <Text style={styles.sheetTitle}>Choose a Tool</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityRole="button">
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <View style={styles.list}>
              {tools.map((t, i) => (
                <Pressable
                  key={t.id}
                  onPress={() => choose(t.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: t.id === current.id }}
                  style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                >
                  <View style={[styles.itemInner, i > 0 && styles.itemSeparator]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{t.name}</Text>
                      <Text style={styles.itemBlurb}>{t.blurb}</Text>
                    </View>
                    <Text style={styles.check}>{t.id === current.id ? '✓' : ''}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.grouped,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  pressed: { backgroundColor: colors.groupedHigh },
  caption: { color: colors.secondaryLabel, fontSize: 12, letterSpacing: 0.4, marginBottom: 2 },
  name: { color: colors.label, fontSize: 22, fontWeight: '600' },
  blurb: { color: colors.secondaryLabel, fontSize: 14, marginTop: 3 },
  // A drawn down-chevron (two borders of a square, turned 45°).
  chevron: {
    width: 11,
    height: 11,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    borderColor: colors.blue,
    transform: [{ rotate: '45deg' }],
    marginLeft: 14,
    marginRight: 4,
    marginTop: -6,
  },

  sheet: { flex: 1, backgroundColor: colors.background },
  sheetBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  sheetTitle: { color: colors.label, fontSize: 20, fontWeight: '700' },
  done: { color: colors.blue, fontSize: 17, fontWeight: '600' },
  sheetBody: { padding: 16, paddingTop: 6, width: '100%', maxWidth: 720, alignSelf: 'center' },
  list: { backgroundColor: colors.grouped, borderRadius: 12, overflow: 'hidden' },
  item: { paddingLeft: 16 },
  itemPressed: { backgroundColor: colors.groupedHigh },
  itemInner: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingRight: 16 },
  itemSeparator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  itemName: { color: colors.label, fontSize: 17 },
  itemBlurb: { color: colors.secondaryLabel, fontSize: 13, marginTop: 2 },
  check: { color: colors.blue, fontSize: 18, fontWeight: '600', width: 24, textAlign: 'right' },
});
