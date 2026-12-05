/**
 * A small port of the parts of Python's `ipaddress` module that IP Toolkit
 * uses. All address math is done with BigInt, so 128-bit IPv6 values are
 * exact. Parsing rules and error messages follow CPython 3.12, so the app
 * accepts and rejects exactly what the Python version did and explains a
 * rejection in the same words.
 *
 * One deliberate choice: IPv4-mapped addresses (::ffff:0:0/96) are written in
 * hex (::ffff:c0a8:101), as Python 3.12 and RFC 5952's default form do.
 * Python 3.13 switched str() to the dotted form (::ffff:192.168.1.1); the
 * desktop app's tests expect hex, so the port keeps hex.
 */

export class AddressValueError extends Error {}
export class NetmaskValueError extends Error {}

const IPV4_ALL_ONES = (1n << 32n) - 1n;
const IPV6_ALL_ONES = (1n << 128n) - 1n;
const HEX_DIGITS = /^[0-9a-fA-F]*$/;
const DEC_DIGITS = /^[0-9]+$/;

/** Python's repr() of a str: single quotes unless the text holds a ' and no ". */
export function pyRepr(s: string): string {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let out = '';
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += '\\' + ch;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) out += '\\x' + code.toString(16).padStart(2, '0');
    else out += ch;
  }
  return quote + out + quote;
}

/** Python's str.strip(): trims Unicode whitespace, like JS trim(). */
export const strip = (s: string) => s.trim();

/**
 * strip(), and drop spaces around the '/' ("172.31.16.1 /27" -> "172.31.16.1/27"),
 * which are easy to type on a phone. Same as tidy() in ip-toolkit.py.
 */
export const tidy = (s: string) => strip(s).replace(/\s*\/\s*/g, '/');

/**
 * The address part of what was typed, for tools that take one address:
 * "192.0.2.4 /26" -> "192.0.2.4" (the prefix means nothing there).
 * Same as address_part() in ip-toolkit.py.
 */
export const addressPart = (s: string) => tidy(s).split('/')[0];

/** Thousands separators, like Python's f"{n:,}". */
export function withCommas(n: bigint | number): string {
  const s = BigInt(n).toString();
  const neg = s.startsWith('-');
  const digits = neg ? s.slice(1) : s;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return neg ? '-' + grouped : grouped;
}

// ---------------------------------------------------------------- IPv4 ----
function parseOctet(octet: string): bigint {
  if (!octet) throw new Error('Empty octet not permitted');
  if (!DEC_DIGITS.test(octet)) throw new Error(`Only decimal digits permitted in ${pyRepr(octet)}`);
  if (octet.length > 3) throw new Error(`At most 3 characters permitted in ${pyRepr(octet)}`);
  if (octet !== '0' && octet[0] === '0') {
    throw new Error(`Leading zeros are not permitted in ${pyRepr(octet)}`);
  }
  const value = parseInt(octet, 10);
  if (value > 255) throw new Error(`Octet ${value} (> 255) not permitted`);
  return BigInt(value);
}

function ipv4IntFromString(text: string): bigint {
  if (!text) throw new AddressValueError('Address cannot be empty');
  const octets = text.split('.');
  if (octets.length !== 4) throw new AddressValueError(`Expected 4 octets in ${pyRepr(text)}`);
  try {
    return octets.reduce((acc, o) => (acc << 8n) | parseOctet(o), 0n);
  } catch (e) {
    throw new AddressValueError(`${(e as Error).message} in ${pyRepr(text)}`);
  }
}

export class IPv4Address {
  readonly version = 4;
  readonly value: bigint;

  constructor(input: string | bigint) {
    if (typeof input === 'bigint') {
      if (input < 0n || input > IPV4_ALL_ONES) {
        throw new AddressValueError(`${input} (< 0) or (> 2**32-1) is not permitted as an IPv4 address`);
      }
      this.value = input;
      return;
    }
    if (input.includes('/')) throw new AddressValueError(`Unexpected '/' in ${pyRepr(input)}`);
    this.value = ipv4IntFromString(input);
  }

  /** The four bytes, high first (Python's .packed). */
  get packed(): number[] {
    return [24n, 16n, 8n, 0n].map((s) => Number((this.value >> s) & 0xffn));
  }

  toString(): string {
    return this.packed.join('.');
  }
}

// ---------------------------------------------------------------- IPv6 ----
const HEXTET_COUNT = 8;

