/**
 * Parity with the desktop app: thousands of inputs, valid and broken, run
 * through ip-toolkit.py (scripts/parity.py) and through the port, and the
 * full output text compared character for character.
 *
 * The reference is scripts/ip-toolkit.py, a copy of the final Python release
 * (0.8.0). IP_TOOLKIT_PY can point at another copy. Skipped only when there
 * is no Python; a missing script is a failure, so it can't go unnoticed.
 */
import { spawnSync } from 'child_process';
import path from 'path';

import { setRandomSource } from '../src/lib/ipaddress';
import {
  embeddingsOutput,
  embedOutput,
  ipv4CalculatorOutput,
  ipv4ToHexOutput,
  ipv6CalculatorOutput,
  Output,
  prefixConverterOutput,
  randomGeneratorOutput,
  toPlainText,
} from '../src/lib/output';

const PY_APP = process.env.IP_TOOLKIT_PY ?? path.resolve(__dirname, '../scripts/ip-toolkit.py');
const PYTHON = [process.env.PYTHON, 'python3', 'python', 'py'].find(
  (cmd) => cmd && spawnSync(cmd, ['-c', 'import sys'], { encoding: 'utf8' }).status === 0,
);
const canRun = PYTHON !== undefined;

/**
 * The one deliberate wording change since Python 0.8.0, made in the Rust
 * version: RFC 7526 deprecated only the 6to4 anycast relays, not 6to4 itself.
 */
const correct6to4 = (text: string) =>
  text
    .replace('(RFC 3056; obsoleted by RFC 7526)', '(RFC 3056; anycast relays deprecated by RFC 7526)')
    .replace('over an IPv4-only network. Deprecated.', 'over an IPv4-only network.');

// ---- the same deterministic sequence as scripts/parity.py ------------------
const MULT = 0x9e3779b97f4a7c15f39cc0605cedc835n;
let counter = 0n;
const detBelow = (n: bigint) => {
  counter += 1n;
  return (MULT * counter) % n;
};

// ---- input generator (seeded, so a failure always reproduces) --------------
// PARITY_SEED picks another set of inputs: PARITY_SEED=7 npm run parity
let seed = Number(process.env.PARITY_SEED ?? 20261205);
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));

function octet(): string {
  return pick(['0', '1', '10', '127', '172', '192', '255', '256', '999', '01', '007', '', 'a', String(int(0, 300))]);
}
function ipv4(): string {
  const n = rnd() < 0.85 ? 4 : pick([3, 5]);
  return Array.from({ length: n }, octet).join('.');
}
function hextet(): string {
  return pick(['0', '0000', '1', 'db8', '2001', 'fd2b', 'ffff', 'FFFF', 'c0a8', 'abcde', 'g1', '64', 'ff9b', int(0, 65535).toString(16)]);
}
function ipv6(): string {
  const n = int(1, 9);
  const parts = Array.from({ length: n }, hextet);
  if (rnd() < 0.6) parts.splice(int(0, n), 0, ''); // a '::'
  if (rnd() < 0.1) parts.splice(int(0, n), 0, '');
  let s = parts.join(':');
  if (s.startsWith(':') && !s.startsWith('::')) s = ':' + s;
  if (s.endsWith(':') && !s.endsWith('::')) s += ':';
  if (rnd() < 0.15) s = s.replace(/:[^:]*$/, ':' + ipv4());
  if (rnd() < 0.05) s += pick(['%eth0', '%', '%1%2']);
  return pick([s, s, s, s.toUpperCase(), ` ${s} `]);
}
function prefix(max: number): string {
  return pick([String(int(0, max)), String(int(0, max)), String(max + 1), '', '-1', '024', 'x', '255.255.255.0', '0.0.0.255', '255.0.255.0']);
}
/** The slash, sometimes with spaces around it (as typed on a phone). */
const slash = () => pick(['/', '/', '/', ' /', '/ ', ' / ', '  /	']);
const cidr4 = () => `${ipv4()}${slash()}${prefix(32)}`;
const cidr6 = () => `${ipv6()}${slash()}${prefix(128)}`;
/** An address with a prefix pasted on (the one-address tools ignore it). */
const withPrefix = () => `${ipv4()}${slash()}${prefix(32)}`;
const anything = () => pick([cidr4(), cidr6(), ipv4(), ipv6(), '', '   ', 'hello', '1.2.3.4/24/8', '::/0', '::1/128']);

type Case = { tool: string; inputs: Record<string, string>; run: () => Output };

