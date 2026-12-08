# Implementation

## Summary

Anto Market is a static React 19 + Vite 8 + TypeScript PWA. The original
single-file game (`reference/Anto_Market_10.html`) was migrated without a
backend. The store device acts as the authority and communicates with customer
devices through PeerJS/WebRTC DataChannels.

Production output is `dist/` only. There is no server-side runtime.

## Feature preservation

| Original feature | Implementation |
| --- | --- |
| 12 products and prices | `src/data/products.ts`, exact names/prices and cupcake colours |
| Surprise customers | Store screen creates a random local order |
| “Tú eres el cliente” manual order | `ManualOrderModal` with 1–3 quantities |
| Order tiles | `features/orders/OrderTiles.tsx` |
| Product artwork | `components/ProductIcon.tsx`, hand-drawn local SVGs for the whole menu (cupcakes tinted by flavour) |
| Cash register and change | `CheckoutModal` with $1/$2/$5/$10, exact payment |
| Sales history | `sales` table + profile “Ventas” tab + store summary |
| Bell / success / pop sounds | WebAudio in `services/audio/sounds.ts` |
| Speech | Spanish `SpeechSynthesis`, queued, device default voice |
| Connected clients and queue | Store `RemoteBar` and profile tabs |
| Store code sharing | 6-character code, copy, Web Share, local QR |
| Celebrations | “¡Venta realizada!” overlay and spoken thanks |
| Stats | Sales count and earned total visible in the store bar |

The original embedded base64 MP3 clips were intentionally **not** migrated. The
specification requires speech synthesis only and no robotic audio fallback;
bells and confirmations are synthesized with WebAudio.

## Identity model

| Identifier | Creation | Persistence | Purpose |
| --- | --- | --- | --- |
| Store ID | `randomStoreCode()` | `antomarket.v1.store.id` | permanent 6-char store code, also Peer namespace |
| Client ID | `crypto.randomUUID()` | `antomarket.v1.client.identity` | permanent device/customer identity |
| Client token | 32 random bytes (hex) | same record | authenticates session resumption |
| Session ID | UUID | `sessions` table + binding | public session identifier, independent from client ID |
| Table number | assigned by the store | `sessions.table` + binding | lowest free table, never typed by the customer |
| Peer ID | store: `anto-market-v1-<STORE>`; client: random | never persisted | WebRTC signalling |
| Connection ID | PeerJS connection ID | in memory | one live DataConnection |
| Order ID | UUID | `orders.id` | idempotency key |

The Store ID is only replaced by `refreshStoreId()` from the adult profile after
an explicit confirmation. A refresh stops the host, marks old sessions offline
and creates a new code; it does not delete orders, sales or known clients.

A customer binding stores `storeId`, `storeName`, `name`, `table`, `sessionId`
and `joinedAt`. Reconnecting the same `storeId:clientId` with the same token
restores the session, name, table, cart and orders. A different token is
rejected with `SESSION_REJECTED`.

The customer never chooses a table. On `HELLO`/`SESSION_RESUME` the store
assigns the lowest free table (1–99) in a single IndexedDB transaction. A table
counts as occupied while another customer is online there or while it still has
an open order. A resuming customer keeps their table when it is still free;
otherwise they receive a new one. Two customers joining at the same time cannot
receive the same table.

## Connection lifecycle

1. Store screen mounts → `useHostConnection` starts `hostService` with the
   permanent Store ID.
2. Host creates `Peer(storePeerId(storeId))` and listens for connections.
3. Customer joins/opens `?store=CODE` → `clientService` creates a random Peer,
   connects to the store Peer and sends `HELLO` (or `SESSION_RESUME` when a
   session ID exists).
4. Host validates the store ID and token with `authenticateClient`, closes any
   previous connection for the same client, then sends `WELCOME` with store
   name, availability, menu, session and order history.
5. Both sides run a `Heartbeat`: PING every 5 s, timeout after 15 s. A single
   interval exists per connection.
6. On failure the client retries with 2/4/8/15/30 s delays (±20% jitter, max
   30 s). A manual “Reconectar” button resets the backoff.
7. `visibilitychange`, `online`, `offline` and `pageshow` trigger a health
   check, immediate reconnect when appropriate, or `STATE_SYNC`.
8. When the host goes offline, the customer’s channel closes or times out and
   the visible store state becomes closed (`host_offline`, `offline` or
   `heartbeat_timeout`). The menu and cart stay available.

Store availability is manual/persisted (`antomarket.v1.store.open`). Host
connectivity is represented by connection/heartbeat status; it does not silently
mutate the manual open flag. Customers see closed when the host is unreachable,
even if the last known flag was open.

## Order flow

### Customer

