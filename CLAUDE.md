# CLAUDE.md: ip-toolkit-app

GitHub: `confignomad/iptoolkit-app` (no hyphen after "ip"; the local folder has one).
Site: https://confignomad.github.io/iptoolkit-app/

Expo (React Native) port of `../ip-toolkit/` (the Python desktop app). One codebase: web
version on GitHub Pages now (offline PWA), iPhone App Store build later.

## Rules for this project

- **Results must match the desktop app.** Any change to `src/lib/` must keep
  `npm test` green, including `__tests__/parity-test.ts`, which compares against
  `../ip-toolkit/ip-toolkit.py`. If the Python app changes, port the change and re-run parity.
- IPv4-mapped addresses stay in **hex** (Python 3.12 form). See README, "One deliberate
  difference from Python 3.13".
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
npm test            # all tests (parity included when Python + ../ip-toolkit are present)
npm run typecheck
npm run build:web   # dist/ with service worker
npm run serve:web   # http://localhost:8090/iptoolkit-app/
```

Python for `scripts/make-icons.py` needs Pillow; use a throwaway venv, not the system Python.