function parseHextet(hextet: string): bigint {
  if (!HEX_DIGITS.test(hextet)) throw new Error(`Only hex digits permitted in ${pyRepr(hextet)}`);
  if (hextet.length > 4) throw new Error(`At most 4 characters permitted in ${pyRepr(hextet)}`);
  if (!hextet) throw new Error("invalid literal for int() with base 16: ''");
  return BigInt(parseInt(hextet, 16));
}

/** Python's str.split(sep, maxsplit): at most maxsplit cuts, the remainder kept whole. */
function pySplit(text: string, sep: string, maxsplit: number): string[] {
  const parts = text.split(sep);
  if (parts.length <= maxsplit + 1) return parts;
  return [...parts.slice(0, maxsplit), parts.slice(maxsplit).join(sep)];
}

function ipv6IntFromString(text: string): bigint {
  if (!text) throw new AddressValueError('Address cannot be empty');
  if (text.length > 45) {
    const shown = text.length > 100
      ? `${text.slice(0, 45)}(${text.length - 90} chars elided)${text.slice(-45)}`
      : text;
    throw new AddressValueError(`At most 45 characters expected in ${pyRepr(shown)}`);
  }
  // Python splits with maxsplit=9: with too many colons, the last part keeps
  // the rest (colons included), which decides the error message reported.
  const parts = pySplit(text, ':', HEXTET_COUNT + 1);
  if (parts.length < 3) throw new AddressValueError(`At least 3 parts expected in ${pyRepr(text)}`);

  // An IPv4-style suffix (::ffff:1.2.3.4) becomes two hextets.
  if (parts[parts.length - 1].includes('.')) {
    let v4: bigint;
    try {
      v4 = new IPv4Address(parts.pop()!).value;
    } catch (e) {
      throw new AddressValueError(`${(e as Error).message} in ${pyRepr(text)}`);
    }
    parts.push(((v4 >> 16n) & 0xffffn).toString(16));
    parts.push((v4 & 0xffffn).toString(16));
  }

  if (parts.length > HEXTET_COUNT + 1) {
    throw new AddressValueError(`At most ${HEXTET_COUNT} colons permitted in ${pyRepr(text)}`);
  }

  // Ignoring the ends, an empty part marks the '::' (a skipped run of zeros).
  let skip: number | null = null;
  for (let i = 1; i < parts.length - 1; i++) {
    if (!parts[i]) {
      if (skip !== null) throw new AddressValueError(`At most one '::' permitted in ${pyRepr(text)}`);
      skip = i;
    }
  }

  let hi: number;
  let lo: number;
  let skipped: number;
  if (skip !== null) {
    hi = skip;
    lo = parts.length - skip - 1;
    if (!parts[0]) {
      hi -= 1;
      if (hi) throw new AddressValueError(`Leading ':' only permitted as part of '::' in ${pyRepr(text)}`);
    }
    if (!parts[parts.length - 1]) {
      lo -= 1;
      if (lo) throw new AddressValueError(`Trailing ':' only permitted as part of '::' in ${pyRepr(text)}`);
    }
    skipped = HEXTET_COUNT - (hi + lo);
    if (skipped < 1) {
      throw new AddressValueError(
        `Expected at most ${HEXTET_COUNT - 1} other parts with '::' in ${pyRepr(text)}`);
    }
  } else {
    if (parts.length !== HEXTET_COUNT) {
      throw new AddressValueError(`Exactly ${HEXTET_COUNT} parts expected without '::' in ${pyRepr(text)}`);
    }
    if (!parts[0]) throw new AddressValueError(`Leading ':' only permitted as part of '::' in ${pyRepr(text)}`);
    if (!parts[parts.length - 1]) {
      throw new AddressValueError(`Trailing ':' only permitted as part of '::' in ${pyRepr(text)}`);
    }
    hi = parts.length;
    lo = 0;
    skipped = 0;
  }

  try {
    let value = 0n;
    for (let i = 0; i < hi; i++) value = (value << 16n) | parseHextet(parts[i]);
    value <<= 16n * BigInt(skipped);
    for (let i = parts.length - lo; i < parts.length; i++) value = (value << 16n) | parseHextet(parts[i]);
    return value;
  } catch (e) {
    throw new AddressValueError(`${(e as Error).message} in ${pyRepr(text)}`);
  }
}

/** The eight hextets of a 128-bit value, as numbers. */
function hextets(value: bigint): number[] {
  const out: number[] = [];
  for (let i = 7; i >= 0; i--) out.push(Number((value >> BigInt(i * 16)) & 0xffffn));
  return out;
}

