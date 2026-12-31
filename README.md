# IP Toolkit (iPhone + web)

> **Version 0.9.1 (alpha)**

The nine **IPv4, IPv6, BGP and OSPF tools** from the desktop [IP Toolkit](https://github.com/confignomad/ip-toolkit),
rebuilt as one Expo (React Native) codebase:

- **Web version** on GitHub Pages: <https://confignomad.github.io/iptoolkit-app/>. It works offline and can be added to an iPhone home screen,
  where it opens full-screen like an app.
- **iPhone app** from the same code, for the App Store later.

Same answers as the desktop app, including the 128-bit IPv6 math. Automated tests run
thousands of inputs through the original Python version, and compare the two newer tools
(BGP ASN and OSPF area) with the Rust version's output, character for character.

## Tools

Pick a tool from the picker at the top. The app opens on the **IPv6 Calculator**.

| Tool | What it does |
|------|--------------|
| **BGP ASN Converter** *(new)* | 16-bit and 32-bit AS numbers between asplain, asdot and asdot+, plus hex and what the number is reserved for. |
| **Embed IPv4 in Prefix** | Place an IPv4 into an IPv6 prefix's low 32 bits, shown in hex and dotted-IPv4 forms, with a random documentation-range example. |
| **IPv4 Calculator** | Network ID, broadcast, netmask, wildcard, usable hosts, host range (handles `/31` and `/32`). Accepts `/24`, `/255.255.255.0` or `/0.0.0.255`. |
| **IPv4 → Hex** | An IPv4 address as colon-hex (`c0:a8:01:01`), packed hex, `0x` form and decimal. |
| **IPv4-in-IPv6 Embeddings** | NAT64 and IPv4-mapped forms, plus the historical 6to4 / IPv4-compatible forms, with an explanation. |
| **IPv6 Calculator** | Network, first/last address, prefix length, total count, compressed and exploded forms. |
| **OSPF Area Converter** *(new)* | Area IDs between decimal and dotted (`10` ↔ `0.0.0.10`), plus hex. |
| **Prefix Converter** | Prefix length → address count, hex netmask and `/64` count; or compressed ↔ exploded. |
| **Random Address Generator** | 1-100 random addresses from your prefix (blank = `2000::/4`), documentation space (`2001:db8::/32`) or ULA space (`fd00::/8`). |

**On the phone:** press **Go** on the keyboard or tap the big button to run a tool. Spaces around
the `/` are ignored (`172.31.16.1 /27` works); a space inside an address is still an error.
Tools that take one IPv4 address (IPv4 → Hex, Embeddings, Embed) ignore a pasted prefix:
`192.0.2.4/26` is read as `192.0.2.4`. Results
appear in the dark monospace box. Where a line is too wide for the screen, label/value rows
stack and notes reflow instead of wrapping mid-word. **Copy** copies the exact desktop-app text.
The **ⓘ** button opens About (About / Libraries / RFCs / License).

**Guard rail (unchanged):** nothing ever lists the addresses in a network. The tools only
index (first, last, a random index) and count, so a `/8` can't freeze the phone.

> **Note:** All example IPv6 addresses in this project use the documentation prefix
> `2001:db8::/32` (RFC 3849) or ULA space (`fc00::/7`, RFC 4193). They are examples
> only. Replace them with your own addressing.

## Requirements

- **Node.js 20+** (developed on 24) and npm
- For the iPhone app later: an Apple Developer account. A Mac is optional, because EAS
  builds in the cloud.

## Run it

```bash
npm install
npm run web        # dev server in the browser (no offline support in dev)
npm start          # dev server; scan the QR code with Expo Go on an iPhone
```

## Test

```bash
npm test           # all tests
npm run parity     # just the Python comparison, with each test named
npm run typecheck
```

- `__tests__/tools-test.ts` is the desktop suite (`tests/test_ip_toolkit.py`) ported with the
  same inputs and expected answers. The desktop suite's DPI-scaling tests have no
  counterpart, because the phone and the browser scale the app themselves.
- `__tests__/output-test.ts` checks the results text line for line against the desktop app.
- `__tests__/parity-test.ts` runs 3,600 generated inputs, valid and broken, through
  `scripts/ip-toolkit.py` (via `scripts/parity.py`) and through this port, and compares the
  output. That script is a copy of the final Python release (0.8.0), kept here as the fixed
  reference because the desktop app has since moved to Rust. The test needs Python 3, and
  skips itself only when there is none. Set `IP_TOOLKIT_PY` to compare against another copy.
  One wording change is allowed for: RFC 7526 deprecated only the 6to4 anycast relays, not
  6to4 itself, so the 6to4 text follows the Rust version.
- `__tests__/rust-tools-test.ts` covers the BGP ASN and OSPF area tools, which Python never
  had: the Rust version's own test cases, plus its exact output for a set of inputs, saved in
  `__tests__/rust-output.json`.
- `__tests__/about-test.ts` keeps the About screen's version, library versions and license
  text in step with `package.json`, `node_modules` and `LICENSE`.

### One deliberate difference from Python 3.13

Python 3.13 changed how `ipaddress` writes IPv4-mapped addresses: `::ffff:192.168.1.1`
instead of `::ffff:c0a8:101`. The desktop app's tests expect the hex form (Python 3.12), and
its output already adds the dotted form beside it (`( = ::ffff:192.168.1.1 )`). The port
always writes hex. The parity test switches Python back to the 3.12 form before comparing.

## Build and publish the web version

```bash
npm run build:web  # expo export -p web, then scripts/build-pwa.mjs
npm run serve:web  # try it at http://localhost:8090/iptoolkit-app/
```

`build:web` writes `dist/` for GitHub Pages under `/iptoolkit-app/` (set in `app.json`,
`experiments.baseUrl`). `scripts/build-pwa.mjs` then adds:

- `sw.js`, a service worker that caches every file, so the app opens with no connection.
  Its cache name changes with every build. A phone picks up a new version the next time the
  app is opened online, and reloads once to show it.
- the service-worker registration in `index.html`, plus `404.html` and `.nojekyll`.

**Publishing** is automatic: `.github/workflows/pages.yml` type-checks, tests, builds and
deploys on every push to `main`.

> **Pitfall:** in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**
> (not "Deploy from a branch") before the first push, or the deploy step fails.

> **Pitfall:** if the repository is renamed from `iptoolkit-app`, change `experiments.baseUrl`
> in `app.json` to `/<repo-name>`, or every file 404s.

### Add to an iPhone home screen

1. Open the Pages URL in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it once while online. After that it works in airplane mode.

## Release on the App Store (later)

The native app uses the same code. Outline:

1. `npx eas-cli@latest login`, then `npx eas-cli@latest build:configure`.
2. Check `ios.bundleIdentifier` in `app.json` (`com.confignomad.iptoolkit` for now). It must
   be unique and can't be changed after the first App Store upload.
3. `npx eas-cli@latest build -p ios`, then `npx eas-cli@latest submit -p ios`.

`ITSAppUsesNonExemptEncryption` is already `false` (the app does no encryption), which skips
the export-compliance question on each upload.

## Project layout

```
App.tsx                     the screen: tool picker, inputs, button, results
src/lib/ipaddress.ts        port of Python's ipaddress (BigInt math, same parsing rules and errors)
src/lib/tools.ts            the nine tools (seven from ip-toolkit.py, two from the Rust version)
src/lib/output.ts           results text, line for line with the desktop app
src/lib/registry.ts         tool list: fields, button labels, which function runs
src/ui/                     ToolPicker, Segmented, ResultsBox, theme (iOS dark colors)
src/about/                  About screen and its data
public/                     index.html (home-screen tags), manifest.json, icons
scripts/build-pwa.mjs       offline support for the exported site
scripts/serve-dist.mjs      local server for dist/ under the Pages sub-path
scripts/parity.py           runs the desktop app's code for the parity test
scripts/ip-toolkit.py       final Python desktop app (0.8.0), the parity reference; don't edit
scripts/make-icons.py       draws the icons for this app and the desktop one (needs Pillow; dev only)
```

## Libraries

Everything the app ships is MIT licensed. TypeScript, a dev tool, is Apache-2.0.

| Library | Used for | License |
|---------|----------|---------|
| expo | App framework, builds | MIT |
| react-native | Native iPhone interface | MIT |
| react, react-dom | User interface | MIT |
| react-native-web | Web version | MIT |
| expo-clipboard | Copy results | MIT |
| react-native-safe-area-context | Notch and home-bar spacing | MIT |
| expo-status-bar | Status bar style | MIT |
| jest, jest-expo (dev) | Tests | MIT |
| typescript (dev) | Type checking | Apache-2.0 |

The address math is the app's own code. No networking library is used. Supporting packages
are permissive (MIT, ISC, BSD, Apache-2.0, BlueOak). The few under other terms (MPL-2.0,
CC-BY-4.0 data, `node-forge` dual BSD/GPL) are build tools only and are not in the app.

## Standards referenced

- **IPv4 / IPv6:** RFC 8200 (IPv6), 4291 (addressing), 5952 (text representation),
  4193 (ULA), 3849 (documentation), 6052 (NAT64), 3056 (6to4), 7526 (6to4 anycast
  deprecation), 4632 (CIDR), 3021 (`/31` links)
- **BGP AS numbers:** RFC 4271, 6793, 5396, 5398, 6996, 7300, 7607, 7534, 1997, 8092
- **OSPF areas:** RFC 2328, 5340

## Credits
* **Concept, Design & Testing:** Ron Staples
* **Built With:** Claude AI

## License

[MIT](LICENSE): free to use, modify and distribute, with attribution and no
warranty.
