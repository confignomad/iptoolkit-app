/** iOS dark-mode system colors and type sizes, so the app looks at home on an iPhone. */
import { Platform } from 'react-native';

export const colors = {
  background: '#000000', // systemBackground (dark)
  grouped: '#1C1C1E', // secondarySystemBackground
  groupedHigh: '#2C2C2E', // tertiarySystemBackground
  separator: '#38383A',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235,235,245,0.6)',
  tertiaryLabel: 'rgba(235,235,245,0.3)',
  blue: '#0A84FF', // systemBlue
  blueDim: '#0A84FF33',
  red: '#FF453A',
  // The results box: a terminal-style dark panel.
  terminal: '#0D1117',
  terminalBorder: '#30363D',
  termText: '#E6EDF3',
  termDim: '#8B949E',
  termHeading: '#79C0FF',
  termError: '#FFA198',
};

export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
});

/** Results text size, and the width of one monospace character at that size. */
export const MONO_SIZE = 13.5;
export const MONO_CHAR_WIDTH = MONO_SIZE * 0.602;
export const MONO_LINE = Math.round(MONO_SIZE * 1.45);

/** Widest the content gets on an iPad or a desktop browser. */
export const MAX_WIDTH = 720;
