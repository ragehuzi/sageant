# Sageant Frontend: Design & Structure Reference

Compact rules for building Sageant UI. Read this before any frontend task. It summarises the
brand, the file structure and the installed skills (impeccable, ui-ux-pro-max, stageshow);
the skills stay the source of truth for anything not covered here.

Stack: React + Vite, plain CSS files (no CSS framework), no router library, Figtree font (self-hosted).

---

## 1. Design principles

- **Calm, premium, trustworthy.** Green on cream. Light, airy surfaces; dark only for small anchors.
- **Modes (from impeccable):** pick by surface, not product.
  - *Persuade* (landing, pricing): bold, clear story, strong calls to action.
  - *Operate* (dashboard, tables, settings): scannable, consistent, restrained; brand shows in details.
  - *Read* (docs, help): structure for comprehension.
- **Honest content.** No fake stats, testimonials, logos or features. Mock data is labelled as a sample.
- **Every button works or is visibly disabled.**

## 2. Colour (tokens live in `src/shared/styles/index.css`; never hard-code hex)

| Token | Hex | Use |
|---|---|---|
| `--cream` | #F5F8F2 | Page background |
| `--paper` | #FBFDF9 | Lighter areas (form side of auth pages) |
| `--white` | #FFFFFF | Cards, inputs, tables |
| `--sage` | #9CB8A4 | Big soft panels (auth left panel / phone hero) |
| `--mint-soft` | #D6EBDD | Light surfaces, hover, tips card |
| `--jade` | #2FA58A | Brand fills, dots, rings, decoration (not behind text) |
| `--jade-strong` | #1F7A66 | Primary buttons, links, focus ring (5.2:1 with white) |
| `--teal` | #16403B | Headings, text, footer, dark cards |
| `--brass` | #B8954A | The one small accent: rule lines, badges, current step. Never text |
| `--slate` | #475569 | Body / secondary text |
| `--terracotta` | #C0683F | Alerts (e.g. shortage) |
| `--sky` / `--mint` / `--amber` / `--rose` | | Info / success / pending / error |

Role tokens: `--bg`, `--surface`, `--text`, `--text-muted`, `--line`, `--tint`, `--warm`, `--focus`,
`--on-dark`, `--on-dark-muted`. Chip inks: `--brass-ink`, `--terracotta-ink`, `--amber-ink`, `--sky-ink`.

Rules:
- Split: 60% neutral (cream/paper), 20% white surfaces, 10% brand green, 10% status/accents.
- Text contrast ≥ 4.5:1: use teal, jade-strong or slate. No slate text on sage (3.5:1).
- Status colour always has an icon or word with it, never colour alone.
- Banned: purple, neon, pastel pink, gradient text. Blue only for info/analytics.
- Logos are dark: keep on light surfaces. On dark use `public/favicon.png` + white wordmark.

## 3. Type, space, shape, motion

- **Font:** `'Figtree Variable'`. Weights 500 / 550 / 650 / 700. Sentence case.
- **Sizes:** body 1rem, line-height 1.5–1.6; h1 hero `clamp(2.5rem, 5.6vw, 4.25rem)`; h2 `clamp(1.875rem, 3.6vw, 2.75rem)`;
  headings `letter-spacing: -0.03em`, `text-wrap: balance`. Body width ≤ ~65ch.
- **Layout:** `--page: 72rem` max width, `--gutter: 1.5rem` (1.25rem on phones).
- **Radius:** buttons/inputs 0.75rem, cards 1.25rem, banners up to 2rem, pills 999px.
- **Shadows:** soft and tinted teal, with offset + blur. No hard offset shadows, no coloured glows.
- **Motion:** one calm moment per screen (staggered fade-up), easing `var(--ease)`
  (`cubic-bezier(0.16,1,0.3,1)`), always inside `prefers-reduced-motion: no-preference`.

## 4. Components (reuse before creating)

