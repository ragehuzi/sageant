# Sageant: context for Claude Code

Last updated: 29 Nov 2026. No passwords or keys in this file. Never ask for them, print them or commit them.

## 0. Index
How to use: read only this index, then read the section you need with `Read offset=<line> limit=<n>` or `grep -n "^## 6" claude_context.md`. Line numbers are re-checked on every update.

| # | Section | Line | Read this when |
|---|---|---|---|
| 1 | Who I am and how to work with me | L28 | always, first session |
| 2 | The product | L45 | product, agents, scope questions |
| 3 | Azure setup | L64 | Azure, Postgres server, firewall, costs |
| 4 | Repository and deployment | L81 | folders, GitHub Actions, Docker |
| 5 | Configuration and secrets | L89 | .env, App settings, Jwt keys, DB roles |
| 6 | Code state (API) | L99 | packages, Program.cs, scaffold |
| 7 | Organisation endpoints (signup, login, me) | L117 | auth, JWT, signup, logo upload |
| 7a | Users, roles, permissions endpoints | L141 | users/roles/permissions CRUD |
| 7b | Categories endpoints | L169 | categories CRUD |
| 8 | Database | L182 | tables, indexes, schema files |
| 9 | API conventions and decisions | L192 | how to write new endpoints |
| 10 | Open items | L202 | what is left to do |
| 11 | Session log | L215 | what changed and when |

Other files: `SageantWebApi/API.md` (full endpoint reference: routes, bodies, responses, tokens; update it when an endpoint changes), `SageantWebApi/CLAUDE.md` (API working rules), `SageantFrontend/CLAUDE.md` (frontend rules).

---

## 1. Who I am and how to work with me

- Huzaifa Farooqui, CS student at FAST NUCES Karachi, FYP Fall 2026. Team: Taha Akhtar, Saaim Zeeshan, Huzaifa Farooqui.
- Taha: Supervisor/Order Agent, Shopify, dashboard shell. Saaim: CRM Agent, Notification Agent, WhatsApp. Huzaifa: Inventory Agent, stock, demo data, tests.
- Style: direct, plain language, short sentences. Simplest option that works. Say what to cut first.
- Answer only what I ask. No "next steps" unless asked. Do not repeat what I already did.
- Plans: tasks with owner, how, and a "done when" test.
- Do not invent numbers or API behaviour. If unsure, say so and name the official doc.
- Read the exact error text or screenshot before guessing.
- Read the relevant files before changing anything. Keep changes small. Build with `dotnet build SageantWebApi`.
- Ask before any destructive step (drop tables, delete Azure resources, force-push).
- **Ask questions interactively**: use selectable options (with a recommended one first) plus a free-text "Other".
- **Do not run tests unless I ask.** Build only. I test myself in Postman.
- **Never run git commands.** Give me the command; I run it.
- I am learning: when asked, explain code by file and line number in simple words.
- Before editing, say what and why, and wait for my yes (see `SageantWebApi/CLAUDE.md`).

## 2. The product

Sageant is an ERP-style hub for a small online shop. It connects Shopify, WhatsApp, email and spreadsheets, and keeps orders, stock, customers, messages and run history in one database. AI agents do routine cross-system work. Staff make the final call on sensitive actions. It does not replace Shopify.

Main story: "We received 20 new orders. Check stock, find shortages, update affected orders, notify the customers." Order Agent loads orders, Inventory Agent checks stock, shortages are tagged in Shopify, Notification Agent messages customers on WhatsApp, every step is logged.

Stack:
- Backend: .NET 10 Web API (REST), EF Core, PostgreSQL. System of record.
- Agents: CrewAI (Python), separate service later. Agents act only through tools that call the .NET API, never the database.
- No LangChain/LangGraph unless CrewAI clearly cannot do something; explain why first.
- Front end: React (Vite) in `SageantFrontend/`, 12 screens designed, light mode, accent #2F54D8.
- pgvector in FYP-II for RAG.
- Free tiers: Shopify dev store, WhatsApp Cloud API test number, free LLM API, free email. Each integration behind an interface.
- Secrets only on the server. The browser never sees them.

Principles: (1) the API owns the data; (2) agents use a small allow-listed tool set, business rules are plain code; (3) humans decide sensitive actions; (4) every tool call logged with secrets and phone numbers masked; (5) every dashboard button works or is visibly disabled.

