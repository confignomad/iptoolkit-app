/**
 * The results text, checked character for character against what the
 * desktop app prints for the same input (captured from ip-toolkit.py).
 */
import {
  embeddingsOutput,
  ipv4CalculatorOutput,
  ipv4ToHexOutput,
  ipv6CalculatorOutput,
  prefixConverterOutput,
  randomGeneratorOutput,
  toPlainText,
} from '../src/lib/output';
import { pyRepr, withCommas } from '../src/lib/ipaddress';

test('IPv6 Calculator text, with the guard-rail note', () => {
  expect(toPlainText(ipv6CalculatorOutput('2001:db8::/32'))).toBe(
    [
      'Network address : 2001:db8::',
      'Prefix length   : /32',
      'First address   : 2001:db8::',
      'Last address    : 2001:db8:ffff:ffff:ffff:ffff:ffff:ffff',
      'Total addresses : 79,228,162,514,264,337,593,543,950,336',
      '',
      'Compressed      : 2001:db8::/32',
      'Exploded        : 2001:0db8:0000:0000:0000:0000:0000:0000/32',
      '',
      '(Guard rail: far too many addresses to list. This tool',
      'reports first, last and the total only; it never enumerates.)',
    ].join('\n'),
  );
});

test('IPv6 Calculator: no guard-rail note at 1,024 addresses or fewer', () => {
  expect(toPlainText(ipv6CalculatorOutput('2001:db8::/118'))).not.toContain('Guard rail');
  expect(toPlainText(ipv6CalculatorOutput('2001:db8::/117'))).toContain('Guard rail');
});

test('IPv4 Calculator text', () => {
  expect(toPlainText(ipv4CalculatorOutput('192.168.1.77/24'))).toBe(
    [
      'Network ID      : 192.168.1.0',
      'Broadcast       : 192.168.1.255',
      'Netmask         : 255.255.255.0',
      'Wildcard        : 0.0.0.255',
      'Prefix length   : /24',
      'Total addresses : 256',
      'Usable hosts    : 254',
      'Host range      : 192.168.1.1 - 192.168.1.254',
    ].join('\n'),
  );
});

test('IPv4 Calculator accepts a dotted netmask or hostmask, like Python', () => {
  expect(toPlainText(ipv4CalculatorOutput('10.1.2.3/255.255.0.0'))).toContain('Prefix length   : /16');
  expect(toPlainText(ipv4CalculatorOutput('10.1.2.3/0.0.255.255'))).toContain('Prefix length   : /16');
});

test('IPv4 → Hex text', () => {
  expect(toPlainText(ipv4ToHexOutput('192.168.1.1'))).toBe(
    [
      'IPv4 address : 192.168.1.1',
      'Hex (colon)  : c0:a8:01:01',
      'Hex (packed) : c0a80101',
      '0x form      : 0xC0A80101',
      'Decimal      : 3,232,235,777',
    ].join('\n'),
  );
});

test('Prefix Converter text, both modes', () => {
  expect(toPlainText(prefixConverterOutput('Prefix length → count & mask', '/72'))).toBe(
    [
      'Prefix length   : /72',
      'Address count   : 72,057,594,037,927,936',
      'Netmask (hex)   : ffff:ffff:ffff:ffff:ff00:0000:0000:0000',
      '/64 subnets     : n/a (prefix longer than /64)',
    ].join('\n'),
  );
  expect(toPlainText(prefixConverterOutput('Address form (compressed/exploded)', '2001:db8:0:0:1::1'))).toBe(
    'Compressed : 2001:db8::1:0:0:1\nExploded   : 2001:0db8:0000:0000:0001:0000:0000:0001',
  );
});

test('Embeddings text keeps the hex form and the dotted annotation', () => {
  const text = toPlainText(embeddingsOutput('192.168.1.1'));
  expect(text).toContain('    ::ffff:c0a8:101   ( = ::ffff:192.168.1.1 )');
  expect(text).toContain('    64:ff9b::c0a8:101   ( = 64:ff9b::192.168.1.1 )');
  expect(text.split('\n')).toHaveLength(29);
});

test('Random generator: count checks and the ULA note', () => {
  expect(toPlainText(randomGeneratorOutput('ULA', '', '0'))).toBe("'How many' must be a number 1-100.");
  expect(toPlainText(randomGeneratorOutput('ULA', '', '101'))).toBe("'How many' must be a number 1-100.");
  const text = toPlainText(randomGeneratorOutput('ULA', '', '3'));
  expect(text.split('\n')[0]).toBe('Generated 3 random address(es) -- unique local (fd00::/8):');
  expect(text).toContain('Only the fd00::/8 half');
  // A blank count means 1.
  expect(toPlainText(randomGeneratorOutput('Documentation', '', '')).split('\n')).toHaveLength(2);
});

test("Python's error wording carries over", () => {
  expect(toPlainText(ipv4ToHexOutput('256.0.0.1'))).toBe(
    "Invalid IPv4 address: Octet 256 (> 255) not permitted in '256.0.0.1'",
  );
  expect(toPlainText(ipv6CalculatorOutput('not-an-address/64'))).toBe(
    "Invalid IPv6 network: 'not-an-address/64' does not appear to be an IPv4 or IPv6 network",
  );
});

test('helpers match Python formatting', () => {
  expect(withCommas(2n ** 128n)).toBe('340,282,366,920,938,463,463,374,607,431,768,211,456');
  expect(withCommas(999)).toBe('999');
  expect(pyRepr("a'b")).toBe('"a\'b"');
  expect(pyRepr('x')).toBe("'x'");
});
