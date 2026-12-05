/**
 * Port of ip-toolkit/tests/test_ip_toolkit.py: the same inputs and the same
 * expected answers, run against the TypeScript port. Test names follow the
 * Python ones. (The Python suite's DPI-scaling tests have no counterpart:
 * the phone and the browser scale the app themselves.)
 */
import {
  calculateIpv4,
  calculateIpv6,
  convertAddressForm,
  convertPrefixLength,
  embedIpv4InPrefix,
  ipv4ToHex,
  ipv4ToIpv6,
  ipv6Mixed,
  randomAddress,
} from '../src/lib/tools';
import { IPv4Address, IPv6Address, ipNetwork } from '../src/lib/ipaddress';

/** Narrow a result to its success shape, failing the test on an error. */
function ok<T extends object>(r: T | { error: string }): T {
  if ('error' in r) throw new Error(`unexpected error: ${r.error}`);
  return r as T;
}
const err = (r: object) => (r as { error: string }).error;
const v6 = (s: string) => new IPv6Address(s);
const inNet = (addr: string, cidr: string) => ipNetwork(cidr).contains(v6(addr));

// ---- IPv6 Calculator -------------------------------------------------------
test('calculate_ipv6_basic', () => {
  const r = ok(calculateIpv6('2001:db8::/32'));
  expect(r.network).toBe('2001:db8::');
  expect(r.first).toBe('2001:db8::');
  expect(r.last).toBe('2001:db8:ffff:ffff:ffff:ffff:ffff:ffff');
  expect(r.prefixlen).toBe(32);
  expect(r.num_addresses).toBe(2n ** 96n);
});

test('calculate_ipv6_host_bits_are_masked_off', () => {
  // strict=False, so a host address with a prefix gives its containing network.
  expect(ok(calculateIpv6('2001:db8::1234/64')).network).toBe('2001:db8::');
});

test('calculate_ipv6_exploded_and_compressed_forms', () => {
  const r = ok(calculateIpv6('2001:db8::/64'));
  expect(r.compressed).toBe('2001:db8::/64');
  expect(r.exploded).toBe('2001:0db8:0000:0000:0000:0000:0000:0000/64');
});

test.each([
  ['', 'Enter an IPv6 address'],
  ['2001:db8::', 'Missing prefix'],
  ['192.168.1.0/24', 'IPv4 address'],
  ['not-an-address/64', 'Invalid IPv6 network'],
])('calculate_ipv6_errors %p', (text, fragment) => {
  expect(err(calculateIpv6(text))).toContain(fragment);
});

// ---- IPv4 Calculator -------------------------------------------------------
test('calculate_ipv4_slash24', () => {
  const r = ok(calculateIpv4('192.168.1.0/24'));
  expect(r.network).toBe('192.168.1.0');
  expect(r.broadcast).toBe('192.168.1.255');
  expect(r.netmask).toBe('255.255.255.0');
  expect(r.wildcard).toBe('0.0.0.255');
  expect([r.total, r.usable]).toEqual([256n, 254n]);
  expect([r.first_host, r.last_host]).toEqual(['192.168.1.1', '192.168.1.254']);
});

test('calculate_ipv4_slash31_counts_both_addresses', () => {
  // RFC 3021 point-to-point: no network/broadcast to subtract.
  const r = ok(calculateIpv4('10.0.0.0/31'));
  expect([r.total, r.usable]).toEqual([2n, 2n]);
  expect([r.first_host, r.last_host]).toEqual(['10.0.0.0', '10.0.0.1']);
});

test('calculate_ipv4_slash32_is_a_single_host', () => {
  const r = ok(calculateIpv4('10.0.0.5/32'));
  expect([r.total, r.usable]).toEqual([1n, 1n]);
  expect([r.first_host, r.last_host]).toEqual(['10.0.0.5', '10.0.0.5']);
});

test.each([
  ['', 'Enter an IPv4 address'],
  ['192.168.1.1', 'Missing prefix'],
  ['2001:db8::/32', 'IPv6 address'],
  ['999.1.1.1/24', 'Invalid IPv4 network'],
])('calculate_ipv4_errors %p', (text, fragment) => {
  expect(err(calculateIpv4(text))).toContain(fragment);
});

// ---- Random Address Generator ---------------------------------------------
test('random_host_stays_inside_the_given_prefix', () => {
  for (let i = 0; i < 50; i++) {
    const r = ok(randomAddress('Host in prefix', '2001:db8:abcd::/48'));
    expect(inNet(r.address, '2001:db8:abcd::/48')).toBe(true);
  }
});

