# Anto Market

A React + Vite + TypeScript PWA version of the single-file **Anto Market** game:
a small restaurant simulator made for a five-year-old chef. The store can be
played alone, or customers can join from another phone with a 6-character code
or QR and send real orders over PeerJS/WebRTC.

- **No backend, no database server, no paid services.** Everything is static.
- **Store device is the authority**: it validates products, prices orders and
  acknowledges each order exactly once.
- **Offline-first**: menu, cart, orders and outbox live in IndexedDB; the PWA
  caches the app shell.
- **Kid-friendly UI** in Spanish, with speech, bells, celebrations and large
  touch targets.
- **Automatic tables**: the store assigns the lowest free table and allows only
  one open order per table.

## Requirements

- Node.js 20+ and npm.
- A modern browser with WebRTC (Chrome, Edge, Safari, Firefox).
- HTTPS for camera access, installation and reliable PWA behaviour.

## Development

```bash
npm install
npm run dev
```

Open the printed URL. Use two browser tabs or two devices to test the store and
customer together. The customer needs the store code shown in the store profile.

## Checks

```bash
npm test        # Vitest unit tests (identity, protocol, heartbeat, orders, storage)
npm run lint    # Oxlint
npm run build   # tsc -b + production build into dist/
```

## Production

```bash
npm ci
npm run build
```

For Hostinger, upload the **contents of `dist/`** to `public_html`.
GitHub Pages builds and deploys automatically on pushes to `main`, including
merged pull requests. Enable **Settings → Pages → Source → GitHub Actions** once.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the exact steps, HTTPS, TURN and
the physical-device test checklist.

## Documentation

- [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) — architecture, protocol,
  persistence, features and design decisions.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — static hosting, PWA and device tests.
- [AGENTS.md](AGENTS.md) — conventions for future contributors/agents.

## Original reference

`reference/Anto_Market_10.html` is the original single-file game and remains the
source of truth for the menu, prices and playful tone. It is not modified.
