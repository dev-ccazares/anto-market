# AGENTS.md

Guidance for anyone (human or AI) working on **Anto Market**.

## What this project is

A static React + Vite + TypeScript PWA that preserves the original
`reference/Anto_Market_10.html` game for a five-year-old. The store runs on one
device and is the authority. Customers join from other devices with a permanent
store code or QR and send orders over PeerJS/WebRTC.

**Hard constraints**

- No backend, server database, Supabase, Firebase, Vercel, SSR, Next.js or
  external AI/TTS APIs.
- Publish only static files from `dist/`: Hostinger serves the root build at
  `https://antomarket.kimsasoft.com`; GitHub Pages builds for its base path
  only on pushes to `main` (including merges).
- Do not modify `reference/Anto_Market_10.html`.
- Keep the original 12 products, prices, visuals and playful Spanish tone.
- No remote persistence: IndexedDB + WebRTC only.

## Commands

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

`npm run build` runs `tsc -b` first, so type errors fail the build. Keep
`tsconfig.app.json` strict.

## Architecture at a glance

```
src/
  components/          shared UI (Button, Modal, Brand, ProductArt, ProductIcon, HomeScreen)
  features/
    catalog/           product cards/grid
    customer/          join, QR scanner, customer menu/cart/orders
    orders/            order tiles and status badges
    profile/           store and customer profile modals
    store/             store screen, checkout, manual order, QR
  hooks/               bootstrap, host/customer connection bridges, wake lock, PWA
  services/
    audio/             SpeechSynthesis wrapper and WebAudio bells
    connection/        PeerJS host/client, heartbeat, reconnect, emitter
    orders/            authoritative pricing and order building
    pwa/               service-worker registration/update bridge
    storage/           Dexie schema, repositories, permanent identity
  stores/              Zustand app/catalog/store/customer/orders state
  types/               catalog, identity, orders, versioned protocol
  utils/               IDs, localStorage, formatting, share, class names
```

- **Store authority**: customers send product IDs and quantities only. The host
  re-prices with `priceOrderLines` and builds the order with `buildOrder`.
- **Persistence before ACK**: the host saves an order before `ORDER_ACK`; the
  customer saves before sending and keeps an outbox until acknowledged.
- **Permanent IDs**: Store ID is a random 6-character code in localStorage;
  Client ID is a `crypto.randomUUID()`. Peer IDs, session IDs, connection IDs and
  order IDs are separate values.
- **Single services**: `hostService` and `clientService` are module singletons.
  Hooks only start/stop them; do not create `Peer` instances in React components.

## Non-negotiable behaviours

1. Store ID never changes silently. Only “Refrescar ID de tienda” in the adult
   profile, after confirmation, may replace it.
2. Reconnecting the same client restores name/table/cart/orders and replaces the
   previous connection instead of creating duplicates.
3. The store assigns table numbers automatically (lowest free table, avoiding
   online customers and tables with an open order). Customers never type them.
4. Only one open order per table. An order keeps its table while it is
   `pending_confirmation`, `received`, `preparing` or `ready`; `delivered` and
   `cancelled` free it. The store rejects a second order with `table_busy`.
5. Store visible states:
   - open: “¡Bienvenido a Anto Market! Estamos listos para atenderte.”
   - closed: “¡Volveremos pronto! Nuestra chef está descansando.”
   Closed also covers host offline, heartbeat timeout and unknown state. Menu
   and cart remain available.
6. Heartbeat: PING every 5 s, timeout 15 s, one timer per connection.
7. Reconnect backoff: 2, 4, 8, 15, 30 s with ±20% jitter, clamped to 30 s.
8. Orders are idempotent by Order ID; retries reuse the same ID.
9. QR is generated/scanned locally. Request the camera only when “Escanear QR”
   is pressed and stop tracks immediately when the modal closes or a code is
   found.
10. Speech uses the device’s Spanish voice via `SpeechSynthesis`; never select a
    voice manually, never fall back to robotic audio, never overlap utterances.
    Safari/iOS needs a silent primer spoken inside the first user gesture; keep
    that priming and the interrupt/watchdog handling in `speech.ts`. Messages
    that arrive before the first gesture must be retained and spoken when it
    happens (QR/customer flow), never silently dropped.
