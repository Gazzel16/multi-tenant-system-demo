# System Demo

**This project is for demonstration purposes only.** It is not a production product and must not be used by other users as a live business system.

System Demo is a multi-tenant inventory platform that shows how companies buy stock into warehouses and move it out to hubs.

**RBAC** — Super Admin creates companies, users, and roles. Roles control which pages and permissions a user gets. Company supervisors can further limit staff dashboards. Users are also assigned to facilities (warehouse or hub) so access follows both role and location.

**Catalog & purchasing** — Shared or company-owned products, brands, suppliers, and units. Warehouses create supplier purchase orders and post goods receipts, which increase on-hand inventory and write immutable stock movements.

**Inventory** — Balances sit per facility + product in base units. Every stock change is ledgered (PO receive in, dispatch out, hub receive in). History and exports show the full movement trail.

**Transfers (material requests)** — A hub requests stock from a linked supplying company’s warehouse: draft → submit → approve/reject → dispatch → receive. Dispatch deducts warehouse stock; receipt adds hub stock. Hub-to-hub transfers are planned later.

**Stack** — Next.js App Router frontend with a separate Express 5 API on Node.js. TypeScript, Redux Toolkit, Tailwind CSS, shadcn/ui, Lucide React, Prisma ORM, and Postgres with cookie-based app auth (password + Google).

## Folder structure

```text
system-demo/
  docs/                     Architecture, features, and domain guides
  prisma/
    schema.prisma           Models for Prisma Client and migrations
    migrations/             Committed SQL migration history
    seed.ts                 Super-admin profile and global role assignment
  scripts/database/         Seed orchestration helpers
  public/                   Static assets
  src/
    app/                    Next.js App Router pages and layouts
      (app)/                Authenticated app shell routes
      dashboard/
      login/
      docs/
      layout/               App shell (sidebar, header)
    components/             Feature UI by resource
      common/               Shared list, table, filter, dialog helpers
      ui/                   Locally owned shadcn/ui primitives
      users/, roles/, companies/, inventory/, …
    hooks/                  Shared React hooks
    types/                  Frontend request/response types (not imported by server)
    lib/
      store/                Redux slices and typed hooks
      auth/                 Page catalog and permission keys
      openapi.ts            Shared API specification
    server/                 Express backend (never imported by the frontend)
      index.ts              Node.js service entry
      app.ts                Middleware, router mount, error handling
      auth/                 Session cookies, password helpers, auth middleware
      routes/               Resource routers + health/OpenAPI
      controllers/          {entity}_controller.ts
      services/             {entity}_service.ts
      repositories/         {entity}_repository.ts
      schema/               Server-only record and write types
    generated/prisma/       Generated Prisma Client (Git-ignored)
  .env.example
  next.config.ts            Includes Express /api proxy
  prisma.config.ts
  package.json
  README.md
```

Request flow is route → controller → service → repository. Feature UI lives under `src/components/{resource}/`; a page only renders that resource’s `list.tsx`. See [folder structure](docs/FOLDER_STRUCTURE.md), [pages and views](docs/PAGE_VIEWS.md), and [backend structure](docs/BACKEND_STRUCTURE.md).

## Schema design

Auth credentials live outside the app database. Profiles, RBAC, companies, facilities, catalog, purchasing, inventory, and material requests are modeled in Postgres via Prisma.

```mermaid
erDiagram
  user ||--o{ user_role : "global roles"
  roles ||--o{ user_role : "definitions"
  user ||--o{ user_company : "memberships"
  company ||--o{ user_company : "members"
  user_company ||--o{ user_company_role : "company roles"
  roles ||--o{ user_company_role : "definitions"
  roles ||--o{ role_pages : "pages"
  roles ||--o{ role_permissions : "permissions"

  company ||--o{ facility : "warehouse or hub"
  user ||--o{ user_facility : "assignments"
  facility ||--o{ user_facility : "staff"

  company ||--o{ product : "catalog"
  brand ||--o{ product : "brand"
  facility ||--o{ inventory : "balances"
  product ||--o{ inventory : "on hand"
  inventory ||--o{ stock_movement : "ledger"

  company ||--o{ purchase_order : "supplier POs"
  purchase_order ||--o{ receiving : "goods receipt"
  receiving ||--o{ stock_movement : "po_receive_in"

  company ||--o{ material_request : "hub requests"
  material_request ||--o{ material_request_dispatch : "warehouse out"
  material_request ||--o{ material_request_receiving : "hub in"
  material_request_dispatch ||--o{ stock_movement : "dispatch_out"
  material_request_receiving ||--o{ stock_movement : "receive_in"
```

