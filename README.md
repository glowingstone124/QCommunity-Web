# QHub

QuantumOriginal's community portal uses React, TypeScript, Vite, React Router, TanStack Query, i18next, and Material Design 3.

```sh
npm ci
npm run dev
npm run build
```

See [DEVELOPMENT.md](DEVELOPMENT.md) for the Node.js requirements and verification commands.

## Authentication

`/login` is QHub's CAS client entry and callback. It redirects to the central `/cas` portal, validates one-time tickets with `clientId: qcommunity`, and refreshes saved sessions through QAPI. QHub has no direct password login.

The standalone `/cas` portal verifies QO credentials or QQ Auth (`method=qq`) and grants tickets through `/qo/auth/ticket/grant`. Its session uses the separate `qo.cas.token` storage key. Legacy `/login?service=...` portal links remain compatible. Callbacks must match the per-tab sign-in state; unsolicited or replayed callbacks are rejected. Set `VITE_CAS_PORTAL_URL` to override the central portal (default `https://qoriginal.vip/cas`).

The frontend pins `@quantumoriginal/login-sdk` to a specific Git commit. `npm ci` fetches and builds that SDK automatically; no sibling checkout or prebuilt SDK output is required.

Authentication checks: `npm test`, `npm run build`, then `npm run test:auth`. The browser check uses the production bundle and mocked QAPI responses. macOS uses installed Chrome by default; set `PLAYWRIGHT_CHANNEL=chromium` to use a Playwright browser.

## License

Copyright (c) 2026 Quantum Original contributors.

Unless otherwise noted, the original source code in this project is licensed under the **Apache License, Version 2.0** (`Apache-2.0`). See [LICENSE](LICENSE) for the full text.

Third-party dependencies and separately licensed assets retain their respective licenses. The third-party `skills/` repository retains its own license.