Scope: FYP-I (Sep to Dec 2026, demo on or after 7 Dec 2026, date unconfirmed): requirements, Supervisor routing for 3 intents, Order Agent + Shopify, Inventory Agent, CRM Agent, Notification Agent + WhatsApp, dashboard. FYP-II (4 Jan to 30 Apr 2027): approval pause/resume, forecasting, RAG, audit log and roles, workflow builder, evaluation vs a single-agent baseline.

## 3. Azure setup

Azure for Students ($100 credit, no card). Allowed regions only: East Asia, Malaysia West, Poland Central, Central India, UAE North. Everything is in **East Asia**, resource group **Huzi**. Old group Huzaifa2 exists from a failed attempt; check it holds no leftover server.

| Resource | Name | Details |
|---|---|---|
| PostgreSQL Flexible Server | `sageant-db-fyp` | B1ms, 32 GiB, v16, HA off. Host `sageant-db-fyp.postgres.database.azure.com`. Admin `huzaifa`. Database `sageant`. Public access on, Azure services allowed. |
| App Service plan | `ASP-Huzi-9659` | F1 Free, Linux |
| Web App | `sageant-api` | .NET 10, code deployment. URL `https://sageant-api-gfeyeddhhsbcdvcr.eastasia-01.azurewebsites.net` |
| Storage account | `sageantimages` | StorageV2, LRS. Private blob container `sageantimages`. |

App settings on `sageant-api`: `ConnectionStrings__Default`, `ImageStorage__ConnectionString`, `ImageStorage__Container`, `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`, `Jwt__ExpiryMinutes` (Jwt ones added 22 Nov, Azure key differs from local).

Free-tier facts (re-check in portal): Postgres B1ms free 12 months from account creation, 750 h/month, 32 GB, one server. F1: no Always On (cold start), daily CPU quota (matters for webhooks). Storage and App Service $0 not yet confirmed in Cost Management. pgAdmin server name "Sageant_DB".

Solved before (do not repeat): `SkuNotAvailable` / bad region fixed by East Asia. pgAdmin password failure was a stale saved password; the "no pg_hba.conf ... no encryption" line is only the non-SSL retry. Extensions must be in `azure.extensions` first; the scaffold now shows `pgcrypto` in use, so it is allow-listed. VECTOR not confirmed.

## 4. Repository and deployment

- GitHub `ragehuzi/sageant`, branch `main`, local `D:\sageant`.
- Layout now: `SageantWebApi/` (API, own `CLAUDE.md`), `SageantFrontend/` (React + Vite, own `CLAUDE.md`, `vercel.json`), `Postgres DB/db sql file - schema info.sql`, `Sageant DB SQL Script.sql` (root), `.github/workflows/main_sageant-api.yml`, `README.md`, `claude_context.md`.
- On 29 Nov the working tree showed many deleted files under `SageantFrontend/src/` (uncommitted). Not touched by Claude; ask before assuming why.
- Deploy: GitHub Actions builds/publishes on pushes to `main` touching `SageantWebApi/**` or the workflow file (plus manual dispatch). App Service only runs the output. Code mode: Dockerfiles are ignored by App Service.
- Planned: `db/` with numbered SQL (`001_...sql`), `agents/`, `docs/`, root `.env.example`, Dockerfile + `docker-compose.yml` for teammates. Docker files must be committed, never git-ignored.

## 5. Configuration and secrets

- Real values in git-ignored `D:\sageant\.env` (Claude must never read, print or edit it). Keys use `__`: `ConnectionStrings__Default`, `ImageStorage__ConnectionString`, `ImageStorage__Container`, `Jwt__Key`, `Jwt__Issuer` (`sageant-api`), `Jwt__Audience` (`sageant-clients`), `Jwt__ExpiryMinutes` (`1440`).
- `Program.cs` loads it with `DotNetEnv.Env.TraversePath().Load()` and ignores a missing file (Azure).
- On Azure the same names come from App settings. Env vars override `appsettings.json`.
- App refuses to start if `Jwt:Key` is missing or under 32 chars (on purpose).
- Local and deployed both use the same Azure database: local writes are live data. Each teammate needs their IP in the Postgres firewall.
- Connection string uses the admin `huzaifa` (full rights). Decided 23 Nov: later create a restricted role `sageant_app` (SELECT, INSERT, UPDATE, sequence USAGE, default privileges; **no DELETE for now**; not owner, so no DROP/ALTER). User will do it later; do not write the SQL until asked.
- `.env.example` (fake values) not yet created.

## 6. Code state (API)

