# Deployment

Anto Market is a **static PWA**. Production needs only the files inside `dist/`.
There is no Node.js runtime, database server or API to deploy.

Static targets: **https://antomarket.kimsasoft.com** on Hostinger and
**https://dev-ccazares.github.io/anto-market/** on GitHub Pages.

## GitHub Pages

1. In the repository, open **Settings → Pages → Build and deployment** and
   select **GitHub Actions** as the source.
2. Work on development branches. Pushing to them or opening a pull request
   does not publish the app. Merging into `main` or pushing directly to `main`
   triggers `.github/workflows/pages.yml`.
3. Check **Actions → Deploy to GitHub Pages**. Tests, lint and the production
   build must pass before the `deploy` job publishes `dist/`.

The workflow uses the base path reported by Pages. To reproduce the project
site build locally, run `npm run build -- --base /anto-market/`. For Hostinger,
use the regular root build below. The two domains have separate browser storage;
an existing shop on Hostinger keeps its identity and history on that origin.

## 1. Build

```bash
npm ci
npm audit --audit-level=moderate
npm test
npm run build
```

Pages runs the same audit, including build dependencies. The scoped `glob`
override in `package.json` keeps Workbox 7.4.1 on a patched matcher; revisit
it when upgrading Workbox and verify the generated service worker.

Bump `version` in `package.json` before building a release. Vite injects it into
the app and both profiles display it, which makes it easy to confirm that a
device actually received the new build.

`npm run build` runs `tsc -b` and Vite, then generates:

- `dist/index.html`, hashed JS/CSS assets
- `dist/manifest.webmanifest`
- `dist/version.json` (deployed version used by “Buscar actualizaciones”)
- `dist/sw.js` + Workbox runtime
- `dist/icons/*`, `dist/apple-touch-icon.png`, `dist/favicon.svg`
- `dist/.htaccess` (copied from `public/`)

Optional TURN relay for restrictive networks (build-time variables):

```bash
VITE_TURN_URL="turn:turn.example.com:3478" \
VITE_TURN_USERNAME="user" \
VITE_TURN_CREDENTIAL="secret" \
npm run build
```

Do not commit real TURN credentials. Without them the app uses the public PeerJS
signalling cloud and Google STUN, which is enough for most home networks but
**not** for every path between two networks.

Without TURN the two devices must be able to open a direct path between their
networks. On the same Wi-Fi this usually works; when one device is on mobile data
(carrier-grade NAT) or behind a symmetric NAT, the direct path can fail even
though both have internet. STUN only discovers the public address, it does not
relay traffic. A TURN relay is required for those cases.

## 2. Upload to Hostinger

1. Open **hPanel → Websites → antoMarket → File Manager**.
2. Enter `public_html` (or the document root for the subdomain).
3. Delete old app files if this is a replacement, but **keep** any unrelated
   Hostinger files and SSL validation files.
4. Upload the **contents** of `dist/`, not the `dist` folder itself:
   - `index.html`
   - `assets/`
   - `icons/`
   - `manifest.webmanifest`
   - `version.json`
   - `sw.js`
   - `workbox-*.js`
   - `favicon.svg`, `apple-touch-icon.png`
   - `.htaccess`
5. Confirm the file manager shows `.htaccess` (enable “show hidden files”).
6. Keep file permissions at the Hostinger defaults (files 644, directories 755).

Alternatively, zip the contents of `dist/` and use **Upload → Extract** in
`public_html`.

## 3. HTTPS and domain

1. In hPanel, enable the free SSL certificate for
   `antomarket.kimsasoft.com`.
2. Force HTTPS (Hostinger “SSL → Force HTTPS”, or an `.htaccess` redirect).
3. Open `https://antomarket.kimsasoft.com/` and confirm the padlock.
4. Camera access, PWA installation, service workers and Wake Lock require a
   secure context. `http://` and raw IP addresses will not work for camera/PWA.

## 4. `.htaccess`

`public/.htaccess` is already included in the build. It:

- serves `index.html` for unknown paths (SPA fallback),
- sets `Cache-Control: no-cache, no-store` on `index.html`, `sw.js` and
  `version.json`,
- sets `Service-Worker-Allowed: /`,
- avoids caching `manifest.webmanifest`,
- caches hashed `/assets/*` files for a year with `immutable`.

If Hostinger uses LiteSpeed instead of Apache, the `mod_rewrite`/`mod_headers`
blocks are still supported. If the site is in a subfolder, update
`RewriteBase` and Vite’s `base` option together.

## 5. Verify the deployment

```bash
curl -I https://antomarket.kimsasoft.com/
curl -I https://antomarket.kimsasoft.com/sw.js
curl -I https://antomarket.kimsasoft.com/version.json
curl -I https://antomarket.kimsasoft.com/manifest.webmanifest
```

Expected:

- `/` returns `200` and `text/html`.
- `/sw.js` returns `200` with `Cache-Control: no-cache`.
- `/version.json` returns `200` with `application/json`, `no-store`, and the
  version that was just built.
- `manifest.webmanifest` returns `200` with a JSON content type.
- `https://antomarket.kimsasoft.com/?store=ABC123` loads the app and keeps the
  query string for auto-join.

## 6. Updating

1. Bump `version` in `package.json` (for example `npm version patch --no-git-tag-version`).
2. Build locally (`npm run build`).
3. Upload the new `dist/` contents, replacing hashed assets.
4. Purge the Hostinger CDN cache (hPanel → rendimiento/CDN → borrar caché,
   depending on the plan). Hostinger can serve `/sw.js` with
   `Cache-Control: public, max-age=604800` even when `.htaccess` asks for
   no-cache. The app now registers `sw.js?v=<version>` so each release has a
   fresh cache key, but purging makes the update immediate.
5. Users with the app open see “Actualizando…” and the app reloads on its own.
6. If there is an active order or outbox item, the reload waits until it is
   finished; the app never force-reloads during an order.
7. When it is safe, the new service worker activates and the page reloads once.
   Store ID, Client ID, sessions, carts, orders and sales stay in
   IndexedDB/localStorage.

If a device is still on a build older than the versioned-worker change, the
only way to get the first update is to purge the CDN cache (or unregister the
old worker from DevTools, which does not touch IndexedDB). After that first hop,
future releases use the versioned worker URL automatically.

If an old service worker appears stuck during development, use DevTools →
Application → Service Workers → **Update/Unregister**, or clear site data. This
is not expected for normal users.

## 7. Manual test checklist

These checks require real devices and were **not** executed as part of the
automated test suite.

### Desktop / two tabs

- [ ] Store loads without creating a surprise order. “Invita a un cliente”
      opens the QR; “Cliente sorpresa” and “Yo soy el cliente” appear only in the invitation panel.
- [ ] Manual order can be created and checked out with change.
- [ ] Sales count and earned total increase.
- [ ] Customer tab joins with the 6-character code and receives a table
      automatically (no table field to type).
- [ ] A second customer gets a different table.
- [ ] When a customer joins, the store says “Mesa 2 Papi” (or just “Mesa 4”
      without a name).
- [ ] Customer sends an order; store receives it once with the correct total.
- [ ] When the order starts being prepared, the store reads what was ordered
      automatically, without pressing “Escuchar”.
- [ ] While that order is open, “Enviar mi pedido” stays disabled and a second
      order is not created.
- [ ] After delivery/cancel, the same table can order again.
- [ ] Store promotes, prepares and checks out the remote order; customer sees
      “Listo”/“Entregado”.
- [ ] Store closes; customer sees “¡Volveremos pronto!” while the menu and cart
      remain visible.
- [ ] Store reopens; customer sees “¡Bienvenido a Anto Market!” again.
- [ ] Reload the customer tab; name, table, cart and orders return.
- [ ] Send an order while the store is offline; it stays in the outbox and is
      acknowledged exactly once after reconnect.

### QR and sharing