11. The store names customers as “Mesa 2 Papi” (or “Mesa 4” without a name) and
    reads a newly promoted order out loud automatically. “Escuchar” only
    replays it; do not require it for the first reading.
12. PWA updates are automatic: check on start, on `online`, on returning to the
    foreground and every 5 minutes while visible. The store profile also has
    “Buscar actualizaciones”, which reads the uncached `version.json` and
    installs the published worker from `sw.js?v=<version>` (a fresh cache key
    that bypasses CDN caching). When a new build is ready, show the
    “Actualizando…” splash and reload automatically. Never reload while an
    active order or outbox item exists; wait and apply as soon as the last order
    is delivered or cancelled. Bump `version` in `package.json` when releasing.
13. Wake Lock is held only while the store is open and visible.
14. A `?store=` share link fills the store code and asks for the customer’s name
    before joining. The code stays in the URL so reloads reconnect; only a device
    already bound to that same store skips the name.

## Persistence rules

Dexie database `anto-market`, version 1:

| Table | Key | Purpose |
| --- | --- | --- |
| `products` | `id` | store menu, seeded from `src/data/products.ts` |
| `clients` | `key` (`storeId:clientId`) | known customers |
| `sessions` | `key` | auth token, session ID, online flag |
| `orders` | `id` | local + remote orders |
| `sales` | `id` | checkout history |
| `carts` | `key` | per-store/customer cart |
| `outbox` | `orderId` | orders awaiting ACK |
| `menus` | `storeId` | cached customer menu for offline viewing |

Never persist WebRTC connections, PeerJS objects, timers or transient React
state. Do not clear local data on app updates. Add new Dexie versions with a
migration instead of editing version 1 in place.

## Protocol rules

`src/types/protocol.ts` is the contract. Every message has
`{ v: 1, id, type, ts, payload }` and is validated at runtime with
`parseMessage`. Supported types:

`HELLO`, `WELCOME`, `SESSION_RESUME`, `SESSION_REJECTED`, `PING`, `PONG`,
`STORE_STATUS`, `STORE_OPEN`, `STORE_CLOSED`, `MENU_SYNC`, `ORDER_CREATE`,
`ORDER_ACK`, `ORDER_UPDATE`, `ORDER_READY`, `ORDER_CANCELLED`, `STATE_SYNC`,
`ERROR`.

When adding a field, update the payload interface, the validator, and tests in
`src/types/protocol.test.ts`. Bump the protocol version and Peer namespace for
breaking changes.

## Testing

- Unit tests run in Node with `fake-indexeddb` and a localStorage shim
  (`src/test/setup.ts`).
- Covered: ID formats, permanent identity, protocol validation, heartbeat,
  backoff/jitter, authoritative pricing, idempotent persistence, outbox, carts,
  session authentication.
- PeerJS/WebRTC signalling, camera, speech, Wake Lock, PWA installation and
  iOS/Android behaviour still need real-device testing. Do not claim they were
  tested unless they were.
- Use `npm test`, `npm run lint`, `npm run build` before committing.

## Git workflow

- Commit completed changes locally using the existing Conventional Commit style.
- Do not push; the repository owner handles pushes.

## Style

- Strict TypeScript, functional React components, Zustand selectors.
- Tailwind CSS 4 utilities and the custom theme in `src/index.css`.
- Mobile-first, large tap targets, Spanish copy with correct accents.
- Prefer small focused modules over new god components.
- Keep accessibility labels and `aria-live` feedback for actions.
- Menu artwork is local hand-drawn SVG in `components/ProductIcon.tsx`
  (`ProductArt` maps old stored emoji/cupcake shapes to that SVG and never
  renders emoji). Do not add image files, emoji rendering or external art.
- Use `lucide-react` icons for buttons, headings, status lines and other UI
  chrome instead of emojis.
- Every action button needs an icon and its text or accessible label; product
  cards use the local product artwork. Keep icons from shrinking on mobile.
- Do not add dependencies that require a backend or paid service.

## Deployment

See `docs/DEPLOYMENT.md`. `public/.htaccess` is copied into `dist/` for Hostinger
SPA fallback and service-worker cache headers. TURN credentials are optional and
provided at build time via `VITE_TURN_*` environment variables.
