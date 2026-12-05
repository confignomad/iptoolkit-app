/**
 * The dark monospace results box. When a line fits the box it is shown
 * exactly as the desktop app prints it; on a narrow phone, "Label : value"
 * rows stack (label above value) and prose notes reflow, instead of
 * wrapping mid-word. Copy always copies the desktop app's exact text.
 */
import { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { Block, Output, rowText, toPlainText } from '../lib/output';
import { colors, mono, MONO_CHAR_WIDTH, MONO_LINE, MONO_SIZE } from './theme';

const PAD = 14;

type Props = { output: Output | null; onClear: () => void };

export function ResultsBox({ output, onClear }: Props) {
  const [cols, setCols] = useState(40);
  const [copied, setCopied] = useState(false);

  const onLayout = (e: LayoutChangeEvent) => {
    const inner = e.nativeEvent.layout.width - PAD * 2;
    setCols(Math.max(20, Math.floor(inner / MONO_CHAR_WIDTH)));
  };

  const copy = async () => {
    if (!output) return;
    await Clipboard.setStringAsync(toPlainText(output));
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.headerText}>RESULTS</Text>
        <View style={styles.headerButtons}>
          <HeaderButton label={copied ? 'Copied' : 'Copy'} onPress={copy} disabled={!output} />
          <HeaderButton label="Clear" onPress={onClear} disabled={!output} />
        </View>
      </View>
      <View style={styles.box} onLayout={onLayout} accessibilityLabel="Results">
        {!output ? (
          <Text style={[styles.mono, styles.placeholder]}>Results appear here.</Text>
        ) : output.error ? (
          <Text selectable style={[styles.mono, styles.error]}>{output.message}</Text>
        ) : (
          output.blocks.map((b, i) => <BlockView key={i} block={b} cols={cols} stack={stackRows(output.blocks, cols)} />)
        )}
      </View>
    </View>
  );
}

function HeaderButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.5 }]}
    >
      <Text style={[styles.headerButtonText, disabled && { color: colors.tertiaryLabel }]}>{label}</Text>
    </Pressable>
  );
}

/** Stack every row if any row is too wide, so one result never mixes the two layouts. */
function stackRows(blocks: Block[], cols: number): boolean {
  return blocks.some((b) => b.kind === 'row' && rowText(b).length > cols);
}

function BlockView({ block, cols, stack }: { block: Block; cols: number; stack: boolean }) {
  switch (block.kind) {
    case 'blank':
      return <View style={{ height: MONO_LINE }} />;
    case 'heading':
      return <Text selectable style={[styles.mono, styles.heading]}>{block.text}</Text>;
    case 'line':
      return <Text selectable style={styles.mono}>{block.text}</Text>;
    case 'note': {
      const fits = block.lines.every((l) => l.length + block.indent <= cols);
      const indent = { paddingLeft: block.indent * MONO_CHAR_WIDTH };
      return fits ? (
        <View style={indent}>
          {block.lines.map((l, i) => (
            <Text key={i} selectable style={[styles.mono, styles.note]}>{l}</Text>
          ))}
        </View>
      ) : (
        <Text selectable style={[styles.mono, styles.note, indent]}>{block.lines.join(' ')}</Text>
      );
    }
    case 'row': {
      if (!stack) {
        return (
          <Text selectable style={styles.mono}>
            <Text style={styles.label}>{block.label.padEnd(block.width)} : </Text>
            {block.value}
          </Text>
        );
      }
      // Too wide for this screen: label above, value below.
      return (
        <View style={styles.stacked}>
          <Text selectable style={[styles.mono, styles.label]}>{block.label}</Text>
          <Text selectable style={[styles.mono, styles.stackedValue]}>{block.value}</Text>
        </View>
      );
    }
  }
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  headerText: { color: colors.secondaryLabel, fontSize: 13, letterSpacing: 0.4 },
  headerButtons: { flexDirection: 'row', gap: 20 },
  headerButton: { paddingVertical: 2 },
  headerButtonText: { color: colors.blue, fontSize: 17 },
  box: {
    backgroundColor: colors.terminal,
    borderColor: colors.terminalBorder,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 14,
    padding: PAD,
    minHeight: 160,
  },
  mono: {
    fontFamily: mono,
    fontSize: MONO_SIZE,
    lineHeight: MONO_LINE,
    color: colors.termText,
  },
  placeholder: { color: colors.termDim },
  error: { color: colors.termError },
  heading: { color: colors.termHeading },
  note: { color: colors.termDim },
  label: { color: colors.termDim },
  stacked: { marginBottom: 4 },
  stackedValue: { paddingLeft: 2 * MONO_CHAR_WIDTH },
});
