/**
 * The tool list the screen is built from: inputs, button label and the
 * function that produces the output. Same names, order, placeholders and
 * button labels as the desktop app's Tools menu.
 */
import { RANDOM_KINDS } from './tools';
import {
  asnOutput,
  embeddingsOutput,
  embedOutput,
  ipv4CalculatorOutput,
  ipv4ToHexOutput,
  ipv6CalculatorOutput,
  ospfAreaOutput,
  Output,
  PREFIX_MODES,
  prefixConverterOutput,
  randomGeneratorOutput,
} from './output';

export type Field = {
  id: string;
  label: string;
  placeholder: string;
  /** Phone keyboard: 'ipv4' = numbers and punctuation, 'count' = number pad. */
  keyboard?: 'default' | 'ipv4' | 'count';
  /** Only shown when the choice above has this value (the desktop app ignores it otherwise). */
  onlyFor?: string;
};

export type Tool = {
  id: string;
  name: string;
  /** One line shown under the name in the tool picker. */
  blurb: string;
  /** A segmented choice above the fields (Type / Mode in the desktop app). */
  choice?: { label: string; options: readonly string[] };
  fields: Field[];
  action: string;
  run: (values: Record<string, string>, choice: string) => Output;
};

export const TOOLS: Tool[] = [
  {
    id: 'asn',
    name: 'BGP ASN Converter',
    blurb: 'AS numbers between asplain, asdot and asdot+',
    fields: [{ id: 'asn', label: 'AS Number', placeholder: '65550  or  1.14', keyboard: 'ipv4' }],
    action: 'Convert',
    run: (v) => asnOutput(v.asn ?? ''),
  },
  {
    id: 'embed',
    name: 'Embed IPv4 in Prefix',
    blurb: "Place an IPv4 address in an IPv6 prefix's low 32 bits",
    fields: [
      { id: 'prefix', label: 'IPv6 Prefix', placeholder: 'fd2b:1a9c:7e3f::/48' },
      { id: 'ipv4', label: 'IPv4 Address', placeholder: '172.31.16.1', keyboard: 'ipv4' },
    ],
    action: 'Embed',
    run: (v) => embedOutput(v.prefix ?? '', v.ipv4 ?? ''),
  },
  {
    id: 'ipv4',
    name: 'IPv4 Calculator',
    blurb: 'Network, broadcast, masks, usable hosts and host range',
    fields: [{ id: 'cidr', label: 'Address / Prefix', placeholder: '192.168.1.0/24', keyboard: 'ipv4' }],
    action: 'Calculate',
    run: (v) => ipv4CalculatorOutput(v.cidr ?? ''),
  },
  {
    id: 'v4hex',
    name: 'IPv4 → Hex',
    blurb: 'Colon-hex, packed hex, 0x form and decimal',
    fields: [{ id: 'ipv4', label: 'IPv4 Address', placeholder: '192.168.1.1', keyboard: 'ipv4' }],
    action: 'Convert',
    run: (v) => ipv4ToHexOutput(v.ipv4 ?? ''),
  },
  {
    id: 'v4to6',
    name: 'IPv4-in-IPv6 Embeddings',
    blurb: 'NAT64, IPv4-mapped, and the historical 6to4 / compatible forms',
    fields: [{ id: 'ipv4', label: 'IPv4 Address', placeholder: '192.168.1.1', keyboard: 'ipv4' }],
    action: 'Convert',
    run: (v) => embeddingsOutput(v.ipv4 ?? ''),
  },
  {
    id: 'ipv6',
    name: 'IPv6 Calculator',
    blurb: 'Network, first and last address, count, both text forms',
    fields: [{ id: 'cidr', label: 'Address / Prefix', placeholder: '2001:db8::/32' }],
    action: 'Calculate',
    run: (v) => ipv6CalculatorOutput(v.cidr ?? ''),
  },
  {
    id: 'ospf',
    name: 'OSPF Area Converter',
    blurb: 'Area IDs between decimal and dotted',
    fields: [{ id: 'area', label: 'OSPF Area', placeholder: '10  or  0.0.0.10', keyboard: 'ipv4' }],
    action: 'Convert',
    run: (v) => ospfAreaOutput(v.area ?? ''),
  },
  {
    id: 'prefix',
    name: 'Prefix Converter',
    blurb: 'Prefix length → count and mask; compressed ↔ exploded',
    choice: { label: 'Mode', options: PREFIX_MODES },
    fields: [{ id: 'value', label: 'Value', placeholder: '64  or  2001:db8::1' }],
    action: 'Convert',
    run: (v, choice) => prefixConverterOutput(choice, v.value ?? ''),
  },
  {
    id: 'random',
    name: 'Random Address Generator',
    blurb: 'Random hosts from your prefix, documentation or ULA space',
    choice: { label: 'Type', options: RANDOM_KINDS },
    fields: [
      {
        id: 'prefix',
        label: 'Prefix (optional, blank = 2000::/4)',
        placeholder: '2001:db8::/64',
        onlyFor: 'Host in prefix',
      },
      { id: 'count', label: 'How many (1-100)', placeholder: '1', keyboard: 'count' },
    ],
    action: 'Generate',
    run: (v, choice) => randomGeneratorOutput(choice, v.prefix ?? '', v.count ?? ''),
  },
];

/** The app opens on the IPv6 Calculator, as the desktop app does. */
export const DEFAULT_TOOL_ID = 'ipv6';

/** Short labels for the segmented control (the full text is too wide for a phone). */
export const CHOICE_SHORT: Record<string, string> = {
  'Prefix length → count & mask': 'Prefix length',
  'Address form (compressed/exploded)': 'Address form',
  'Host in prefix': 'Host in prefix',
  Documentation: 'Docs',
  ULA: 'ULA',
};