1. `sendCart` first checks for an existing open order for this customer. If one
   exists, it refuses to create a second one and keeps the cart. Otherwise it
   builds an order from the local menu, saves it to IndexedDB with status
   `pending_confirmation`, adds an outbox record, clears the cart and only then
   calls `clientService.sendOrder`.
2. If the channel is unavailable, the order remains saved. The outbox retries
   every 7 s while connected and again after `WELCOME`/reconnect.
3. Retries reuse the same Order ID. `ORDER_ACK` replaces the local order with
   the store-priced version and removes the outbox record.
4. `ORDER_UPDATE`, `ORDER_READY` and `ORDER_CANCELLED` update the local order.

### Store

1. `ORDER_CREATE` requires an authenticated session and matching store/client.
2. A single promise chain serializes order creation, so the table check and the
   save are atomic even with simultaneous customers.
3. If the order already exists, the host acknowledges the stored order instead
   of creating a duplicate.
4. **One open order per table**: if another order for the same table (or the
   same customer) is `pending_confirmation`, `received`, `preparing` or `ready`,
   the host answers `ERROR { code: 'table_busy', orderId }`. The customer marks
   the local order `rejected`, clears it from the outbox and restores the cart.
   Delivered and cancelled orders free the table.
5. Otherwise it re-prices the product IDs/quantities with `priceOrderLines`,
   builds the order with `buildOrder`, saves it **before** sending `ORDER_ACK`,
   touches the session and emits the order to the React queue.
6. Remote orders appear automatically; the store can promote the next one,
   add the matching items, check out and send status updates.

The customer UI also disables “Enviar mi pedido” while one of their orders is
still open, so the normal flow never reaches the `table_busy` error.

## Protocol

Envelope:

```ts
{ v: 1, id: string, type: MessageType, ts: number, payload: ... }
```

Types: `HELLO`, `WELCOME`, `SESSION_RESUME`, `SESSION_REJECTED`, `PING`, `PONG`,
`STORE_STATUS`, `STORE_OPEN`, `STORE_CLOSED`, `MENU_SYNC`, `ORDER_CREATE`,
`ORDER_ACK`, `ORDER_UPDATE`, `ORDER_READY`, `ORDER_CANCELLED`, `STATE_SYNC`,
`ERROR`.

`parseMessage` validates the envelope and every payload at runtime. Invalid
messages are ignored or answered with `ERROR`. The host never trusts client
prices or totals; only product IDs and quantities (1–3, unique, max 20 lines)
are accepted.

## Persistence

Dexie database `anto-market`, version 1:

- `products` — seeded once from `SEED_PRODUCTS`; price/availability editable in
  the adult profile and broadcast with `MENU_SYNC`.
- `clients` / `sessions` — keyed by `${storeId}:${clientId}`, with auth token,
  online flag and last seen.
- `orders` — local and remote orders; idempotent by `id`.
- `sales` — created at checkout, used for the sales tab and summary.
- `carts` — per store/customer cart, so reloads and reconnects restore it.
- `outbox` — orders awaiting acknowledgement, retried with the same Order ID.
- `menus` — cached menu per store for offline customer viewing.

`initializeDatabase()` opens the DB, seeds products if empty and marks every
session offline at launch. No WebRTC object, timer or PeerJS instance is ever
persisted.

## PWA

- `vite-plugin-pwa` generates the manifest and Workbox service worker.
- Icons: 192, 512, maskable 512 and Apple touch icon in `public/`.
- Registration is manual (`src/services/pwa/register.ts`): updates are offered,
  never forced. The worker URL carries the build version (`sw.js?v=x.y.z`), so
  a release has a unique cache key and cannot be hidden by a CDN that caches
  `/sw.js` for days. Existing registrations are reused on boot.
- Update checks run when the app starts, when the browser regains internet,
  when the tab becomes visible again, and every 5 minutes while it is visible.
  The interval stops while the tab is hidden. Each check reads the uncached
  `version.json`; when it differs from `__APP_VERSION__` the new versioned
  worker is registered directly instead of relying on `/sw.js` revalidation.
- When a new build is ready, the app shows an “Actualizando…” splash and
  reloads automatically. If an open order or outbox item exists, the reload
  waits and is applied as soon as the last order is delivered or cancelled. A
  reload keeps IndexedDB/localStorage (Store ID, Client ID, sessions and carts)
  and the store/customer hooks restore their PeerJS/WebRTC connections on boot.
- A one-shot sessionStorage guard (`anto-market:update-attempt`) prevents a
  reload loop if a deployment is incomplete; “Buscar actualizaciones” clears it
  for an explicit retry.
- The store profile has “Buscar actualizaciones”. It fetches `version.json`
  with `cache: 'no-store'` (the file is emitted at build time and is not
  precached), compares it with the running `__APP_VERSION__`, and registers
  `sw.js?v=<published version>` when they differ. That bypasses both the
  browser cache and Hostinger's CDN cache of `/sw.js`. It waits for the waiting
  worker and reuses the same automatic reload: immediate when there are no open
  orders, otherwise as soon as they finish. If the page had no controller yet
  and the worker activates immediately, the app detects it anyway and reloads.
  “Ya tienes la última versión (x.y.z)” is shown when both versions match.
