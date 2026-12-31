/**
 * The nine IP Toolkit tools. Seven are ported one-for-one from
 * ip-toolkit.py; BGP ASN and OSPF area (at the end) come from the Rust
 * version's src/logic.rs. Each returns a plain object; an `error` key means
 * failure, exactly as the Python functions return a dict with an "error" key.
 * Big counts are BigInt.
 *
 * Guard rail (unchanged from the desktop app): nothing here ever enumerates a
 * network. Only indexing (first, last, a random index) and the count are used.
 */
import {
  AddressValueError,
  IPv4Address,
  IPv6Address,
  ipNetwork,
  IPNetwork,
  randomBelow,
  randomBits,
  tidy,
  addressPart,
} from './ipaddress';

export type Err = { error: string };
export const isError = (r: object): r is Err => 'error' in r;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---------------------------------------------------- IPv6 Calculator ----
export type Ipv6Result = {
  network: string;
  first: string;
  last: string;
  prefixlen: number;
  num_addresses: bigint;
  compressed: string;
  exploded: string;
};

export function calculateIpv6(input: string): Ipv6Result | Err {
  const text = tidy(input);
  if (!text) return { error: 'Enter an IPv6 address with a prefix, e.g. 2001:db8::/32' };
  if (!text.includes('/')) return { error: 'Missing prefix. Use CIDR form, e.g. 2001:db8::/64' };
  let net: IPNetwork;
  try {
    net = ipNetwork(text);
  } catch (e) {
    return { error: `Invalid IPv6 network: ${message(e)}` };
  }
  if (net.version !== 6) return { error: 'That is an IPv4 address. Use the IPv4 Calculator tool.' };
  try {
    return {
      network: net.networkAddress.toString(),
      first: net.at(0n).toString(),
      last: net.at(-1n).toString(),
      prefixlen: net.prefixlen,
      num_addresses: net.numAddresses,
      compressed: net.compressed,
      exploded: net.exploded,
    };
  } catch (e) {
    // Only a zone index (fe80::%eth0/64) gets here: Python raises the same
    // message from .exploded; the app reports it instead of failing.
    return { error: `Invalid IPv6 network: ${message(e)}` };
  }
}

// ---------------------------------------------------- IPv4 Calculator ----
export type Ipv4Result = {
  network: string;
  broadcast: string;
  netmask: string;
  wildcard: string;
  prefixlen: number;
  total: bigint;
  usable: bigint;
  first_host: string;
  last_host: string;
};

export function calculateIpv4(input: string): Ipv4Result | Err {
  const text = tidy(input);
  if (!text) return { error: 'Enter an IPv4 address with a prefix, e.g. 192.168.1.0/24' };
  if (!text.includes('/')) return { error: 'Missing prefix. Use CIDR form, e.g. 192.168.1.0/24' };
  let net: IPNetwork;
  try {
    net = ipNetwork(text);
  } catch (e) {
    return { error: `Invalid IPv4 network: ${message(e)}` };
  }
  if (net.version !== 4) return { error: 'That is an IPv6 address. Use the IPv6 Calculator tool.' };
  const total = net.numAddresses;
  // /31 point-to-point (RFC 3021) and /32 single host have no network/broadcast to drop.
  const small = net.prefixlen >= 31;
  return {
    network: net.networkAddress.toString(),
    broadcast: net.broadcastAddress.toString(),
    netmask: net.netmask.toString(),
    wildcard: net.hostmask.toString(),
    prefixlen: net.prefixlen,
    total,
    usable: small ? total : total - 2n,
    first_host: net.at(small ? 0n : 1n).toString(),
    last_host: net.at(small ? -1n : -2n).toString(),
  };
}

// -------------------------------------------- Random Address Generator ----
export const RANDOM_KINDS = ['Host in prefix', 'Documentation', 'ULA'] as const;
export type RandomKind = (typeof RANDOM_KINDS)[number];
export const MAX_RANDOM = 100;

export type RandomResult = { address: string; scope: string };