/** RFC 5952 text: lowercase, no leading zeros, longest zero run (2+) as '::'. */
function compressV6(value: bigint): string {
  const parts = hextets(value).map((h) => h.toString(16));
  let bestStart = -1;
  let bestLen = 0;
  let start = -1;
  let len = 0;
  parts.forEach((p, i) => {
    if (p === '0') {
      if (start < 0) start = i;
      len += 1;
      if (len > bestLen) {
        bestStart = start;
        bestLen = len;
      }
    } else {
      start = -1;
      len = 0;
    }
  });
  if (bestLen > 1) {
    const end = bestStart + bestLen;
    const head = parts.slice(0, bestStart).join(':');
    const tail = parts.slice(end).join(':');
    return `${head}::${tail}`;
  }
  return parts.join(':');
}

function explodeV6(value: bigint): string {
  return value.toString(16).padStart(32, '0').match(/.{4}/g)!.join(':');
}

export class IPv6Address {
  readonly version = 6;
  readonly value: bigint;
  /** Zone index after '%' (fe80::1%eth0), kept as Python 3.9+ does. */
  readonly scopeId: string | null = null;

  constructor(input: string | bigint) {
    if (typeof input === 'bigint') {
      if (input < 0n || input > IPV6_ALL_ONES) {
        throw new AddressValueError(`${input} (< 0) or (> 2**128-1) is not permitted as an IPv6 address`);
      }
      this.value = input;
      return;
    }
    if (input.includes('/')) throw new AddressValueError(`Unexpected '/' in ${pyRepr(input)}`);
    const pct = input.indexOf('%');
    let addr = input;
    if (pct >= 0) {
      const scope = input.slice(pct + 1);
      if (!scope || scope.includes('%')) {
        throw new AddressValueError(`Invalid IPv6 address: "${pyRepr(input)}"`);
      }
      addr = input.slice(0, pct);
      this.scopeId = scope;
    }
    this.value = ipv6IntFromString(addr);
  }

  get compressed(): string {
    const s = compressV6(this.value);
    return this.scopeId ? `${s}%${this.scopeId}` : s;
  }

  /**
   * Full eight-group form. Python re-parses str(self) here, so an address
   * carrying a zone index fails the same way it does in Python.
   */
  get exploded(): string {
    if (this.scopeId) ipv6IntFromString(this.compressed);
    return explodeV6(this.value);
  }

  toString(): string {
    return this.compressed;
  }
}

// ------------------------------------------------------------- networks ---
type Address = IPv4Address | IPv6Address;

function prefixFromPrefixString(text: string, max: number): number {
  if (!DEC_DIGITS.test(text)) throw new NetmaskValueError(`${pyRepr(text)} is not a valid netmask`);
  const p = parseInt(text, 10);
  if (!(p >= 0 && p <= max)) throw new NetmaskValueError(`${pyRepr(text)} is not a valid netmask`);
  return p;
}

/** Prefix length of a contiguous-ones mask, or null if it has gaps. */
function prefixFromMaskInt(mask: bigint, bits: number): number | null {
  let trailingZeros = 0;
  while (trailingZeros < bits && ((mask >> BigInt(trailingZeros)) & 1n) === 0n) trailingZeros++;
  const prefix = bits - trailingZeros;
  const expected = prefix === 0 ? 0n : ((1n << BigInt(bits)) - 1n) ^ ((1n << BigInt(trailingZeros)) - 1n);
  return mask === expected ? prefix : null;
}

function ipv4PrefixFromString(text: string): number {
  try {
    return prefixFromPrefixString(text, 32);
  } catch {
    // Not a number: try a dotted netmask (255.255.255.0), then a hostmask (0.0.0.255).
    let maskInt: bigint;
    try {
      maskInt = ipv4IntFromString(text);
    } catch {
      throw new NetmaskValueError(`${pyRepr(text)} is not a valid netmask`);
    }
    const asNetmask = prefixFromMaskInt(maskInt, 32);
    if (asNetmask !== null) return asNetmask;
    const asHostmask = prefixFromMaskInt(maskInt ^ IPV4_ALL_ONES, 32);
    if (asHostmask !== null) return asHostmask;
    throw new NetmaskValueError(`${pyRepr(text)} is not a valid netmask`);
  }
}

function splitAddrPrefix(text: string): [string, string | null] {
  const parts = text.split('/');
  if (parts.length > 2) throw new AddressValueError(`Only one '/' permitted in ${pyRepr(text)}`);
  return [parts[0], parts.length === 2 ? parts[1] : null];
}