test('random_blank_prefix_falls_back_to_global_unicast', () => {
  const r = ok(randomAddress('Host in prefix', '  '));
  expect(inNet(r.address, '2000::/4')).toBe(true);
  expect(r.scope).toContain('global unicast');
});

test.each([
  ['Documentation', '2001:db8::/32'],
  ['ULA', 'fd00::/8'],
])('random_fixed_ranges %p', (kind, cidr) => {
  for (let i = 0; i < 20; i++) {
    expect(inNet(ok(randomAddress(kind, '')).address, cidr)).toBe(true);
  }
});

test.each([
  ['Host in prefix', '2001:db8::', 'network with prefix'],
  ['Host in prefix', '192.168.1.0/24', 'Enter an IPv6 network'],
  ['Nonsense', '', 'Unknown generator type'],
])('random_errors %p %p', (kind, prefix, fragment) => {
  expect(err(randomAddress(kind, prefix))).toContain(fragment);
});

// ---- Prefix Converter ------------------------------------------------------
test.each([
  ['0', 2n ** 128n, 2n ** 64n],
  ['48', 2n ** 80n, 2n ** 16n],
  ['64', 1n, 1n],
  ['128', 1n, null],
])('convert_prefix_length %p', (text, _count, subnets64) => {
  const r = ok(convertPrefixLength(text));
  // Same check as the Python test: the count is 2 ** (128 - prefix).
  expect(r.count).toBe(2n ** BigInt(128 - Number(text)));
  expect(r.subnets64).toBe(subnets64);
});

test('convert_prefix_length_accepts_leading_slash', () => {
  expect(ok(convertPrefixLength('/64')).prefix).toBe(64);
});

test('convert_prefix_length_mask', () => {
  expect(ok(convertPrefixLength('64')).mask).toBe('ffff:ffff:ffff:ffff:0000:0000:0000:0000');
});

test.each(['', 'abc', '129', '-1', '64.5'])('convert_prefix_length_errors %p', (text) => {
  expect(convertPrefixLength(text)).toHaveProperty('error');
});

test('convert_address_form_round_trip', () => {
  const r = ok(convertAddressForm('2001:0db8:0000:0000:0000:0000:0000:0001'));
  expect(r.compressed).toBe('2001:db8::1');
  expect(r.exploded).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
});

test('convert_address_form_strips_a_prefix', () => {
  expect(ok(convertAddressForm('2001:db8::1/64')).compressed).toBe('2001:db8::1');
});

test('convert_address_form_rejects_bad_input', () => {
  expect(err(convertAddressForm('zzz'))).toContain('Invalid IPv6 address');
});

// ---- IPv4 -> Hex -----------------------------------------------------------
test('ipv4_to_hex', () => {
  const r = ok(ipv4ToHex('192.168.1.1'));
  expect(r.colon).toBe('c0:a8:01:01');
  expect(r.packed).toBe('c0a80101');
  expect(r.hexint).toBe('0xC0A80101');
  expect(r.decimal).toBe(3232235777n);
});

test('ipv4_to_hex_pads_low_octets', () => {
  expect(ok(ipv4ToHex('0.0.0.1')).colon).toBe('00:00:00:01');
});

test.each([
  ['', 'Enter an IPv4 address'],
  ['256.0.0.1', 'Invalid IPv4 address'],
])('ipv4_to_hex_errors %p', (text, fragment) => {
  expect(err(ipv4ToHex(text))).toContain(fragment);
});

// ---- IPv4-in-IPv6 embeddings ----------------------------------------------
test('ipv4_to_ipv6_embeddings', () => {
  // Hex, not the dotted ::ffff:1.2.3.4 form: the expected values are hex.
  const r = ok(ipv4ToIpv6('192.168.1.1'));
  expect(r.nat64).toBe('64:ff9b::c0a8:101');
  expect(r.mapped).toBe('::ffff:c0a8:101');
  expect(r.sixto4).toBe('2002:c0a8:101::/48');
  expect(r.compat).toBe('::c0a8:101');
});

test('ipv4_to_ipv6_embeddings_carry_the_right_bits', () => {
  const r = ok(ipv4ToIpv6('192.168.1.1'));
  const iv = new IPv4Address('192.168.1.1').value;
  expect(v6(r.mapped).value).toBe(v6('::ffff:192.168.1.1').value);
  expect(v6(r.nat64).value - iv).toBe(v6('64:ff9b::').value);
  expect(v6(r.compat).value).toBe(new IPv6Address(iv).value);
});