| Area | Main tables | Role |
| --- | --- | --- |
| Identity & RBAC | `user`, `roles`, `user_role`, `user_company`, `user_company_role`, `role_pages`, `role_permissions` | Global vs company roles, page grants, permissions |
| Tenancy & sites | `company`, `facility`, `user_facility`, `company_supply_relationship` | Companies, warehouses/hubs, staff assignment, supply links |
| Catalog | `measurement`, `measurement_unit`, `brand`, `variant`, `product_type`, `product`, `supplier` | Shared or company-owned master data |
| Purchasing | `purchase_order`, `purchase_order_item`, `receiving`, `receiving_item` | Supplier PO → posted receipt into warehouse stock |
| Inventory | `inventory`, `stock_movement` | Per-facility balances and append-only movements |
| Transfers | `material_request`, items, dispatch, receiving, events | Hub requests from supplying warehouse; stock out then in |

Stock quantity is stored only in **base units** per product per facility. Draft documents never change stock; posting does. Movements are immutable and tied to a single source line (`po_receive_in`, `dispatch_out`, or `receive_in`).

Full RBAC rules: [data model](docs/DATA_MODEL.md). Warehouse path: [warehouse inventory](docs/WAREHOUSE_INVENTORY.md). Inventory ledger: [inventory](docs/INVENTORY.md). Transfers: [material requests](docs/MATERIAL_REQUESTS.md). Prisma models: `prisma/schema.prisma`.

## Setup

Use Node.js 22.12+ (Node.js 24 recommended) and npm. On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

```sh
npm install
cp .env.example .env
```

