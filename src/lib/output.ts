/**
 * Turns each tool's result into the text the desktop app prints, line for
 * line (the `_do_*` methods in ip-toolkit.py). The text is kept as blocks so
 * the results box can reflow it on a narrow phone screen; `toPlainText`
 * rebuilds the desktop app's exact output, which is also what Copy puts on
 * the clipboard.
 */
import {
  calculateIpv4,
  calculateIpv6,
  convertAddressForm,
  convertPrefixLength,
  embedIpv4InPrefix,
  ipv4ToHex,
  ipv4ToIpv6,
  isError,
  MAX_RANDOM,
  randomAddress,
} from './tools';
import { withCommas } from './ipaddress';

/** Above this size the IPv6 Calculator explains that it never enumerates. */
export const BIG_NETWORK_THRESHOLD = 1024n;

export type Block =
  /** "Label   : value", the label padded to `width`. */
  | { kind: 'row'; label: string; value: string; width: number }
  /** A line kept as-is (addresses, list items). */
  | { kind: 'line'; text: string }
  /** Prose with the desktop app's hard line breaks; reflows on a phone. */
  | { kind: 'note'; lines: string[]; indent: number }
  | { kind: 'heading'; text: string }
  | { kind: 'blank' };

export type Output = { error: true; message: string } | { error: false; blocks: Block[] };

const row = (label: string, value: string, width: number): Block => ({ kind: 'row', label, value, width });
const line = (text: string): Block => ({ kind: 'line', text });
const note = (lines: string[], indent = 0): Block => ({ kind: 'note', lines, indent });
const heading = (text: string): Block => ({ kind: 'heading', text });
const blank: Block = { kind: 'blank' };

const fail = (message: string): Output => ({ error: true, message });
const ok = (blocks: Block[]): Output => ({ error: false, blocks });

export function rowText(b: { label: string; value: string; width: number }): string {
  return `${b.label.padEnd(b.width)} : ${b.value}`;
}

/** The desktop app's exact output text. */
export function toPlainText(out: Output): string {
  if (out.error) return out.message;
  return out.blocks
    .map((b) => {
      switch (b.kind) {
        case 'row':
          return rowText(b);
        case 'line':
          return b.text;
        case 'note':
          return b.lines.map((l) => ' '.repeat(b.indent) + l).join('\n');
        case 'heading':
          return b.text;
        case 'blank':
          return '';
      }
    })
    .join('\n');
}

// --------------------------------------------------------------- tools ---
export function ipv6CalculatorOutput(text: string): Output {
  const r = calculateIpv6(text);
  if (isError(r)) return fail(r.error);
  const blocks: Block[] = [
    row('Network address', r.network, 15),
    row('Prefix length', `/${r.prefixlen}`, 15),
    row('First address', r.first, 15),
    row('Last address', r.last, 15),
    row('Total addresses', withCommas(r.num_addresses), 15),
    blank,
    row('Compressed', r.compressed, 15),
    row('Exploded', r.exploded, 15),
  ];
  if (r.num_addresses > BIG_NETWORK_THRESHOLD) {
    blocks.push(blank, note([
      '(Guard rail: far too many addresses to list. This tool',
      'reports first, last and the total only; it never enumerates.)',
    ]));
  }
  return ok(blocks);
}

export function ipv4CalculatorOutput(text: string): Output {
  const r = calculateIpv4(text);
  if (isError(r)) return fail(r.error);
  return ok([
    row('Network ID', r.network, 15),
    row('Broadcast', r.broadcast, 15),
    row('Netmask', r.netmask, 15),
    row('Wildcard', r.wildcard, 15),
    row('Prefix length', `/${r.prefixlen}`, 15),
    row('Total addresses', withCommas(r.total), 15),
    row('Usable hosts', withCommas(r.usable), 15),
    row('Host range', `${r.first_host} - ${r.last_host}`, 15),
  ]);
}

export function randomGeneratorOutput(kind: string, prefix: string, howMany: string): Output {
  const raw = howMany.trim() || '1';
  if (!/^[0-9]+$/.test(raw) || !(Number(raw) >= 1 && Number(raw) <= MAX_RANDOM)) {
    return fail(`'How many' must be a number 1-${MAX_RANDOM}.`);
  }
  const count = Number(raw);
  const addresses: string[] = [];
  let scope = '';
  for (let i = 0; i < count; i++) {
    const r = randomAddress(kind, prefix);
    if (isError(r)) return fail(r.error);
    addresses.push(r.address);
    scope = r.scope;
  }
  const blocks: Block[] = [
    line(`Generated ${count} random address(es) -- ${scope}:`),
    ...addresses.map((a) => line(`  ${a}`)),
  ];
  if (kind === 'ULA') {
    blocks.push(blank, note([
      'Note: ULAs are fc00::/7 (RFC 4193). Only the fd00::/8 half',
      '(L bit = 1, self-assigned) is usable; the fc00::/8 half is',
      'reserved with no defined allocation, so it is not used.',
    ]));
  }
  return ok(blocks);
}