| Need | Use |
|---|---|
| Buttons | `.btn` + `.btn-primary` (jade-strong, one per screen), `.btn-outline` (white, `--line-strong` border, secondary), `.btn-quiet` (Cancel/Reset); sizes `.btn-large`, `.btn-small`. Disabled/pressed/icon gap are global |
| Messages | `<Notice kind="error|success|info">`: tinted box + icon + text, inks `--rose-ink`, `--mint-ink`, `--sky-ink` |
| Section tabs | `<AppShell tabs>`: browser-style tabs in a mint strip under the dark top bar (Team & access, Manage organisation) |
| Page button | `<AppShell actions>`: the page's main button (e.g. "Create role") sits under the title and description, normal size |
| Speed (see CLAUDE.md "Performance & Loading") | API reads via `useQuery` (cache, instant return, quiet refresh); updates via `setQueryData` + `invalidate`; skeletons on first load only; signed-in pages code-split and preloaded on hover/idle; `useDeferredValue` for search; one persistent `ShellFrame` (sidebar/top bar never redraw), route changes as transitions, page fade-in, top progress bar, `<Busy>` dots on busy buttons (no spinners) |
| Familiar to Odoo / SaaS users | Compact page titles (~1.5rem), wide work area (76rem) with forms capped near 62rem, list views as light tables (column headings, compact rows, click a row to open it), people as kanban-style cards, search top-right of a list |
| Button sizes | small 34px, normal 40px, large 48px (large only for auth submit and landing); phones raise all to 44px touch size |
| Form field | `Field`, `PasswordInput`, `Notice` from `@/shared/components/form/FormParts.jsx`; long lists use `SearchSelect` (`form/SearchSelect.jsx`) |
| Page frame | `Header`, `Footer` from `@/shared/components/` |
| Auth layout | `AuthShell` (split panel + form), `AuthPanels`, `Tips` in `features/auth/` |
| Links / routing | `Link`, `navigate`, `useRoute` from `@/shared/lib/nav.jsx` |

Interaction & UX must-haves (ui-ux-pro-max + impeccable):
- Visible labels (never placeholder-only), error shown next to the action, plain-language messages.
- States for everything: hover, focus-visible ring, active, disabled, loading ("Signing in…"), error, empty.
- Validate on the client with the same rules as the API, then show the API's message if it still fails.
- Keyboard works everywhere; focus ring visible (`--focus`); `aria-*` on toggles, alerts, decorative SVGs hidden.
- Theme the browser surfaces: `::selection`, focus rings, placeholders.

## 5. Responsive rules

| Breakpoint | What changes |
|---|---|
| ≥ 2400px / ≥ 1800px | Root font 125% / 112.5% (everything is rem, so it scales) |
| ≤ 960px | Landing hero/sections stack to one column |
| ≤ 900px | Auth pages: single column, panel becomes a bar |
| ≤ 860px / ≤ 560px | Header hides section links / shortens button to "Get started" |
| ≤ 600px (phones) | `shared/styles/mobile.css`: root font 15px, tighter spacing, phone layouts |

Phone rules:
- Touch targets ≥ 44px (buttons 44px, main buttons 48px, inputs 48px). Small visible buttons get an invisible hit area.
- Inputs `font-size: 16px` (stops iPhone zoom). `viewport-fit=cover` + `env(safe-area-inset-*)` padding.
- Use `100dvh` (with `100vh` fallback) for full-height layouts.
- Auth on phones: sage hero = top third; form sheet below with rounded top; button follows the fields; "Good to know" tips fill spare space.
- Verify: no horizontal scroll at 320–2560px.

## 6. File structure (feature-based)

```
src/
├── app/            main.jsx (entry), App.jsx (route table: address -> page)
├── features/       one folder per business area
│   ├── landing/    Landing, RunCard
│   ├── auth/       SignIn, SignUp, AuthShell, AuthPanels, Tips, api.js
│   ├── dashboard/  Dashboard
│   ├── organisation/ ManageOrganisation, LogoMenu, api.js (update)
│   └── team/       TeamPage (users, roles; each a list + /new and /edit?id= pages; opened from the account menu), api.js
│                   Signed-in look: white page, dark teal gradient sidebar, no boxes around sections.
│                   Users = profile cards; roles = list rows; role page = access matrix (menu × C R U D). Section tabs: `<AppShell tabs>` (browser-style bar under the top bar)
└── shared/
    ├── components/ Header, Footer, Icon, OrgAvatar, Leaves, ImageCropper, app-shell/, form/
    ├── lib/        http.js (only fetch), session.js (useSession), organisation.js (refreshSession), access.js (RBAC registry: MENU, SETTINGS_MENU, can(session, key, action)), userSession.js, nav.jsx, validate.js, format.js
    ├── styles/     index.css (tokens, base, buttons), mobile.css (imported last)
    └── assets/     logos
```

Rules:
- A feature never imports another feature. Shared code → `shared/`. `shared/` never imports a feature.
- Import with `@/` (= `src/`), e.g. `import Header from '@/shared/components/Header.jsx'`.
- Page styles stay in the feature folder; only global tokens and shared phone rules in `shared/styles/`.
- CSS order matters: `index.css` first, feature CSS next, `mobile.css` last.