Packages (`SageantWebApi.csproj`): `Azure.Storage.Blobs` 12.30.2, `BCrypt.Net-Next` 4.2.0, `DotNetEnv` 3.2.0, `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.15 (11.x needs .NET 11, so pinned), `Microsoft.AspNetCore.OpenApi` 10.0.15, `Microsoft.EntityFrameworkCore.Design`, `Npgsql.EntityFrameworkCore.PostgreSQL` 10.0.3, `Swashbuckle.AspNetCore.SwaggerUI`.

`Program.cs` order: DotNetEnv load, `AddControllers`, `AddOpenApi`, `AddDbContext` (Npgsql, `GetConnectionString("Default")`), Jwt key check, `AddAuthentication(JwtBearer)` with issuer/audience/signing key/lifetime checks and 1 min clock skew, then Development-only `MapOpenApi` + Swagger UI at `/sageant`, `UseHttpsRedirection`, `UseAuthentication`, `UseAuthorization`, `MapControllers`.

`launchSettings.json`: `launchBrowser: true`, `launchUrl: "sageant"`, https `https://localhost:7232`, http `http://localhost:5131`. Swagger is Development-only and has no Bearer "Authorize" button (not built).

Controllers: `OrganisationController.cs`, `RolesController.cs`, `PermissionsController.cs`, `UsersController.cs`, `CategoriesController.cs` (WeatherForecast removed).

Scaffold (database-first). Stop the app first:
```
dotnet ef dbcontext scaffold "Name=ConnectionStrings:Default" Npgsql.EntityFrameworkCore.PostgreSQL --project SageantWebApi --context AppDbContext --context-dir Data --output-dir Data/Entities --no-onconfiguring --force
```
`--table x` limits it (other tables then drop out of the context). Never edit `Data/Entities/*` or `Data/AppDbContext.cs` by hand; use partial classes or re-scaffold. Current entities: `Organisation`, `User`, `Role`, `Permission`, `RolePermission`.

`Organisation` fields: `OrgId (long), Name, Email, Website?, LogoStorageKey?, PasswordHash, Timezone (default Asia/Karachi), Currency (default PKR, char 3), CreatedAt, UpdatedAt`. Column sizes: email 150, name 150, website 255, logo key 800.

## 7. Organisation endpoints (signup, login, me)

File: `SageantWebApi/Controllers/OrganisationController.cs`. Base route `api/sageant/organisation` (lowercase, fixed text, not `[controller]`).

| Endpoint | Auth | Input | Output |
|---|---|---|---|
| `POST /signup` | open | form-data: `email` (req, max 150), `password` (req, 8-100), `name` (req, max 150), `website` (opt, URL, max 255), `logo` (opt file png/jpg/webp, max 2 MB) | `201` orgId, name, website, logoStorageKey, currency, timezone, message. No token. `409` duplicate email. `400` bad input. |
| `POST /login` | open | JSON `{ email, password }` | `200` orgId, name, logoStorageKey, currency, timezone, token, expiresAt. `401` "Invalid email or password." |
| `GET /me` | `[Authorize]` | header `Authorization: Bearer <token>` | `200` org info for `org_id` from the token. Test endpoint, can be removed later. |
| `GET /list` | open | none | `200` `[{ orgId, name, logoUrl }]` (24 h SAS, null if no logo) for the sign-in dropdown (public on purpose; anyone can list orgs and see logos). |
| `PATCH /{id}` | `[Authorize]`, `{id}` must equal token `org_id` (else 403) | form-data, only fields to change: `name, email, password, currentPassword, website, removeWebsite, logo, removeLogo, timezone, currency` | `200` orgId, name, email, website, logoStorageKey, currency, timezone. `400` bad input / nothing sent / wrong currentPassword, `404`, `409` email taken, `502` logo upload failed (nothing changed). |

Signup details: email trimmed + lowercased; duplicate check in code plus the DB unique index (catch `PostgresException` 23505 → 409); password hashed with BCrypt; currency/timezone from DB defaults; logo uploaded after the row is saved to `organisations/{orgId}/logo.{ext}` in the private container, path saved in `logo_storage_key`. If upload fails the account stays, `logoStorageKey` is null, `message` explains, error logged. Container must already exist. Only extension + content type are checked, not file bytes.

PATCH details: email or password change needs `currentPassword`. New logo gets a unique key `organisations/{id}/logo-{guid}.{ext}`, uploaded before saving; the old blob is deleted only after the save works (failure only logged). Cannot send `logo`+`removeLogo` or `website`+`removeWebsite` together. Timezone checked with `TimeZoneInfo`, currency 3 letters (stored upper case).

Logo link: login, me and PATCH also return `logoUrl`, a read-only SAS link valid 24 h, made by private `LogoUrl(key)` from the storage connection string (container stays private). Null if no logo or if the link fails (error logged). Signup returns only `logoStorageKey`.

