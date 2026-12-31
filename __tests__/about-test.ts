/** Keeps the About screen honest: version, library versions and license text. */
import { readFileSync } from 'fs';
import path from 'path';

import { LIBRARIES, LICENSE_TEXT, VERSION } from '../src/about/info';
import { TOOLS, DEFAULT_TOOL_ID } from '../src/lib/registry';

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

test('version matches package.json and app.json', () => {
  const app = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8'));
  expect(VERSION.split(' ')[0]).toBe(pkg.version);
  expect(app.expo.version).toBe(pkg.version);
});

test.each(LIBRARIES.map((l) => [l.name, l]))('About lists the installed %s', (name, lib) => {
  const installed = JSON.parse(readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8'));
  expect(lib.version).toBe(installed.version);
  expect(lib.license).toBe(installed.license);
  expect(pkg.dependencies).toHaveProperty(name);
});

test('every runtime dependency is on the About screen', () => {
  const listed = new Set(LIBRARIES.map((l) => l.name));
  // @expo/metro-runtime is web build plumbing, not something the app calls.
  const missing = Object.keys(pkg.dependencies).filter((d) => !listed.has(d) && d !== '@expo/metro-runtime');
  expect(missing).toEqual([]);
});

test('License tab text is the LICENSE file', () => {
  const file = readFileSync(path.join(root, 'LICENSE'), 'utf8').replace(/\r/g, '');
  expect(LICENSE_TEXT).toBe(file);
});

test('nine tools, alphabetical, opening on the IPv6 Calculator', () => {
  const names = TOOLS.map((t) => t.name);
  expect(names).toHaveLength(9);
  expect(names).toEqual([
    'BGP ASN Converter',
    'Embed IPv4 in Prefix',
    'IPv4 Calculator',
    'IPv4 → Hex',
    'IPv4-in-IPv6 Embeddings',
    'IPv6 Calculator',
    'OSPF Area Converter',
    'Prefix Converter',
    'Random Address Generator',
  ]);
  expect(TOOLS.find((t) => t.id === DEFAULT_TOOL_ID)!.name).toBe('IPv6 Calculator');
});