test('ipv4_to_ipv6_rejects_bad_input', () => {
  expect(err(ipv4ToIpv6('nope'))).toContain('Invalid IPv4 address');
});

// ---- Embed IPv4 in an IPv6 prefix -----------------------------------------
test('embed_places_ipv4_in_the_low_32_bits', () => {
  const r = ok(embedIpv4InPrefix('fd2b:1a9c:7e3f::/48', '172.31.16.1'));
  expect(v6(r.combined_hex).value & 0xffffffffn).toBe(new IPv4Address('172.31.16.1').value);
  expect(r.hex_colon).toBe('ac:1f:10:01');
  expect(r.hex_packed).toBe('ac1f1001');
});

test('embed_mixed_notation_parses_back_to_the_same_address', () => {
  const r = ok(embedIpv4InPrefix('fd2b:1a9c:7e3f::/48', '172.31.16.1'));
  expect(v6(r.combined_v4).value).toBe(v6(r.combined_hex).value);
});

test('embed_doc_example_is_in_the_documentation_range', () => {
  const r = ok(embedIpv4InPrefix('fd2b:1a9c:7e3f::/48', '172.31.16.1'));
  expect(inNet(r.doc_hex, '2001:db8::/32')).toBe(true);
  expect(v6(r.doc_v4).value).toBe(v6(r.doc_hex).value);
});

test.each([
  ['', '192.168.1.1', 'Enter an IPv6 prefix'],
  ['fd2b::/48', '', 'Enter an IPv4 address'],
  ['192.168.1.0/24', '192.168.1.1', 'Prefix must be IPv6'],
  ['zzz/48', '192.168.1.1', 'Invalid IPv6 prefix'],
  ['fd2b::/48', '999.1.1.1', 'Invalid IPv4 address'],
])('embed_errors %p %p', (prefix, ipv4, fragment) => {
  expect(err(embedIpv4InPrefix(prefix, ipv4))).toContain(fragment);
});

// ---- Mixed-notation helper -------------------------------------------------
test.each([
  'fd2b:1a9c:7e3f::ac1f:1001',
  '2001:db8::c0a8:101',
  '::ffff:c0a8:101',
  '2001:db8:1:2:3:4:c0a8:101',
])('ipv6_mixed_always_round_trips %p', (addr) => {
  const combined = v6(addr);
  const v4 = new IPv4Address(combined.value & 0xffffffffn);
  expect(v6(ipv6Mixed(combined, v4)).value).toBe(combined.value);
});

// ---- Spaces around the slash -----------------------------------------------
test.each(['172.31.16.1 /27', '172.31.16.1/ 27', ' 172.31.16.1  /  27 '])(
  'spaces_around_the_slash_are_ignored_ipv4 %p',
  (text) => {
    expect(ok(calculateIpv4(text)).network).toBe('172.31.16.0');
  },
);

test('spaces_around_the_slash_are_ignored_everywhere', () => {
  expect(ok(calculateIpv6('2001:db8::1 / 64')).network).toBe('2001:db8::');
  expect(ok(convertPrefixLength('/ 64')).prefix).toBe(64);
  expect(ok(convertAddressForm('2001:db8::1 /64')).compressed).toBe('2001:db8::1');
  expect(randomAddress('Host in prefix', '2001:db8:: /64')).not.toHaveProperty('error');
  expect(embedIpv4InPrefix('fd2b:1a9c:7e3f:: /48', '172.31.16.1')).not.toHaveProperty('error');
});

test('spaces_inside_an_address_are_still_rejected', () => {
  expect(calculateIpv4('172.31. 16.1/27')).toHaveProperty('error');
});

// ---- One-address tools ignore a prefix -------------------------------------
test.each(['192.0.2.4/26', '192.0.2.4 /26', '192.0.2.4/'])('one_address_tools_ignore_a_prefix %p', (text) => {
  expect(ok(ipv4ToHex(text)).ipv4).toBe('192.0.2.4');
  expect(ok(ipv4ToIpv6(text)).ipv4).toBe('192.0.2.4');
  expect(ok(embedIpv4InPrefix('fd2b::/48', text)).ipv4).toBe('192.0.2.4');
});

test('a_prefix_alone_is_still_an_error', () => {
  expect(err(ipv4ToHex('/26'))).toContain('Enter an IPv4 address');
  expect(err(ipv4ToIpv6('/26'))).toContain('Invalid IPv4 address');
});