- [ ] Store profile → Compartir shows a QR and the code.
- [ ] “Copiar enlace” copies a URL containing `?store=CODE`.
- [ ] Web Share opens the system share sheet (supported browsers).
- [ ] Customer “Escanear QR” asks for camera permission only after tapping.
- [ ] Scanning the QR joins the store and stops the camera immediately.
- [ ] Denying camera permission leaves manual code entry usable.

### PWA

- [ ] Install prompt / “Añadir a pantalla de inicio” works.
- [ ] Installed app opens standalone with the correct icon and splash color.
- [ ] After one load, airplane mode still opens the app shell and cached menu.
- [ ] Updating the build shows “Actualizando…” and reloads automatically.
- [ ] Store profile → “Buscar actualizaciones” shows the current version when the
      deployed `version.json` matches and does not reload.
- [ ] With a published newer build, the check installs it and the app reloads;
      with an open order the reload waits until delivery/cancel.
- [ ] `/version.json` is requested from the network (no HTTP/SW cache).
- [ ] IndexedDB, Store ID, sessions, cart and orders survive the update.
- [ ] Store and customer profiles show the current `package.json` version.
- [ ] `index.html`, `sw.js`, `version.json` and `manifest.webmanifest` are not
      served from cache (check response headers); hashed `/assets/*` files are
      cached.
- [ ] Maskable icon looks correct on Android.

### iOS Safari

- [ ] Speech unlocks after the first tap and uses a Spanish voice (the silent
      primer must run on that first gesture).
- [ ] Opening a `?store=CODE` QR link as a customer and tapping once speaks the
      welcome (the pre-gesture message must not be lost).
- [ ] Home fits the screen without scrolling in portrait and landscape.
- [ ] Camera QR scanning works over HTTPS.
- [ ] Add to Home Screen uses the Apple touch icon.
- [ ] Returning from background reconnects or resyncs.
- [ ] Wake Lock is best-effort (iOS support varies).

### Android Chrome

- [ ] Install prompt and standalone launch.
- [ ] Camera QR scanning.
- [ ] Wake Lock keeps the store screen awake while open.
- [ ] Reconnect after toggling Wi-Fi/airplane mode.
- [ ] Notifications/voice still behave after tab suspension.

### Network edge cases

- [ ] Two customers can order at the same time without duplicate orders.
- [ ] Killing the store tab makes customers show closed, not a broken menu.
- [ ] Restarting the store restores open/closed state and pending orders.
- [ ] Refreshing the Store ID disconnects old customers and requires the new
      code; old data is not deleted.
- [ ] With TURN configured, a restrictive/mobile network can still connect.

## 8. Rollback

Keep the previous `dist/` build. To roll back, upload the previous files again
and bump/clear the service worker cache. Because assets are hashed, replacing
`index.html`, `sw.js` and `assets/` is enough.

## 9. Troubleshooting

| Symptom | Check |
| --- | --- |
| Blank page after upload | Upload the **contents** of `dist/`, not the folder; check `assets/` paths and `.htaccess` |
| 404 on refresh | `.htaccess` missing or rewrite module disabled |
| Camera unavailable | HTTPS, browser permission, another app using the camera |
| Customer cannot connect | Correct 6-char code, store screen open and both devices online. Same Wi-Fi usually works; different networks (especially mobile data/CGNAT) need a TURN relay configured at build time |
| Store code “ocupado” | Another tab/device is hosting the same code; close it or refresh the ID in the adult profile |
| No speech | Device has no Spanish voice, sound muted, or first gesture not performed |
| Update never appears | `sw.js` cached by Hostinger/CDN or a proxy; purge the cache, then hard-refresh once. The app uses `sw.js?v=<version>` to skip stale CDN entries |
| “Hay una versión nueva” but it cannot download | Publish a higher `version` and purge the CDN; old builds cannot use the versioned worker URL until they receive the fix once |
| Orders duplicate | Should not happen; check that the retry reuses the Order ID and the host ACK path is intact |