- `__APP_VERSION__` is injected from `package.json` at build time and shown in
  the store and customer profiles.
- Static assets are precached; `sw.js`, `index.html`, `version.json` and
  `manifest.webmanifest` are served with no-cache headers via
  `public/.htaccess`, while Vite's hashed `assets/*` files are cached for a
  year.
- The app works offline after the first load. Cross-device orders still require
  internet for PeerJS signalling and WebRTC connectivity.

## Audio

- `speechService` uses `window.speechSynthesis` with `lang = 'es'`, device
  default voice, rate 0.95 and a queue. It never selects a named voice or uses
  an external TTS service.
- Safari/iOS only allows the first `speak()` inside a user gesture. `unlock()`
  therefore speaks a silent priming utterance (volume 0) on the first
  pointer/touch/click/key gesture, calls `getVoices()` to start voice loading,
  and resumes the engine on `visibilitychange`/`pageshow`.
- Messages that arrive before the first gesture (for example the welcome after
  opening a `?store=CODE` QR link) are not dropped: the newest one is kept and
  spoken synchronously inside the gesture that unlocks the engine. This is what
  makes the customer screen audible on iPhone/iPad.
- Interrupting a message waits one tick after `cancel()` before speaking the
  replacement (Safari drops an immediate replacement), and a per-utterance
  watchdog recovers the queue if the engine never fires `onend`.
- `sounds.ts` synthesizes bell, success and pop tones with WebAudio; the audio
  context is unlocked on the first gesture and resumed before each tone.
- Sound can be muted from the header; the choice persists.
- The store announces customers and orders out loud: a new customer is named as
  `Mesa 2 Papi` (or `Mesa 4` when no name was typed), and as soon as an order
  becomes the one being prepared it is read automatically
  (`Mesa 2 Papi quiere 2 cupcakes y 1 jugo`). “Escuchar” remains a manual replay.

## Wake Lock

`useWakeLock(storeOpen)` requests a screen wake lock while the store is open and
the document is visible, releases it when the store closes or the tab is hidden,
and reacquires on visibility. Unsupported browsers continue normally.

## QR

- Store: `qrcode` generates a data URL for
  `https://antomarket.kimsasoft.com/?store=CODE` locally.
- Customer: `jsqr` decodes frames from `getUserMedia` only while the scanner
  modal is open. Camera tracks are stopped on success, close or unmount.
- Manual 6-character entry and pasted links are supported. `?store=CODE` joins
  automatically after bootstrap.

## Tests

Executed with `npm test` (Vitest, Node, fake-indexeddb):

- Store code alphabet/length/normalization and URL parsing.
- UUID/token formats and separation of IDs.
- Permanent Store/Client identity, refresh, rename, binding validation.
- Protocol envelope/payload validation for all message types.
- Heartbeat interval, timeout, touch reset and single timer.
- Reconnect progression, jitter bounds and 30 s clamp.
- Authoritative pricing, invalid lines, unavailable products, cart matching.
- Idempotent order persistence, outbox, carts, sales summary.
- Session authentication, token mismatch and per-store sessions.
- Automatic table assignment, table reuse and open-order table conflicts.
- One-order-per-table lookup (own order, same table, retry exclusion, local
  orders ignored).
- Safari speech priming, pre-gesture message retention, queuing, interrupt delay
  and watchdog recovery.
- Customer labels: `Mesa 2 Papi` with a name, `Mesa 4` without one.

**Not executed automatically** (requires physical devices / real WebRTC):

- Two real phones connecting through PeerJS signalling.
- iOS Safari camera permission, speech unlock and PWA install.
- Android Chrome install, Wake Lock and background suspension.
- Hostinger HTTPS/service-worker update cycle.
- TURN relay on restrictive networks.

See `docs/DEPLOYMENT.md` for the manual checklist.

## Known limitations

- The store must keep the app open (or quickly resume) to receive orders.
  Mobile OSes may suspend background tabs; Wake Lock reduces screen sleep but
  cannot prevent process suspension.
- PeerJS uses the public signalling cloud by default. It requires internet for
  the initial handshake. STUN alone usually connects devices on the same Wi-Fi;
  different networks (especially mobile data/CGNAT or symmetric NAT) need
  optional TURN credentials, configured at build time.
- There is no server-side backup. Clearing browser data removes the store code,
  menu edits, clients and history. The store code should be shared/recorded.
- Speech availability and voice quality depend on the device’s installed
  Spanish voices.
- The app intentionally has no voice input; “voice” means spoken feedback.
