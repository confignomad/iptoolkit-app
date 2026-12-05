/**
 * IP Toolkit: one screen. Tool picker at the top, large inputs, a Calculate
 * button and the dark monospace results box, as in the desktop app (which
 * also opens on the IPv6 Calculator and clears the output when you switch
 * tools). Each tool remembers what you typed into it while the app is open.
 */
import { ComponentRef, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AboutSheet } from './src/about/AboutSheet';
import { Output } from './src/lib/output';
import { CHOICE_SHORT, DEFAULT_TOOL_ID, Field, Tool, TOOLS } from './src/lib/registry';
import { ResultsBox } from './src/ui/ResultsBox';
import { Segmented } from './src/ui/Segmented';
import { ToolPicker } from './src/ui/ToolPicker';
import { colors, MAX_WIDTH, mono } from './src/ui/theme';

const byId = (id: string) => TOOLS.find((t) => t.id === id)!;

const KEYBOARD = {
  default: 'default',
  ipv4: Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default',
  count: 'number-pad',
} as const;

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ToolScreen />
    </SafeAreaProvider>
  );
}

function ToolScreen() {
  const [toolId, setToolId] = useState(DEFAULT_TOOL_ID);
  const tool = byId(toolId);
  // Per-tool inputs and choice, kept while the app is open.
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [output, setOutput] = useState<Output | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const toolValues = values[tool.id] ?? {};
  const choice = choices[tool.id] ?? tool.choice?.options[0] ?? '';
  const visibleFields = useMemo(
    () => tool.fields.filter((f) => !f.onlyFor || f.onlyFor === choice),
    [tool, choice],
  );

  const selectTool = (id: string) => {
    setToolId(id);
    setOutput(null);
  };

  const setValue = (field: string, text: string) =>
    setValues((all) => ({ ...all, [tool.id]: { ...(all[tool.id] ?? {}), [field]: text } }));

  const run = () => {
    setOutput(tool.run(toolValues, choice));
    // Bring the results into view on a short phone screen.
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">IP Toolkit</Text>
            <Pressable
              onPress={() => setAboutOpen(true)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="About IP Toolkit"
              style={({ pressed }) => [styles.info, pressed && { opacity: 0.5 }]}
            >
              <Text style={styles.infoText}>i</Text>
            </Pressable>
          </View>

          <ToolPicker tools={TOOLS} current={tool} onSelect={selectTool} />

          <View style={styles.card}>
            {tool.choice && (
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>{tool.choice.label}</Text>
                <Segmented
                  options={tool.choice.options}
                  value={choice}
                  onChange={(v) => setChoices((c) => ({ ...c, [tool.id]: v }))}
                  labelFor={(o) => CHOICE_SHORT[o] ?? o}
                />
              </View>
            )}
            {visibleFields.map((f) => (
              <FieldInput
                key={`${tool.id}.${f.id}`}
                field={f}
                value={toolValues[f.id] ?? ''}
                onChange={(t) => setValue(f.id, t)}
                onSubmit={run}
              />
            ))}
            <CalculateButton tool={tool} onPress={run} />
          </View>

          <ResultsBox output={output} onClear={() => setOutput(null)} />
        </ScrollView>
      </KeyboardAvoidingView>
      <AboutSheet visible={aboutOpen} onClose={() => setAboutOpen(false)} />
    </SafeAreaView>
  );
}

type FieldProps = { field: Field; value: string; onChange: (t: string) => void; onSubmit: () => void };

function FieldInput({ field, value, onChange, onSubmit }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel} nativeID={`label-${field.id}`}>{field.label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={field.placeholder}
        placeholderTextColor={colors.tertiaryLabel}
        keyboardType={KEYBOARD[field.keyboard ?? 'default']}
        keyboardAppearance="dark"
        returnKeyType="go"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        clearButtonMode="while-editing"
        accessibilityLabel={field.label}
        accessibilityLabelledBy={`label-${field.id}`}
        style={[styles.input, focused && styles.inputFocused]}
      />
    </View>
  );
}

function CalculateButton({ tool, onPress }: { tool: Tool; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
    >
      <Text style={styles.buttonText}>{tool.action}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: 16,
    paddingBottom: 48,
    gap: 16,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  title: { color: colors.label, fontSize: 34, fontWeight: '700', letterSpacing: 0.3 },
  info: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.6,
    borderColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: { color: colors.blue, fontSize: 17, fontWeight: '700', fontStyle: 'italic', marginTop: -1 },

  card: { backgroundColor: colors.grouped, borderRadius: 14, padding: 16, gap: 14 },
  fieldBlock: { gap: 6 },
  fieldLabel: { color: colors.secondaryLabel, fontSize: 13, letterSpacing: 0.2, marginLeft: 2 },
  input: {
    backgroundColor: colors.groupedHigh,
    color: colors.label,
    fontFamily: mono,
    fontSize: 20,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inputFocused: { borderColor: colors.blue },

  button: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonPressed: { opacity: 0.75 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
});
