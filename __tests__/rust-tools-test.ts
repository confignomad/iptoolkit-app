/**
 * The BGP ASN and OSPF area tools, and the corrected 6to4 wording. The
 * Python version never had these; they come from the Rust version.
 *
 * rust-output.json holds the Rust version's exact output (report.rs in
 * ip-toolkit 0.9.0) for a set of inputs, so this runs without Rust.
 */
import { asnOutput, embeddingsOutput, ospfAreaOutput, Output, toPlainText } from '../src/lib/output';
import { asnRange, convertArea, convertAsn, isError } from '../src/lib/tools';
import rustOutput from './rust-output.json';

const RUN: Record<string, (text: string) => Output> = {
  asn: asnOutput,
  area: ospfAreaOutput,
  embed: embeddingsOutput,
};

test.each(rustOutput.map((c) => [c.tool, c.input, c.output]))('same text as Rust: %s %p', (tool, input, output) => {
  expect(toPlainText(RUN[tool](input))).toBe(output);
});

// ---- The same cases as src/logic_tests.rs ----------------------------------
test.each([
  ['65546', 65546, '1.10', '1.10'], // the RFC 5396 example
  ['1.10', 65546, '1.10', '1.10'],
  ['AS65000', 65000, '65000', '0.65000'],
  ['asn 0.65000', 65000, '65000', '0.65000'],
  ['65535', 65535, '65535', '0.65535'],
  ['65536', 65536, '1.0', '1.0'],
  ['4294967295', 4294967295, '65535.65535', '65535.65535'],
])('asn_notations %p', (text, asplain, asdot, asdot_plus) => {
  expect(convertAsn(text)).toMatchObject({ asplain, asdot, asdot_plus });
});

test.each([
  [0, '7607'], [1, 'Public'], [112, '7534'], [23455, 'Public'], [23456, 'AS_TRANS'],
  [64495, 'Public'], [64496, '5398'], [64511, '5398'], [64512, 'Private'],
  [65534, 'Private'], [65535, '7300'], [65536, '5398'], [65551, '5398'],
  [65552, 'IANA'], [131071, 'IANA'], [131072, 'Public'], [4199999999, 'Public'],
  [4200000000, 'Private'], [4294967294, 'Private'], [4294967295, '7300'],
])('asn_range_edges %p', (n, part) => {
  expect(asnRange(n)).toContain(part);
});

test.each(['', 'AS', '4294967296', '1.65536', '65536.1', '1.2.3', '1.', '.1', '-1', '+1', 'abc'])(
  'asn_errors %p',
  (bad) => expect(isError(convertAsn(bad))).toBe(true),
);

test.each([
  ['0', 0], ['0.0.0.0', 0], ['10', 10], ['0.0.0.10', 10], ['area 10', 10],
  ['255', 255], ['256', 256], ['0.0.1.0', 256], ['10.0.0.0', 167772160],
  ['4294967295', 4294967295], ['255.255.255.255', 4294967295],
])('ospf_areas %p', (text, area) => {
  expect(convertArea(text)).toMatchObject({ area });
});

test.each(['', 'area', '4294967296', '10.0', '0.0.0.256', '0.0.0.0.1', '-1', '+1', 'x'])(
  'ospf_area_errors %p',
  (bad) => expect(isError(convertArea(bad))).toBe(true),
);
