# CLAUDE.md: ip-toolkit-app

GitHub: `confignomad/iptoolkit-app` (no hyphen after "ip"; the local folder has one).
Site: https://confignomad.github.io/iptoolkit-app/

Expo (React Native) port of the IP Toolkit desktop app. One codebase: web
version on GitHub Pages now (offline PWA), iPhone App Store build later.

## Rules for this project

- **Results must match the desktop app.** Any change to `src/lib/` must keep
  `npm test` green, including `__tests__/parity-test.ts`, which compares against
  `scripts/ip-toolkit.py`. That is a copy of the final Python release (0.8.0, no longer
  supported), kept as the fixed reference: don't edit it.
- **BGP ASN and OSPF area come from the Rust version** (`../ip-toolkit/`, now Rust), not
  Python. `__tests__/rust-tools-test.ts` compares them with the Rust version's exact output,
  saved in `__tests__/rust-output.json`. If the Rust text changes, change both.
- **6to4 wording follows Rust**: RFC 7526 deprecated only the anycast relays, not 6to4
  itself. `correct6to4` in the parity test allows for it; keep it the only exception.
- OSPF area IDs have always been 32-bit. Areas 0-255 are not an older format.
- IPv4-mapped addresses stay in **hex** (Python 3.12 form). See README, "One deliberate
  difference from Python 3.13".
- App icon and favicon = "IP" on a toolbox (Ron's choice), the same in the desktop app. Don't edit
  the images: change `scripts/make-icons.py` and run it for both apps
  (`python scripts/make-icons.py ../ip-toolkit/assets`).
- **No address enumeration**, ever: index and count only (the guard rail).
- Use `npx expo install <pkg>` to add packages (on Windows, dev deps need
  `npx expo install <pkg> -- --dev`, then check they actually landed in devDependencies).
  State each new package's license, checked in `node_modules/<pkg>/package.json` or on npm.
  MIT-compatible only. Add runtime packages to `src/about/info.ts` (a test enforces it).
- No Expo Router: one screen plus two modal sheets. Don't add navigation unless asked.
- `experiments.baseUrl` in `app.json` must equal `/<GitHub repo name>`.
- Examples use documentation addresses only (`2001:db8::/32`, `192.0.2.0/24`, RFC 1918, ULA).

## Commands

```bash
npm test            # all tests (parity included when Python is present)
npm run typecheck
npm run build:web   # dist/ with service worker
npm run serve:web   # http://localhost:8090/iptoolkit-app/
```

Python for `scripts/make-icons.py` needs Pillow; use a throwaway venv, not the system Python.
