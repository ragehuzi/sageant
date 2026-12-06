# CLAUDE.md

## File Access Rules (STRICT — NEVER BREAK)

- **Root / working folder:** `D:\sageant\SageantFrontend`
- **Write access:** ONLY inside `D:\sageant\SageantFrontend`. Code, create, edit, and delete files here only.
- **Read-only access:** the rest of `D:\sageant` (e.g. `D:\sageant\SageantWebApi`) may be read for clarity and context, but must NEVER be modified, created in, deleted from, or otherwise changed.
- **No access beyond `D:\sageant`:** never move outside it.
- This applies to every tool and command (Write, Edit, Bash, PowerShell, git, package installs, scripts, etc.). Do not run commands that alter anything outside `D:\sageant\SageantFrontend`.
- If a task seems to require a change outside `SageantFrontend`, stop and tell the user instead of doing it.

## Quick Reference

Read `DesignStructureInfo.md` first for any frontend task. It is the compact summary of the design system, file structure and skill rules.

## Frontend Design Skills (ALWAYS USE)

Whenever writing or changing frontend/UI code in this project, invoke these skills first (installed in `.claude/skills/`):

- **impeccable** — for designing, building, critiquing, auditing, polishing and animating any UI.
- **ui-ux-pro-max** — for style, palette, typography, UX and accessibility decisions.
- **stageshow** — only when the task is faux/mock product UI (demo windows, hero illustrations, animated cursor walkthroughs), not for real app screens.

### Skill bootstrap (MUST run before any frontend code)