export function randomAddress(kind: string, prefixText = ''): RandomResult | Err {
  let net: IPNetwork;
  let scope: string;
  try {
    if (kind === 'Host in prefix') {
      const t = tidy(prefixText);
      if (!t) {
        // Prefix optional: blank means global unicast.
        net = ipNetwork('2000::/4');
        scope = 'blank prefix -> global unicast (2000::/4)';
      } else {
        if (!t.includes('/')) return { error: 'Enter a network with prefix, e.g. 2001:db8::/64' };
        net = ipNetwork(t);
        if (net.version !== 6) return { error: 'Enter an IPv6 network, e.g. 2001:db8::/64' };
        scope = `within ${net.compressed}`;
      }
    } else if (kind === 'Documentation') {
      // RFC 3849: reserved for examples, never routed.
      net = ipNetwork('2001:db8::/32');
      scope = 'documentation range (2001:db8::/32, RFC 3849)';
    } else if (kind === 'ULA') {
      net = ipNetwork('fd00::/8');
      scope = 'unique local (fd00::/8)';
    } else {
      return { error: `Unknown generator type: ${kind}` };
    }
  } catch (e) {
    return { error: message(e) };
  }
  const idx = randomBelow(net.numAddresses); // a 128-bit index, never a list
  return { address: net.at(idx).toString(), scope };
}

// ---------------------------------------------------- Prefix Converter ----
export type PrefixLengthResult = {
  prefix: number;
  count: bigint;
  mask: string;
  subnets64: bigint | null;
};

export function convertPrefixLength(text: string): PrefixLengthResult | Err {
  const t = tidy(text).replace(/^\/+/, ''); // Python: .lstrip("/")
  if (!/^[0-9]+$/.test(t)) return { error: 'Enter a prefix length 0-128, e.g. 64' };
  const p = parseInt(t, 10);
  if (!(p >= 0 && p <= 128)) return { error: 'Prefix length must be 0-128' };
  const maskInt = p > 0 ? (1n << 128n) - (1n << BigInt(128 - p)) : 0n;
  return {
    prefix: p,
    count: 2n ** BigInt(128 - p),
    mask: new IPv6Address(maskInt).exploded,
    subnets64: p <= 64 ? 2n ** BigInt(64 - p) : null,
  };
}

export type AddressFormResult = { compressed: string; exploded: string };

export function convertAddressForm(text: string): AddressFormResult | Err {
  const t = addressPart(text);
  try {
    const a = new IPv6Address(t);
    return { compressed: a.compressed, exploded: a.exploded };
  } catch (e) {
    return { error: `Invalid IPv6 address: ${message(e)}` };
  }
}

// ---------------------------------------------------------- IPv4 → Hex ----
export type HexResult = {
  ipv4: string;
  colon: string;
  packed: string;
  hexint: string;
  decimal: bigint;
};

const hex2 = (b: number) => b.toString(16).padStart(2, '0');

export function ipv4ToHex(text: string): HexResult | Err {
  const t = addressPart(text);
  if (!t) return { error: 'Enter an IPv4 address, e.g. 192.168.1.1' };
  let v4: IPv4Address;
  try {
    v4 = new IPv4Address(t);
  } catch (e) {
    return { error: `Invalid IPv4 address: ${message(e)}` };
  }
  const octets = v4.packed.map(hex2);
  return {
    ipv4: v4.toString(),
    colon: octets.join(':'), // c0:a8:01:01
    packed: octets.join(''), // c0a80101
    hexint: '0x' + v4.value.toString(16).toUpperCase().padStart(8, '0'), // 0xC0A80101
    decimal: v4.value, // 3232235777
  };
}

// ------------------------------------------- IPv4-in-IPv6 embeddings ----
export type EmbeddingsResult = {
  ipv4: string;
  nat64: string;
  mapped: string;
  sixto4: string;
  compat: string;
};