Login details: email match ignores case; BCrypt verify (pgcrypto `crypt(...,gen_salt('bf'))` hashes verified OK on 20 Nov); one generic 401 message.

JWT: HMAC-SHA256, claims `org_id` and `name` only, 24 h expiry (`Jwt:ExpiryMinutes`, default 1440). Created in private `CreateToken` method in the controller. Checked on every request by `UseAuthentication()`. Rule for every new endpoint: put `[Authorize]` on it and take `OrgId` from the `org_id` claim, never from the body. No refresh token, no logout, no login rate limit yet.

Demo org: "Demo Shop", org_id 1, PKR, Asia/Karachi. Ask Huzaifa for its email and password; do not store them here.

## 7a. Users, roles, permissions endpoints

Files: `Controllers/RolesController.cs`, `PermissionsController.cs`, `UsersController.cs`. All `[Authorize]`; see token kinds below. Every query filtered by `org_id` from the token (`private long OrgId`). JSON bodies. PATCH = send only fields to change. Unique-index errors (23505) caught and returned as `409`.

Token kinds (30 Nov): org token has `kind=org` (old tokens without `kind` also count as org); user token has `kind=user, org_id, user_id, role_id, name`. Policies in `Program.cs`: `OrgOnly` (kind != user) and `UserOnly`. All create/update/delete, `GET roles`, `GET users*`, user photo, `organisation/me` and org PATCH are **OrgOnly**. A user token may call: `GET users/me`, `GET roles/{id}` and `GET roles/{id}/permissions` **only for their own current role** (checked in DB, user must be active), `GET permissions*`.

| Route (`api/sageant/...`) | What it does |
|---|---|
| `POST users/login` `{ orgId, email, password }` | open; `401` generic if wrong or deactivated; sets `last_login_at`; returns `{ user, org: { orgId, name, logoUrl, currency, timezone }, token, expiresAt }` |
| `GET users/me` | UserOnly; `{ user, org }`; `401` if deactivated |
| `GET roles`, `GET roles/{id}` | list (with userCount) / one role with its permissions |
| `POST roles` `{ roleName }` | create, never `is_system`; `409` duplicate name in org |
| `PATCH roles/{id}` `{ roleName }` | rename; `409` if system role or name taken |
| `DELETE roles/{id}` | real delete; `409` if system role or still has users; role_permissions removed by DB cascade |
| `GET roles/{id}/permissions` | permissions of the role |
| `PUT roles/{id}/permissions` `{ permissionIds: [1,4] }` | replaces the whole list (diff: remove/add, one SaveChanges); `[]` clears; `409` for system roles; `400` unknown ids |
| `GET permissions`, `GET permissions/{id}` | shared catalogue (all orgs) |
| `POST permissions` `{ code, description? }` | code like `order.edit`, saved lowercase, unique |
| `PATCH permissions/{id}` | code and/or description (`""` clears description) |
| `DELETE permissions/{id}` | real delete; `409` while any role uses it |
| `GET users`, `GET users/{id}` | active + deactivated users with roleName; never password_hash |
| `POST users` `{ fullName, email, password, roleId, phone? }` | role must be in this org; email unique across all orgs (`ux_users_email`) |
| `PATCH users/{id}` | fullName, email, phone (`""` clears), password (org resets it, no current password), roleId, isActive |
| `DELETE users/{id}` | **deactivates** (`is_active = false`), row kept |
| `POST users/{id}/photo` (form-data `photo`), `DELETE users/{id}/photo` | png/jpg/webp max 2 MB to `users/{orgId}/{userId}/photo-{guid}.ext`; old blob deleted after save; all user responses have `profileImageStorageKey` + `profileImageUrl` (24 h SAS) |

Known limits: a deactivated user's token still passes `GET permissions` until it expires. Permissions are shared, so any org can change or delete codes for everyone (user's choice, 29 Nov). Permission codes are stored but **not checked** yet. System roles can only be made with SQL. A user email may equal an organisation email (separate tables).

## 7b. Categories endpoints

File: `Controllers/CategoriesController.cs`, route `api/sageant/categories`. Class `[Authorize]`: GET works with org or team-member token; POST/PATCH/DELETE are `OrgOnly`. All queries filtered by token `org_id`.

