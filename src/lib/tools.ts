/**
 * The seven IP Toolkit tools, ported one-for-one from ip-toolkit.py.
 * Each returns a plain object; an `error` key means failure, exactly as the
 * Python functions return a dict with an "error" key. Big counts are BigInt.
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