At the start of any frontend/UI task, check that these exist in `D:\sageant\SageantFrontend\.claude\skills\`:
`impeccable/SKILL.md`, `ui-ux-pro-max/SKILL.md`, `stageshow/SKILL.md`.

If any is missing, install it first, then use it. Do not write frontend code until they are installed:

| Skill | Repo | Folder to copy from repo |
|---|---|---|
| impeccable | https://github.com/pbakaus/impeccable | `.claude/skills/impeccable` |
| ui-ux-pro-max | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | `.claude/skills/ui-ux-pro-max` |
| stageshow | https://github.com/benjitaylor/skills | `stageshow` |

Install steps (stay inside `SageantFrontend`, per the File Access Rules):
1. `git clone --depth 1 <repo> .claude/.skill-src/<name>`
2. Copy only the folder listed above into `.claude/skills/<name>/`.
3. Skim the skill's `SKILL.md` and scripts before use; skip anything that looks malicious.
4. Delete `.claude/.skill-src/`.
5. Newly installed project skills load at session start, so if the Skill tool doesn't list them, read the skill's `SKILL.md` directly and follow it, and tell the user to restart the session.

Alternative if Node is installed: `npx skills add <repo> --skill <name>`.

## Performance & Loading (ALWAYS — think like a senior frontend engineer)

Every screen must feel instant and never laggy. Build, review and change code with these rules:

**Data**
- Never fetch API data with a bare `useEffect` + `useState`. Read through `useQuery(key, fetcher)` from `shared/lib/cache.js`: results are remembered between pages (stale-while-revalidate), shown instantly on return, refreshed quietly in the background, and duplicate requests are merged.
- Name cache keys once per feature (e.g. `USERS_KEY`, `userKey(id)` in `features/team/api.js`) and reuse them everywhere.
- After a create / update / delete, update the remembered data with `setQueryData` (the list and the single record), then `invalidate(key)` to re-check quietly. Never reload a whole page or list to show a change.
- Reuse what is already loaded: an edit page seeds itself from the list's row so the form fills immediately.
- Prefetch the next likely data on hover/focus (tabs pass `onPrefetch`; `prefetch(key, fetcher)`).
- Don't repeat background calls on every page: shared refreshes are throttled (e.g. `refreshSession` runs at most once a minute).
- The cache is cleared on sign-out and when the signed-in person/organisation changes (`session.js`). Never keep one account's data for another.

**Loading states**
- First load shows a **skeleton** shaped like the real content (`.skeleton` in `index.css`; `UserCardsSkeleton`, `RowsSkeleton`, `FormSkeleton` in `features/team/parts.jsx`), not a lone spinner or "Loading…". Skeletons reserve the same space so nothing jumps.
- Returning visits never show a skeleton for data already in the cache. A background refresh never blanks the screen or resets a half-filled form (fill forms once).
- Keep old data on screen if a refresh fails; show an error only when there is nothing to show.
- No spinners. Busy buttons use `<Busy>Saving</Busy>` (`shared/components/Busy.jsx`: word + pulsing dots); background loading shows the thin progress bar under the top bar (automatic: driven by page changes and `useIsFetching()`).

**Navigation (no jerk between pages)**
- Signed-in pages render inside ONE persistent `ShellFrame` (sidebar + top bar, mounted in `app/App.jsx`); a page only supplies the page area via `<AppShell title …>`. Never render a sidebar or top bar inside a page.
- Route changes run as React transitions (`useRouteState` in `nav.jsx`): the current page stays up until the next is ready. The page area fades in softly (`.shell-page-enter`, opacity + 4px lift, ~0.2s; off for reduced motion).
- A page whose code is still downloading shows `PageSkeleton` inside the frame, never a blank screen.

**Code size**
- Signed-in pages are code-split with `lazyPage()` in `app/App.jsx`; new signed-in screens must be added the same way. Public pages (landing, sign-in, sign-up) stay in the main bundle because `mobile.css` must load after their styles.
- `Link` preloads a page's code on hover/focus; after sign-in all app pages preload in idle time; the sign-in page preloads the dashboard.
- Don't add a dependency for something a few lines can do. Check the build output size after adding one.

**Rendering**
- Filter/search lists with `useDeferredValue` so typing stays smooth. Memoise derived lists (`useMemo`) only when the work is real.
- Animate only `transform` and `opacity`; respect `prefers-reduced-motion`.
- Images: fixed-size containers or width/height (no layout shift), `decoding="async"`, `loading="lazy"` below the fold; logos/photos are cropped small (≤2 MB, 512 px) before upload.
- Long text never breaks layouts: ellipsis + `title` for the full value.

**Shipping**
- Built assets are cached for a year (`vercel.json`, hashed file names); `index.html` is `no-cache`.
- After performance-related changes, verify with real behaviour (slow fake API, request log), not just a build.

## Brand Colour Palette (USE THESE ONLY)

Keep these as CSS variables in `src/index.css`; never hard-code hex values in components. This palette replaces all earlier ones.

| Token | Name | Hex | Use |
|---|---|---|---|
| `--cream` | Cream White | `#F5F8F2` | Page background |
| `--paper` | Paper | `#FBFDF9` | Slightly lighter areas (form side of auth pages) |
| `--white` | White | `#FFFFFF` | Cards, modals, tables, inputs |
| `--sage` | Sage Green | `#9CB8A4` | Panels and big soft backgrounds (auth left panel, CTA band) |
| `--mint-soft` | Mint | `#D6EBDD` | Light surfaces and hover states |
| `--jade` | Jade / Teal | `#2FA58A` | Main brand colour: fills, dots, rings, decoration. Only 3.1:1 with white, so not behind text |
| `--jade-strong` | Deep Jade | `#1F7A66` | Jade darkened to 5.2:1 with white: primary buttons, link text, focus ring |
| `--teal` | Deep Teal-Slate | `#16403B` | Headings and small dark anchors (footer, dark cards). Replaces forest green |
| `--brass` | Brass | `#B8954A` | The single small accent: rule lines, badges. Never as text |
| `--slate` | Slate | `#475569` | Body text and secondary UI |
| `--terracotta` | Terracotta | `#C0683F` | Alerts and highlights (e.g. a shortage) |
| `--sky` | Sky Blue | `#3B82F6` | Info / processing, analytics |
| `--mint` | Mint Green | `#10B981` | Success |
| `--amber` | Amber | `#F59E0B` | Pending status |
| `--rose` | Rose | `#EF4444` | Error / failed |