function makeCases(): Case[] {
  const cases: Case[] = [];
  const add = (tool: string, inputs: Record<string, string>, run: () => Output) =>
    cases.push({ tool, inputs, run });

  for (let i = 0; i < 600; i++) {
    const t = pick([cidr6, cidr6, cidr6, anything])();
    add('_do_subnet', { s_entry: t }, () => ipv6CalculatorOutput(t));
  }
  for (let i = 0; i < 600; i++) {
    const t = pick([cidr4, cidr4, cidr4, anything])();
    add('_do_ipv4', { i_entry: t }, () => ipv4CalculatorOutput(t));
  }
  for (let i = 0; i < 400; i++) {
    const t = pick([ipv4, ipv4, withPrefix, anything])();
    add('_do_v4hex', { h_entry: t }, () => ipv4ToHexOutput(t));
    const u = pick([ipv4, ipv4, withPrefix, anything])();
    add('_do_v4to6', { v_entry: u }, () => embeddingsOutput(u));
  }
  const modes = ['Prefix length → count & mask', 'Address form (compressed/exploded)'];
  for (let i = 0; i < 600; i++) {
    const mode = pick(modes);
    const v = mode === modes[0] ? pick([prefix(128), `/${prefix(128)}`, `${slash()}${prefix(128)}`, ' 64 ', '64.5', 'abc']) : pick([ipv6, ipv6, cidr6, anything])();
    add('_do_prefix', { p_mode: mode, p_entry: v }, () => prefixConverterOutput(mode, v));
  }
  const kinds = ['Host in prefix', 'Documentation', 'ULA'];
  for (let i = 0; i < 400; i++) {
    const kind = pick(kinds);
    const p = pick(['', '  ', cidr6(), cidr6(), ipv6(), cidr4(), '2001:db8::/64', '::/0', '2001:db8::/128', '::ffff:0:0/96']);
    const n = pick(['', '1', '3', String(int(1, 100)), '0', '101', 'x', ' 5 ']);
    add('_do_random', { r_kind: kind, r_prefix: p, r_count: n }, () => randomGeneratorOutput(kind, p, n));
  }
  for (let i = 0; i < 600; i++) {
    const p = pick([cidr6, cidr6, cidr6, anything, () => '::ffff:0:0/96', () => '64:ff9b::/96'])();
    const a = pick([ipv4, ipv4, ipv4, withPrefix, anything])();
    add('_do_embed', { e_prefix: p, e_ipv4: a }, () => embedOutput(p, a));
  }
  return cases;
}

(canRun ? describe : describe.skip)('parity with ip-toolkit.py', () => {
  const cases = makeCases();
  let python: ({ text: string } | { exception: string })[] = [];

  beforeAll(() => {
    const payload = JSON.stringify(cases.map(({ tool, inputs }) => ({ tool, inputs })));
    const res = spawnSync(PYTHON!, [path.join(__dirname, '../scripts/parity.py'), PY_APP], {
      input: payload,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    if (res.status !== 0) throw new Error(`parity.py failed: ${res.stderr}`);
    python = JSON.parse(res.stdout);
  });

  afterAll(() => setRandomSource(null));

  test(`${cases.length} generated inputs give identical output`, () => {
    setRandomSource(detBelow);
    const mismatches: string[] = [];
    cases.forEach((c, i) => {
      counter = 0n;
      const ours = toPlainText(c.run());
      const theirs = python[i];
      const same = 'text' in theirs
        ? ours === correct6to4(theirs.text)
        // Python raised (a zone index like fe80::%eth0/64): the port reports
        // the same reason as an error instead of crashing.
        : ours.endsWith(theirs.exception);
      if (!same && mismatches.length < 10) {
        mismatches.push(`${c.tool} ${JSON.stringify(c.inputs)}\n  python: ${JSON.stringify(theirs)}\n  port:   ${JSON.stringify(ours)}`);
      }
    });
    expect(mismatches).toEqual([]);
  });

  // Only for the default inputs: another PARITY_SEED may happen to draw one outcome for a tool.
  (process.env.PARITY_SEED ? test.skip : test)('the generator covers both successes and errors for every tool', () => {
    const byTool = new Map<string, Set<boolean>>();
    cases.forEach((c) => {
      const out = c.run();
      byTool.set(c.tool, (byTool.get(c.tool) ?? new Set()).add(out.error));
    });
    for (const [, outcomes] of byTool) expect(outcomes.size).toBe(2);
  });
});
