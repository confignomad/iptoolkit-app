/**
 * Everything the About screen shows. __tests__/about-test.ts checks the
 * version against package.json, the library versions against what is
 * installed, and LICENSE_TEXT against the LICENSE file, so they can't drift.
 */
export const APP_NAME = 'IP Toolkit';
export const TAGLINE = 'IPv4, IPv6, BGP and OSPF tools';
export const VERSION = '0.9.0 (alpha)';
/** When the IP Toolkit project was first drafted. Fixed for the life of the project. */
export const FIRST_DRAFT = 'Thursday, June 25, 2026';
export const GITHUB_URL = 'https://github.com/confignomad/iptoolkit-app';
export const GITHUB_LABEL = 'github.com/confignomad/iptoolkit-app';
export const LICENSE_NAME = 'MIT';

/** Main libraries: name, version, what it does, license. */
export const LIBRARIES: { name: string; version: string; purpose: string; license: string }[] = [
  { name: 'expo', version: '58.1.1', purpose: 'App framework, builds', license: 'MIT' },
  { name: 'react-native', version: '0.88.1', purpose: 'Native iPhone interface', license: 'MIT' },
  { name: 'react', version: '19.3.0', purpose: 'User interface', license: 'MIT' },
  { name: 'react-native-web', version: '0.21.4', purpose: 'Web version', license: 'MIT' },
  { name: 'react-dom', version: '19.3.0', purpose: 'Web version', license: 'MIT' },
  { name: 'expo-clipboard', version: '58.0.4', purpose: 'Copy results', license: 'MIT' },
  { name: 'react-native-safe-area-context', version: '5.11.1', purpose: 'Notch and home-bar spacing', license: 'MIT' },
  { name: 'expo-status-bar', version: '58.0.5', purpose: 'Status bar style', license: 'MIT' },
];

const versionOf = (name: string) => LIBRARIES.find((l) => l.name === name)!.version;
/** e.g. "Expo SDK 58 · React Native 0.88" */
export const RUNTIME = `Expo SDK ${versionOf('expo').split('.')[0]} · React Native ${versionOf('react-native')
  .split('.')
  .slice(0, 2)
  .join('.')}`;

export const RFCS: [string, string][] = [
  ['RFC 8200', 'Internet Protocol, Version 6 (IPv6) Specification'],
  ['RFC 4291', 'IPv6 Addressing Architecture'],
  ['RFC 5952', 'Recommendation for IPv6 Address Text Representation'],
  ['RFC 4193', 'Unique Local IPv6 Unicast Addresses'],
  ['RFC 3849', 'IPv6 Address Prefix Reserved for Documentation'],
  ['RFC 6052', 'IPv6 Addressing of IPv4/IPv6 Translators (NAT64)'],
  ['RFC 3056', 'Connection of IPv6 Domains via IPv4 Clouds (6to4)'],
  ['RFC 7526', 'Deprecating the Anycast Prefix for 6to4 Relay Routers'],
  ['RFC 4632', 'Classless Inter-Domain Routing (CIDR)'],
  ['RFC 3021', 'Using 31-Bit Prefixes on IPv4 Point-to-Point Links'],
  // BGP AS numbers
  ['RFC 4271', 'A Border Gateway Protocol 4 (BGP-4)'],
  ['RFC 6793', 'BGP Support for Four-Octet AS Number Space'],
  ['RFC 5396', 'Textual Representation of AS Numbers'],
  ['RFC 5398', 'AS Number Reservation for Documentation Use'],
  ['RFC 6996', 'AS Reservation for Private Use'],
  ['RFC 7300', 'Reservation of Last AS Numbers'],
  ['RFC 7607', 'Codification of AS 0 Processing'],
  ['RFC 7534', 'AS112 Nameserver Operations'],
  ['RFC 1997', 'BGP Communities Attribute'],
  ['RFC 8092', 'BGP Large Communities Attribute'],
  // OSPF areas
  ['RFC 2328', 'OSPF Version 2'],
  ['RFC 5340', 'OSPF for IPv6 (OSPFv3)'],
];

export const LICENSE_TEXT = `MIT License

Copyright (c) 2026 Ron Staples

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