export function ipv4ToIpv6(text: string): EmbeddingsResult | Err {
  const t = addressPart(text);
  let v4: IPv4Address;
  try {
    v4 = new IPv4Address(t);
  } catch (e) {
    return { error: `Invalid IPv4 address: ${message(e)}` };
  }
  const iv = v4.value;
  const nat64Base = new IPv6Address('64:ff9b::').value;
  return {
    ipv4: v4.toString(),
    nat64: new IPv6Address(nat64Base + iv).compressed,
    mapped: new IPv6Address(iv + 0xffff00000000n).compressed,
    sixto4: new IPv6Address((0x2002n << 112n) + (iv << 80n)).compressed + '/48',
    compat: new IPv6Address(iv).compressed,
  };
}

// --------------------------------------------- Embed IPv4 in Prefix ----
/**
 * An IPv6 address with its low 32 bits written as dotted IPv4, e.g.
 * fd2b:1a9c:7e3f::ac1f:1001 -> fd2b:1a9c:7e3f::172.31.16.1. Compresses the
 * longest zero run in the first six groups, then checks that the result
 * parses back to the same address (falling back to uncompressed if not).
 */
export function ipv6Mixed(combined: IPv6Address, v4: IPv4Address): string {
  const groups = combined.exploded.split(':').slice(0, 6);
  let start = -1;
  let length = 0;
  let i = 0;
  while (i < 6) {
    if (groups[i] === '0000') {
      let j = i;
      while (j < 6 && groups[j] === '0000') j++;
      if (j - i > length) {
        start = i;
        length = j - i;
      }
      i = j;
    } else {
      i++;
    }
  }
  const disp = groups.map((g) => g.replace(/^0+/, '') || '0');
  const v4s = v4.toString();
  let candidate: string;
  if (length >= 1) {
    const head = disp.slice(0, start).join(':') + '::' + disp.slice(start + length).join(':');
    candidate = head + (head.endsWith('::') ? v4s : ':' + v4s);
  } else {
    candidate = disp.join(':') + ':' + v4s;
  }
  try {
    if (new IPv6Address(candidate).value === combined.value) return candidate;
  } catch (e) {
    if (!(e instanceof AddressValueError)) throw e;
  }
  return groups.join(':') + ':' + v4s; // safe fallback
}

export type EmbedResult = {
  ipv4: string;
  hex_colon: string;
  hex_packed: string;
  prefix: string;
  combined_hex: string;
  combined_v4: string;
  doc_hex: string;
  doc_v4: string;
};

export function embedIpv4InPrefix(prefixText: string, ipv4Text: string): EmbedResult | Err {
  const pt = tidy(prefixText);
  const at = addressPart(ipv4Text);
  if (!pt) return { error: 'Enter an IPv6 prefix, e.g. fd2b:1a9c:7e3f::/48' };
  if (!at) return { error: 'Enter an IPv4 address, e.g. 192.168.1.1' };
  let net: IPNetwork;
  try {
    net = ipNetwork(pt);
  } catch (e) {
    return { error: `Invalid IPv6 prefix: ${message(e)}` };
  }
  if (net.version !== 6) return { error: 'Prefix must be IPv6, e.g. 2001:db8:abcd::/48' };
  let v4: IPv4Address;
  try {
    v4 = new IPv4Address(at);
  } catch (e) {
    return { error: `Invalid IPv4 address: ${message(e)}` };
  }
  const iv = v4.value;
  const combined = new IPv6Address(((net.networkAddress.value >> 32n) << 32n) | iv);

  // Illustrative example in the documentation range (RFC 3849) with random
  // subnet hextets, so users see a realistic-looking address.
  const docBase = new IPv6Address('2001:db8::').value;
  const docInt = docBase | (randomBits(16) << 80n) | (randomBits(16) << 64n);
  const doc = new IPv6Address(((docInt >> 32n) << 32n) | iv);

  const octets = v4.packed.map(hex2);
  return {
    ipv4: v4.toString(),
    hex_colon: octets.join(':'),
    hex_packed: octets.join(''),
    prefix: net.compressed,
    combined_hex: combined.compressed,
    combined_v4: ipv6Mixed(combined, v4),
    doc_hex: doc.compressed,
    doc_v4: ipv6Mixed(doc, v4),
  };
}