### Adding a new feature (e.g. orders)

```
src/features/orders/
├── OrdersPage.jsx     the screen
├── OrdersPage.css     its styles (use tokens only)
├── OrderRow.jsx       pieces used only here
└── api.js             its endpoints
```

```js
// features/orders/api.js
import { request } from '@/shared/lib/http.js'
import { getSession } from '@/shared/lib/session.js'

export function listOrders() {
  const { token } = getSession()
  return request('/api/sageant/orders', { headers: { Authorization: `Bearer ${token}` } })
}
```

Then add one line to the route table in `src/app/App.jsx`: `'/orders': OrdersPage,`, give its `MENU` entry in `shared/lib/access.js` a `to: '/orders'` (and drop `soon`), and wrap the page in `<AppShell title="Orders" description="..." permission="orders">`. Hide New/Edit/Delete with `can(session, 'orders', 'create' | 'update' | 'delete')`. Insert `orders.create/read/update/delete` in pgAdmin if they aren't there. A role without `orders.read` doesn't see the menu item, and opening the address shows "no access". Prefix its CSS classes (`orders-`); all CSS is global.

## 7. API

- All calls go through `request(path, options)` in `shared/lib/http.js`; it returns JSON or throws `ApiError(message, status)`.
- Dev: `/api` is proxied by Vite to `https://localhost:7232` (`VITE_API_TARGET` overrides).
- Production: `VITE_API_URL` empty → Vercel rewrites `/api/*` to Azure (`vercel.json`). Full URL only if the API allows CORS.
- Session (JWT) in `localStorage` via `shared/lib/session.js`. Never put secrets in the frontend.
- Two kinds of session: `kind: 'owner'` (organisation login, can do everything) and `kind: 'user'` (team member; `user`, `role`, `permissions`). `name`, `logoUrl`, `currency`, `timezone` are always the organisation's.
- Team sign-in endpoints the frontend expects (the API must provide them):
  - `GET /api/sageant/organisation/list` (public) → `[{ orgId, name, logoUrl }]` (logoUrl may be null: initials are shown)
  - `POST /api/sageant/users/login` `{ orgId, email, password }` → `{ user: { userId, fullName, email, roleId, roleName, profileImageUrl, … }, org: { orgId, name, logoUrl, currency, timezone }, token, expiresAt }`; permission codes are then read from `GET /roles/{roleId}/permissions` (a member may read their own role). Token claims: `kind=user`, `org_id`, `user_id`, `role_id`.
  - `GET /api/sageant/users/me` (Bearer, members only) → `{ user, org }`. Owner-only (`OrgOnly`) endpoints: organisation me/update, roles list/create/update/delete/set permissions, all users endpoints except login/me.
- User photo (frontend ready, API must add it): `POST /api/sageant/users/{id}/photo` (form-data `photo`, ≤2 MB png/jpg/webp, cropped to a circle in the app) and `DELETE /api/sageant/users/{id}/photo`; user responses include `profileImageUrl` (SAS link, like the org logo).
- Permission codes are `<menu key>.<create|read|update|delete>`; the frontend's list is in `shared/lib/access.js` and the rows are added in pgAdmin only.
- Team & access endpoints (Bearer, org from the token): `/api/sageant/roles` (GET, POST `{roleName}`, PATCH/DELETE `/{id}`, GET/PUT `/{id}/permissions` `{permissionIds}`), `/api/sageant/permissions` (GET only from the app), `/api/sageant/users` (GET, POST `{fullName, email, password, roleId, phone?}`, PATCH `/{id}` only changed fields incl. `isActive`).

## 8. Skill cheat-sheet

**impeccable (design quality)**
- Brief wins; refinement keeps the existing look, redesign replaces it fully.
- Bans: label/eyebrow above a heading, gradient text, one-sided stripe borders, nested cards,
  grids of identical icon+heading+text cards, hero-metric template, emoji as icons, glass as decoration,
  hard offset shadows.
- Icons are drawn SVG with one stroke weight. Cards are not the default container.
- Check the rendered result (screenshot) at real sizes before handing over.

**ui-ux-pro-max (UX priorities, in order)**
1. Accessibility (contrast, alt text, keyboard, labels) 2. Touch (44px, feedback) 3. Performance
4. Style fit 5. Layout & responsive (no horizontal scroll) 6. Type & colour (tokens, base 16px)
7. Animation (meaningful, reduced-motion) 8. Forms (visible labels, errors near field) 9. Navigation 10. Charts.