export class IPNetwork {
  readonly version: 4 | 6;
  readonly bits: number;
  readonly prefixlen: number;
  readonly networkAddress: Address;

  /** Python's ipaddress.ip_network(text, strict=False). */
  constructor(text: string) {
    try {
      const [addr, mask] = splitAddrPrefix(text);
      const a = new IPv4Address(addr);
      this.version = 4;
      this.bits = 32;
      this.prefixlen = mask === null ? 32 : ipv4PrefixFromString(mask);
      this.networkAddress = new IPv4Address(a.value & this.netmaskInt);
      return;
    } catch (e) {
      if (!(e instanceof AddressValueError || e instanceof NetmaskValueError)) throw e;
    }
    try {
      const [addr, mask] = splitAddrPrefix(text);
      const a = new IPv6Address(addr);
      this.version = 6;
      this.bits = 128;
      this.prefixlen = mask === null ? 128 : prefixFromPrefixString(mask, 128);
      const masked = a.value & this.netmaskInt;
      // Python keeps the zone index only when no host bits had to be cleared.
      this.networkAddress = masked === a.value ? a : new IPv6Address(masked);
      return;
    } catch (e) {
      if (!(e instanceof AddressValueError || e instanceof NetmaskValueError)) throw e;
    }
    throw new Error(`${pyRepr(text)} does not appear to be an IPv4 or IPv6 network`);
  }

  private get allOnes(): bigint {
    return this.version === 4 ? IPV4_ALL_ONES : IPV6_ALL_ONES;
  }

  get netmaskInt(): bigint {
    return this.allOnes ^ (this.allOnes >> BigInt(this.prefixlen));
  }

  get hostmaskInt(): bigint {
    return this.allOnes >> BigInt(this.prefixlen);
  }

  get numAddresses(): bigint {
    return 1n << BigInt(this.bits - this.prefixlen);
  }

  private make(value: bigint): Address {
    return this.version === 4 ? new IPv4Address(value) : new IPv6Address(value);
  }

  /** net[n] in Python: negative n counts back from the last address. Never enumerates. */
  at(n: bigint): Address {
    const count = this.numAddresses;
    const base = this.networkAddress.value;
    if (n >= 0n) {
      if (n >= count) throw new RangeError('address out of range');
      return this.make(base + n);
    }
    if (-n > count) throw new RangeError('address out of range');
    return this.make(base + count + n);
  }

  get broadcastAddress(): Address {
    return this.make(this.networkAddress.value | this.hostmaskInt);
  }

  get netmask(): Address {
    return this.make(this.netmaskInt);
  }

  get hostmask(): Address {
    return this.make(this.hostmaskInt);
  }

  get compressed(): string {
    return `${this.networkAddress.toString()}/${this.prefixlen}`;
  }

  get exploded(): string {
    if (this.version === 4) return this.compressed;
    const addr = this.networkAddress as IPv6Address;
    return `${addr.exploded}/${this.prefixlen}`;
  }

  contains(addr: Address): boolean {
    return addr.version === this.version && (addr.value & this.netmaskInt) === this.networkAddress.value;
  }
}

/** ipaddress.ip_network(text, strict=False). */
export const ipNetwork = (text: string) => new IPNetwork(text);

// -------------------------------------------------------------- random ---
let randomSource: ((n: bigint) => bigint) | null = null;

/** Tests only: replace the random source so results can be compared with Python. */
export function setRandomSource(fn: ((n: bigint) => bigint) | null): void {
  randomSource = fn;
}

/** Uniform random BigInt in [0, n) (Python's random.randrange(n)). */
export function randomBelow(n: bigint): bigint {
  if (n <= 0n) throw new RangeError('empty range');
  if (randomSource) return randomSource(n);
  if (n === 1n) return 0n;
  const bits = (n - 1n).toString(2).length;
  const words = Math.ceil(bits / 32);
  const excess = BigInt(words * 32 - bits);
  for (;;) {
    const buf = new Uint32Array(words);
    const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
    if (c?.getRandomValues) c.getRandomValues(buf);
    else for (let i = 0; i < words; i++) buf[i] = Math.floor(Math.random() * 0x100000000);
    let v = 0n;
    for (const w of buf) v = (v << 32n) | BigInt(w);
    v >>= excess; // keep exactly `bits` bits, then reject out-of-range draws
    if (v < n) return v;
  }
}

/** random.getrandbits(k). */
export const randomBits = (k: number) => randomBelow(1n << BigInt(k));