Set `DATABASE_URL` to your Postgres connection string and `SESSION_SECRET` to a long random value (32+ characters). Optional Google login uses `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Express reads `.env` via dotenv and Next.js reads it automatically.

```sh
npm run db:deploy
npm run dev
```

Open http://localhost:3000. Express listens on http://127.0.0.1:4000. `/api/*` requests go through the Next.js proxy, so the browser uses a single origin and session cookies stay on the frontend host. Set `APP_ORIGIN` to the exact browser origin, including the port; mutation requests from other origins are rejected.

For local development, `API_ORIGIN`, `API_HOST`, `API_PORT`, and `APP_ORIGIN` are optional: the code defaults to `http://127.0.0.1:4000`, `127.0.0.1`, `4000`, and `http://localhost:3000` respectively. Business API routers belong in `src/server/routes/`; no `src/app/api` folder is needed for this Express setup.

Sign in with an admin-provisioned account using its app password or Continue with Google. Public registration is disabled; provision profiles through the seed or protected users API. See the Google login guide for OAuth redirect URIs. `/docs` serves Swagger UI and `/api/openapi` serves the spec. `/api/health` reports API liveness; it does not verify database connectivity.

## Seed the first super-admin

Add `SESSION_SECRET`, `SEED_SUPER_ADMIN_EMAIL`, and `SEED_SUPER_ADMIN_PASSWORD` to your local `.env` using `.env.example` as the template. Do not prefix the secret or password with `NEXT_PUBLIC_`.

```sh
npm run db:deploy
npm run db:seed
npm run dev
```

The seed creates a database profile with a hashed password, the global/system `super_admin` role, and its `user_role` assignment. It does not require a company membership or expose public registration. Reruns reuse an existing account without resetting its password and upsert the database records without duplicate assignments. Set `SEED_SUPER_ADMIN_FULL_NAME` to save the profile name; leaving it blank uses `Super Admin`. The sidebar displays this name above the email and Logout button. If an account already exists, use its existing password to log in.

Open `/login` and enter the seed credentials. Successful login redirects to `/dashboard`. Its Next.js proxy verifies the session through Express before allowing access and forwards session cookies to the browser. Missing sessions redirect to `/login`; unavailable authentication returns 503. The dashboard has a fixed sidebar on desktop; super-admins see all registered pages including Users, Roles and Companies and a compact mobile header with a menu button that opens the sidebar. Its content area scrolls independently. The page is available to authenticated users; future administrative actions must separately enforce the global role.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run Next.js and Express together with reload |
| `npm run dev:web` / `npm run dev:api` | Run either process independently |
| `npm run build` | Generate Prisma Client and build Next.js |
| `npm run start` | Run both processes after build |
| `npm run start:web` / `npm run start:api` | Start either production process |
| `npm run lint` | Check source and layer boundaries |
| `npm run typecheck` | Generate Prisma Client and check TypeScript |
| `npm run db:generate -- --name add_resource` | Create a Prisma migration for review without applying it |
| `npm run db:migrate -- --name add_resource` | Create/apply Prisma migrations during development |
| `npm run db:validate` | Validate the Prisma schema |
| `npm run db:client` | Generate Prisma Client after model changes |
| `npm run db:status` | Inspect Prisma migration status |
| `npm run db:deploy` | Apply committed Prisma migrations |
| `npm run db:seed` | Create/reuse the seeded super-admin with Prisma |
| `npm run db:studio` | Inspect the database |

The API runs TypeScript with `tsx` in development and production. Keep runtime dependencies installed for the API; don't prune `tsx`. `build` does not require a running database and does not apply migrations.

Prisma manages queries, transactions, seeding, and migrations using the original committed SQL history. Prisma Client is generated from the model schema. See [database migration workflow](docs/PRISMA.md).

## Guides

- [Project features](docs/FEATURES.md)
- [Warehouse inventory (locations, PO, receiving, turnover)](docs/WAREHOUSE_INVENTORY.md)
- [Folder structure](docs/FOLDER_STRUCTURE.md)
- [Dialog structure](docs/DIALOG_STRUCTURE.md)
- [Pages, lists, and views](docs/PAGE_VIEWS.md)
- [Card views](docs/CARD_VIEWS.md)
- [Architecture and CRUD playbook](docs/ARCHITECTURE.md)
- [Backend structure and request flow](docs/BACKEND_STRUCTURE.md)
- [Backend layers and function naming](docs/CODE_CONVENTIONS.md)
- [Prisma repositories and migrations](docs/PRISMA.md)
- [Authentication and access control](docs/SECURITY.md)
- [Authentication Redux requests](docs/AUTH_REDUX.md)
- [Users, roles, and company assignments](docs/DATA_MODEL.md)
- [Company supervisors and staff](docs/COMPANY_STAFF.md)
- [Roles UI, API and Redux](docs/ROLES.md)
- [Companies UI, API and Redux](docs/COMPANIES.md)
- [Google login setup and production checklist](docs/GOOGLE_AUTH.md)
- [Theme colors and component styling](docs/THEME.md)
- [Reusable Quick Filter and Users integration](docs/QUICK_FILTER.md)
- [Responsive pagination and array helper](docs/RESPONSIVE_PAGINATION.md)
- [Server list sorting and newest-first defaults](docs/SORTING.md)
- [Reusable table, column freezing and row actions](docs/DATA_TABLE.md)

Root-level guide links point to the implemented documentation. Express replaces the API-route layer from those references at your request. `server-only` is intentionally absent: it is a Next.js bundler marker that cannot run in standalone Express. ESLint prohibits frontend components and Redux slices from importing server or generated database code.

## Deployment

Deploy the Next.js frontend and Express API as separate Node.js services, or on the same host behind a reverse proxy. Set `API_ORIGIN` to the API's reachable URL before building Next.js; set `APP_ORIGIN` on Express to the public frontend origin. In production, use HTTPS for the frontend and proxy. Set `API_HOST=0.0.0.0` if deploying Express in a container, and keep the API private behind the frontend/reverse proxy when possible.

Install dependencies, run `npm run db:deploy` against your production database, then run `npm run build` and start the services. A single Vercel deployment does not host this standalone Express process; host the API separately. Configure Supabase's site URL and email settings for your production frontend. Login sets HttpOnly session cookies. Provision user accounts through Supabase administration; the application does not expose registration.