**stageshow (only for mock product UI, e.g. the landing RunCard)**
- One idea: it reads as a real product, simplified, framed with intent.
- 3–7 real strings; filler as grey bars; one big number; a smaller "satellite" card can overlap.
- No sparkles, no purple, no made-up logos, no window floating on a plate.

## 9. Before handing over (checklist)

- [ ] Uses tokens only; contrast ≥ 4.5:1; status colours have labels/icons.
- [ ] All states: hover, focus, disabled, loading, error, empty.
- [ ] Phone (360–440px), tablet (768px), desktop (1280px), large (1900px+) checked; no sideways scroll.
- [ ] Touch targets ≥ 44px; inputs 16px on phones.
- [ ] Files in the right feature folder; no feature-to-feature imports; `npm run build` passes.


## Inventory (products, variants, categories)
- Routes: `/inventory/products|variants|categories`, each with `/new` and `/edit?id=` (variants: `?product=&id=`). Categories, products and variants all use full form views; only a product's own variants (add/edit) and a new product's draft variants open as a `Dialog` sub-window. One menu key `inventory` (create/read/update/delete).
- API used: `GET /categories`, `POST/PATCH/DELETE /categories`; `GET /products?status=&search=&page=&pageSize=50` (pages joined into one cached list per status: `products:ACTIVE|DRAFT|ARCHIVED`, a search gets `products:ACTIVE:<text>`), `POST/PATCH/DELETE /products`, `POST /products/{id}/variants`, `PATCH/DELETE /variants/{id}`, `POST /products/{id}/images` (multipart: file, variantId?, isPrimary?), `PATCH/DELETE /images/{id}`. All writes are owner-only in the API today.
- The list items carry everything the forms need: `description`, `specifications` (object), `images[]` (product's own), `variants[]` with `attributes` (object), `stock {onHand, reserved, available}` and their own `images[]`. There is NO `GET /products/{id}` (405): `getProduct` returns null once and the form reads the product from the lists (`store.js` `fetchProduct`, last-known status list first). PATCH of `specifications` / `attributes` replaces the whole object, so all rows are sent whenever any row changes. Stock has no endpoint (read only). Image rule in the UI: a product has 1 image, each variant up to 5 (the API enforces neither); the API makes the first image of a group primary and promotes the next on delete. Delete 409s: product with variants, variant with stock or images, category in use.


## Shopify (`/shopify`)
- One connection per organisation. API (`/api/sageant/shopify-integration`, owner token only): `GET` (404 = not connected; also returns `clientId` and `clientSecret`), `POST` { shopDomain, clientId, clientSecret, apiVersion?, status? }, `PATCH` (only changed fields; none may be empty). POST/PATCH answer without `clientId`/`clientSecret`. No DELETE: "Disabled" pauses the connection.
- Menu: `shopify` in `MENU` with `ownerOnly: true`: shown only to the organisation owner (the API refuses team members), so it has no role permissions and is not on the Access page.
- UI states: loading skeleton, "Connect your Shopify store" intro (what you need) -> form (store address, API version, client ID, client secret) -> read-only overview with an "Edit connection" button. The secret is dropped in `getIntegration()` and never shown; when editing, leaving it blank keeps the saved one. Store address is normalised to `name.myshopify.com`; API version is `YYYY-MM`.
- The API keeps the secret as plain text for now (see API.md), so the form says only that Sageant keeps it to read orders.


## Orders (`/orders`) and Customers (`/customers`)
- Orders use the real API: `GET /orders` (pages joined into one cached list), `GET/PATCH/DELETE /orders/{id}`, `POST /orders`, `POST /orders/{id}/items`, `PATCH/DELETE /order-items/{id}`. The server calculates totals; the form shows the same maths (integer cents) for preview only.
- Stages: a new order is PENDING. Buttons move it: Confirm order -> Mark completed / Report shortage / Cancel. From CONFIRMED the order has an Invoice view (Order | Invoice switch, print or save as PDF). Items lock on COMPLETED/CANCELLED; delete only PENDING/CANCELLED. Stage buttons need the form saved first.
- Items: new order keeps lines in the form (sent with POST /orders); an existing order saves each line change at once and applies the returned `orderTotals` to the cache. Order discount is an amount in the order currency.
- Customers: the API has NO customers endpoints yet. `features/customers/api.js` documents the assumed contract (`GET/POST /customers`, `PATCH /customers/{id}`, remove* flags). The order form falls back to guest orders if the list is missing.
- Permissions: `orders.*` and `customers.*` codes must exist in the DB (pgAdmin).
