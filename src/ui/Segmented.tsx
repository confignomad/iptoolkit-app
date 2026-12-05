/** An iOS-style segmented control. */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

type Props = {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  /** Shorter text to show for an option (the full option is still the value). */
  labelFor?: (option: string) => string;
};

export function Segmented({ options, value, onChange, labelFor }: Props) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text style={[styles.text, selected && styles.selectedText]} numberOfLines={1}>
              {labelFor ? labelFor(o) : o}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: 'rgba(118,118,128,0.24)',
    borderRadius: 9,
    padding: 2,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 7,
    alignItems: 'center',
  },
  selected: { backgroundColor: '#636366' },
  text: { color: colors.label, fontSize: 14, fontWeight: '500' },
  selectedText: { fontWeight: '600' },
});