export const PREFIX_MODES = ['Prefix length → count & mask', 'Address form (compressed/exploded)'] as const;

export function prefixConverterOutput(mode: string, value: string): Output {
  if (mode.startsWith('Prefix length')) {
    const r = convertPrefixLength(value);
    if (isError(r)) return fail(r.error);
    const subnets = r.subnets64 !== null ? withCommas(r.subnets64) : 'n/a (prefix longer than /64)';
    return ok([
      row('Prefix length', `/${r.prefix}`, 15),
      row('Address count', withCommas(r.count), 15),
      row('Netmask (hex)', r.mask, 15),
      row('/64 subnets', subnets, 15),
    ]);
  }
  const r = convertAddressForm(value);
  if (isError(r)) return fail(r.error);
  return ok([row('Compressed', r.compressed, 10), row('Exploded', r.exploded, 10)]);
}

export function ipv4ToHexOutput(text: string): Output {
  const r = ipv4ToHex(text);
  if (isError(r)) return fail(r.error);
  return ok([
    row('IPv4 address', r.ipv4, 12),
    row('Hex (colon)', r.colon, 12),
    row('Hex (packed)', r.packed, 12),
    row('0x form', r.hexint, 12),
    row('Decimal', withCommas(r.decimal), 12),
  ]);
}

export function embeddingsOutput(text: string): Output {
  const r = ipv4ToIpv6(text);
  if (isError(r)) return fail(r.error);
  return ok([
    line(`IPv4 address: ${r.ipv4}`),
    blank,
    note([
      'Note: IPv4 and IPv6 are separate address spaces -- there is no real',
      "'conversion'. These are special formats that EMBED an IPv4 address",
      'inside IPv6 for specific purposes. (For two hosts to talk, the',
      'modern answer is dual-stack, not an embedding.)',
    ]),
    blank,
    heading('=== Currently used ==='),
    blank,
    line('NAT64 well-known prefix   (RFC 6052)'),
    line(`    ${r.nat64}   ( = 64:ff9b::${r.ipv4} )`),
    note([
      'Lets an IPv6-only client reach an IPv4-only server via a NAT64',
      'gateway. Actively deployed (e.g. mobile carriers, IPv6-only',
      'networks). This is the embedding that matters today.',
    ], 4),
    blank,
    line('IPv4-mapped   (RFC 4291, sec. 2.5.5.2)'),
    line(`    ${r.mapped}   ( = ::ffff:${r.ipv4} )`),
    note([
      'Used INSIDE a single dual-stack host: the sockets API uses it so',
      'IPv6 code can accept IPv4 connections. Seen in logs; never routed.',
    ], 4),
    blank,
    heading('=== Historical / deprecated (do not use) ==='),
    blank,
    line('6to4 prefix   (RFC 3056; obsoleted by RFC 7526)'),
    line(`    ${r.sixto4}`),
    note(['Old auto-tunnel of IPv6 over an IPv4-only network. Deprecated.'], 4),
    blank,
    line('IPv4-compatible   (RFC 4291, sec. 2.5.5.1 -- DEPRECATED)'),
    line(`    ${r.compat}   ( = ::${r.ipv4} )`),
    note(['Obsolete transition format. Must not be used; shown to identify it.'], 4),
  ]);
}

export function embedOutput(prefix: string, ipv4: string): Output {
  const r = embedIpv4InPrefix(prefix, ipv4);
  if (isError(r)) return fail(r.error);
  return ok([
    row('IPv4 address', r.ipv4, 15),
    row('IPv4 as hex', `${r.hex_colon}  (${r.hex_packed})`, 15),
    row('Into prefix', r.prefix, 15),
    blank,
    row('Embedded (hex)', r.combined_hex, 15),
    row('Embedded (IPv4)', r.combined_v4, 15),
    blank,
    note([
      'Note: a cosmetic layout -- the embedded bits carry no protocol',
      'meaning unless the prefix is a translation prefix (NAT64 / mapped).',
    ]),
    blank,
    line('Example, documentation range (RFC 3849) -- random each click:'),
    line(`    ${r.doc_hex}`),
    line(`    ${r.doc_v4}`),
  ]);
}