| Route | What it does |
|---|---|
| `GET categories` | flat list `{ categoryId, categoryName, parentCategoryId, productCount, createdAt }`, sorted by name; frontend builds the tree |
| `POST categories` `{ categoryName, parentCategoryId? }` | parent must be in org; sibling name unique ignoring case (`409`); `201` |
| `PATCH categories/{id}` | `categoryName`, `parentCategoryId`, `removeParent` (true = top level; not both). Parent cannot be itself or its own sub-category (`400`, stops cycles) |
| `DELETE categories/{id}` | deletes the category **and all its sub-categories** in one SaveChanges; `409` if any product uses one of them; `204` |

Name check is in code (`NameTaken`, case-insensitive); the DB index is exact-match only, and its 23505 error is also caught as `409`. A deactivated team member's token can still read until it expires.

## 8. Database

- Source of truth: `sageant_schema_draft3.sql` (Claude Project, 16 tables: organisations, users, customers, categories, products, product_variants, product_images, inventory_levels, suppliers, purchases, purchase_items, orders, order_items, inventory_movements, messages). Multi-tenant: `org_id` on tenant tables, composite FKs `(org_id, id)`, JSONB, generated `available` in inventory_levels, partial unique indexes, `NULLS NOT DISTINCT`.
- EF mapping for composite FKs: `HasForeignKey(new { OrgId, XId })` + `HasPrincipalKey(new { OrgId, Id })`. Later: global query filter on `OrgId` from the JWT.
- Repo SQL files: `Sageant DB SQL Script.sql` (root) creates `organisations`, `users`, `roles`, `permissions`, `role_permissions`; `Postgres DB/db sql file - schema info.sql`.
- Live indexes known: `ux_organisations_email ON organisations (lower(email))`, `ux_users_email ON users (lower(email))` (login is global).
- `organisations` deviates from Draft 3: has `email`, `password_hash`, `logo_storage_key`. Org-level login exists now while `users` also has its own table; reconcile org login vs user login before building user auth.
- Images in Blob Storage; DB stores only the `storage_key` path, never a URL. Showing images later needs short-lived SAS links (recommended, not built).
- Save each schema change as numbered SQL in `db/` (planned).

## 9. API conventions and decisions

- One project, feature folders later (`Features/<Name>/`, `Integrations/`, `Common/`). Code is still flat. No extra classes, files or layers unless asked.
- Business rules in plain code; controllers thin (currently logic lives in the controller by choice, to stay simple).
- No DTOs for now; return anonymous objects with safe fields. Never return `password_hash`.
- Validation by attributes on request records. Generic 401 messages. Credentials via POST body.
- Short one-line comments in easy words.
- After code changes: check packages with `dotnet list SageantWebApi package`, build, report result.
- Planned: `docs/api-conventions.md` (success `{ "data": ... }`, error `{ "error": { code, message, details } }`), not written.

## 10. Open items

1. Create `sageant_app` restricted role and switch both connection strings (user will do later; no DELETE).
2. (done 29 Nov: SAS logoUrl) Consider a separate refresh if pages stay open over 24 h.
3. Reconcile organisation login vs `users` login; then role/permission checks.
4. Run the rest of Draft 3 and re-scaffold.
5. Swagger Bearer "Authorize" button (optional).
6. Login rate limit; refresh tokens (FYP-II).
7. Confirm VECTOR in `azure.extensions`.
8. Check Cost Management shows $0 and the free offer runs past 30 Apr 2027.
9. Commit `.env.example`, numbered SQL in `db/`, Dockerfile + `docker-compose.yml`.
10. Create `agents/` (CrewAI); deploy as a second service later.

## 11. Session log

- **15-20 Nov**: Azure resources created; deploy pipeline working; organisations table + scaffold; first verify endpoint.
- **20 Nov**: saved this file and `SageantWebApi/CLAUDE.md`. BCrypt build error fixed (4.2.0). Login changed to name + password, tested locally (200/401).
- **20-22 Nov**: `email` column added by Huzaifa and scaffolded. Login changed to email + password (case-insensitive). JWT added (package, Program.cs, `CreateToken`, `/me`). Jwt keys added to `.env` and Azure.
- **22-23 Nov**: Signup endpoint with optional logo upload to Blob (`Azure.Storage.Blobs`). Routes made lowercase: `/signup`, `/login`, `/me`. Discussed restricted DB role (deferred).
- **29 Nov**: this file restructured with an index. PATCH /{id} update endpoint added. logoUrl (24 h SAS) added to login, me, PATCH. Repo now also has `SageantFrontend/`, user/role/permission entities and root SQL script. Users, roles, permissions CRUD controllers added (org token). User photo endpoints added. 30 Nov: org list, user login, users/me, token kinds + OrgOnly/UserOnly policies. 2 Dec: Categories CRUD controller.