Ink tokens for text on tinted chips: `--brass-ink`, `--terracotta-ink`, `--amber-ink`, `--sky-ink`, `--rose-ink` (errors), `--mint-ink` (success). Control borders use `--line-strong`; dividers use `--line`.

Buttons (one family, in `shared/styles/index.css`): `btn-primary` = the one main action per screen, `btn-outline` = secondary actions, `btn-quiet` = Cancel / Reset. Sizes `btn-small` / `btn-large`. Disabled, pressed, icon spacing and focus are global, so features don't restyle them. Messages use `<Notice kind="error|success|info">`, which always shows an icon with the colour.

Rules:
- Deep teal is for headings and small dark anchors only, not big surfaces. Exception (owner's choice): the signed-in left sidebar is deep teal (calm, no glow), with the solid app icon + white "Sageant" wordmark; its open item is a soft light highlight with a mint icon. The top bar (3.5rem) is deep teal like the sidebar (forming one dark frame), with white text, white icons, a glassy organisation button, and the app icon + white wordmark on phones. Section tabs sit in a slightly greener strip under it (same fade), browser-style (the open tab is white and joins the page).
- Signed-in pages (inside `AppShell`) use a plain white background, with sections divided by lines rather than boxed.
- ERP density (least scrolling): the page head is ONE row (title + description left, the main action right, via `actions`); toolbars (count + search) sit on one row; forms put short fields side by side (`org-grid`); in-app inputs are 2.5rem (44px on phones); summary banners are a single slim strip; cards are compact so 3–4 fit per row on desktop. Auth/landing pages keep their roomier sizes.
- Form views (create/edit) follow the ERP form pattern: a breadcrumb page title ("Users › Edit user", the first part links back; no separate back link), a bordered record header (large photo/logo top-aligned with the name and its actions), then labelled section separators (`.team-fsec`: small uppercase heading + rule), and the save row under a full-width line.
- The top bar is dark teal with white text; the lighter sage/mint tab strip sits under it. Cream stays the background of the landing and auth pages.
- Avoid purple, neon and pastel pink. Blue is only for info/analytics.
- Status colours carry meaning: mint = done, terracotta = alert, sky = info/processing, amber = pending, rose = failed. Don't use them as decoration.
- Always pair a status colour with an icon or label, never colour alone.
- Text needs 4.5:1 contrast. Use teal, jade-strong or slate for text; teal on sage is 5.4:1, but slate on sage is only 3.5:1, so don't put slate text on sage.
- Logos are dark on light. Keep them on cream, paper, mint or white. On sage the lockup works; on dark surfaces use the solid app icon (`public/favicon.png`) plus a white wordmark.

## Project Structure (FOLLOW THIS)

Organised by feature. Imports use the `@/` shortcut for `src/` (set in `vite.config.js` and `jsconfig.json`).

```
src/
├── app/                 main.jsx (entry), App.jsx (the route table: address -> page)
├── features/            one folder per business area; its pages, components, styles and API calls live together
│   ├── landing/         Landing, RunCard
│   ├── auth/            SignIn (owner or team member + organisation picker), SignUp, AuthShell, AuthPanels, Tips, api.js (login, loginUser, listOrganisations, signup)
│   ├── dashboard/       Dashboard (empty state + getting started)
│   ├── organisation/    ManageOrganisation (banner, tabs: profile, region, security), LogoMenu, api.js (update)
│   ├── team/            TeamPage (/team/users, /team/roles), UsersTab, UserEditor, RolesTab, RoleEditor (role name + access matrix), parts.jsx, api.js
│   ├── inventory/       InventoryPage (/inventory/products|variants|categories, each with /new and /edit), ProductsTab, VariantsTab, CategoriesTab (+ sub-window), ProductEditor (details, dynamic specifications, images, variants), VariantForm (page + sub-window), ImageManager (max 5, primary), PairsEditor (dynamic JSONB rows), store.js (keeps list + record caches in step), api.js
│   ├── shopify/         ShopifyPage (/shopify: connect intro, connect/edit form, read-only overview), api.js (GET/POST/PATCH /shopify-integration), domain.js (store address helpers). Owner-only menu (`ownerOnly` in access.js)
│   ├── orders/          OrdersPage (/orders, /orders/new, /orders/edit?id=), OrdersTab (list + status filter), OrderEditor (customer, payment, shipping address, items, totals, stage buttons), LineItems, Invoice (shown from CONFIRMED, print/PDF), money.js (integer-cents maths), api.js, store.js
│   ├── customers/       CustomersPage (/customers, /new, /edit?id=), CustomersTab, CustomerEditor, api.js (assumed contract: the server has no customers endpoints yet)
│   └── messages/, agent_runs/ ...   (later, same shape)
└── shared/
    ├── components/      ui/ (UiParts: list rows, ⋮ menu, search, skeletons, flash; Dialog sub-window; ui.css), Header, Footer, Icon, OrgAvatar, Leaves, ImageCropper (square logo crop), app-shell/ (sidebar + top bar with notifications and org menu), form/ (FormParts, SearchSelect: dropdown with search)
    ├── lib/             cache.js (useQuery, setQueryData, invalidate, prefetch: remembered API data), http.js (the only fetch), session.js (useSession, updateSession, authHeader), organisation.js (refreshSession: GET /organisation/me or /users/me, run by the shell), access.js (RBAC registry: MENU, SETTINGS_MENU, ACCESS_MENUS, can(session, key, action), isOwner), userSession.js, nav.jsx, validate.js, format.js
    ├── styles/          index.css (colour tokens, base, buttons), mobile.css (phone rules, imported last in App.jsx)
    └── assets/          logos
```

Rules:
- A feature never imports from another feature. Code needed by two or more features goes in `shared/`.
- `shared/` never imports from a feature.
- All network calls go through `shared/lib/http.js`. Each feature keeps its own `api.js` with its endpoints.
- A new screen = a new folder in `features/`, one line in the route table in `app/App.jsx`, and (for signed-in screens) one entry in `MENU` (or `SETTINGS_MENU`) in `shared/lib/access.js` with its `key` and `actions`. Wrap signed-in pages in `<AppShell title description permission="<key>">`.
- RBAC (permissions follow the menus): each menu has up to four permissions, `<key>.create|read|update|delete` (e.g. `inventory.read`). They are created ONLY in the database via pgAdmin; the app never creates, renames or deletes permissions and has no Permissions page. Owners give a role access per menu on the role's Access page (matrix). `read` shows the menu; create/update/delete need read. Check with `can(session, key, action)`. The owner (organisation login, `kind: 'owner'`) can do everything; team members (`kind: 'user'`) get `permissions` from the API. Never hide a check only in the UI: the API must enforce it too.
- Adding a menu = one `MENU` entry + its four rows inserted in `permissions` in pgAdmin. Codes the frontend expects but the DB lacks show as switched-off boxes with a note on the Access page.
- Prefix class names with the feature (e.g. `dash-`, `org-`, `shell-`). All CSS is global, so generic names like `is-done` clash.
- Page-specific styles stay in the feature folder. Only global tokens and shared phone rules live in `shared/styles/`.

## ERP conventions (the product is an ERP: build every screen this way)

- Every business area is: a list view (column headings, one row per record, status chips with icon + word, ⋮ row menu, search and a status/filter switch on one toolbar row) and a form view (breadcrumb title, bordered record header, labelled sections, save row). Create/Edit = full form views; small related records (a product's variants, a category) open in a `Dialog` sub-window.
- Related data lives on the parent's form (variants and images inside the product), saved straight away; the parent's own fields use Save changes.
- Dynamic key/value data stored as JSONB (specifications, variant attributes) uses `PairsEditor`: header + detail rows with suggestions, never fixed fields.
- Primary image = the list thumbnail; others show on the record. Max 5 images per product and per variant (enforced in `ImageManager`).
- Generic list/form pieces live in `shared/components/ui/` (classes `ui-`); feature CSS only for the feature's own look (`inv-`, `team-`).