// -------------------------------------------------- BGP ASN Converter ----
/** What a router that only knows 16-bit ASNs sees in place of a 32-bit one (RFC 6793). */
export const AS_TRANS = 23456;

/**
 * A whole 32-bit number made of digits only, or null. Plain numbers are fine
 * here: they are exact far past 32 bits. (JavaScript's << and >> are not:
 * they work on signed 32-bit values, so the code below multiplies instead.)
 */
function digits32(text: string): number | null {
  if (!/^[0-9]+$/.test(text)) return null;
  const n = Number(text);
  return n <= 0xffffffff ? n : null;
}

const hex8 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(8, '0');

/**
 * What an AS number is set aside for. From IANA's "Special-Purpose AS
 * Numbers" and "AS Numbers" registries.
 */
export function asnRange(n: number): string {
  const within = (lo: number, hi: number) => n >= lo && n <= hi;
  if (n === 0) return 'Reserved, must not be used (RFC 7607)';
  if (n === 112) return 'AS112 project, DNS sink (RFC 7534)';
  if (n === AS_TRANS) return 'AS_TRANS, 16-bit stand-in (RFC 6793)';
  if (within(64496, 64511) || within(65536, 65551)) return 'Documentation / examples (RFC 5398)';
  if (within(64512, 65534) || within(4200000000, 4294967294)) return 'Private use (RFC 6996)';
  if (n === 65535 || n === 4294967295) return 'Reserved, last ASN (RFC 7300)';
  if (within(65552, 131071)) return 'Reserved by IANA';
  return 'Public range';
}

export type AsnResult = {
  asplain: number;
  asdot: string;
  asdot_plus: string;
  hex: string;
  /** The upper and lower 16 bits. */
  high: number;
  low: number;
  fits16: boolean;
  range: string;
};

/** Read an ASN in any notation: 65550, 1.14, 0.65000, AS65550. */
export function convertAsn(text: string): AsnResult | Err {
  const number = text.trim().replace(/^asn?/i, '').trim();
  if (!number) return { error: 'Enter an AS number, e.g. 65550 or 1.14' };
  let asn: number | null;
  if (number.includes('.')) {
    const parts = number.split('.').map(digits32);
    const [h, l] = parts;
    if (parts.length !== 2 || h === null || l === null || h > 65535 || l > 65535) {
      return { error: 'Dotted form is high.low, each 0-65535, e.g. 1.14' };
    }
    asn = h * 65536 + l;
  } else {
    asn = digits32(number);
    if (asn === null) return { error: 'An AS number is 0-4294967295, or high.low, e.g. 1.14' };
  }
  const high = Math.floor(asn / 65536);
  const low = asn % 65536;
  const fits16 = high === 0;
  return {
    asplain: asn,
    asdot: fits16 ? String(asn) : `${high}.${low}`, // plain below 65536
    asdot_plus: `${high}.${low}`, // always dotted (0.65000)
    hex: hex8(asn),
    high,
    low,
    fits16,
    range: asnRange(asn),
  };
}

// ------------------------------------------------ OSPF Area Converter ----
export type AreaResult = { area: number; dotted: string; hex: string };

/**
 * Read an OSPF area ID as decimal (10) or dotted (0.0.0.10). It is one
 * 32-bit number either way (RFC 2328, RFC 5340).
 */
export function convertArea(text: string): AreaResult | Err {
  const id = text.trim().replace(/^area/i, '').trim();
  if (!id) return { error: 'Enter an OSPF area, e.g. 10 or 0.0.0.10' };
  let area: number | null;
  if (id.includes('.')) {
    try {
      area = Number(new IPv4Address(id).value);
    } catch {
      return { error: 'Dotted form is four numbers 0-255, e.g. 0.0.0.10' };
    }
  } else {
    area = digits32(id);
    if (area === null) return { error: 'An area is 0-4294967295, or dotted, e.g. 0.0.0.10' };
  }
  return { area, dotted: new IPv4Address(BigInt(area)).toString(), hex: hex8(area) };
}
