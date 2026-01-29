# Operator TanStack DB Web Starter - Deep Analysis Report

**Generated:** 2026-01-24  
**Repository:** `~/Dev/operator`  
**Upstream:** https://github.com/electric-sql/electric/tree/main/examples/tanstack-db-web-starter

---

## 1. Repo Topology

### High-Level Directory Structure

```
operator/
├── src/
│   ├── db/                    # Database schema and migrations
│   │   ├── schema.ts          # Main domain schema (projects, todos)
│   │   ├── auth-schema.ts     # Better-auth tables (users, sessions, accounts)
│   │   ├── connection.ts      # Drizzle ORM connection pool
│   │   └── out/               # Generated migration files
│   ├── lib/                    # Core application libraries
│   │   ├── collections.ts     # TanStack DB collection definitions
│   │   ├── electric-proxy.ts  # Electric shape proxy utilities
│   │   ├── auth.ts            # Better-auth server configuration
│   │   ├── auth-client.ts     # Better-auth client + auth state collection
│   │   ├── trpc.ts            # tRPC server setup + transaction ID helpers
│   │   ├── trpc-client.ts     # tRPC client configuration
│   │   └── trpc/              # tRPC routers (projects, todos, users)
│   ├── routes/                # TanStack Router file-based routes
│   │   ├── __root.tsx         # Root layout
│   │   ├── _authenticated.tsx # Auth-protected layout wrapper
│   │   ├── _authenticated/    # Protected routes
│   │   │   ├── index.tsx      # Redirects to first project
│   │   │   └── project/
│   │   │       └── $projectId.tsx  # Project detail page with todos
│   │   ├── login.tsx          # Login/signup page
│   │   └── api/               # API routes
│   │       ├── auth/          # Better-auth endpoints
│   │       ├── projects.ts    # Electric shape proxy for projects
│   │       ├── todos.ts       # Electric shape proxy for todos
│   │       ├── users.ts       # Electric shape proxy for users
│   │       └── trpc/          # tRPC endpoint handler
│   ├── router.tsx             # Router configuration
│   ├── server.ts              # Server entry point
│   └── start.tsx              # Client entry point
├── docker-compose.yaml         # Postgres + Electric services
├── drizzle.config.ts          # Drizzle migration config
├── vite.config.ts             # Vite + TanStack Start + Caddy plugin
├── package.json               # Dependencies and scripts
└── README.md                  # Comprehensive documentation
```

### Purpose of Major Folders

- **`src/db/`**: Database schema definitions using Drizzle ORM. Contains domain tables (`projects`, `todos`) and auth tables (`users`, `sessions`, `accounts`, `verifications`). Migrations are generated via `drizzle-kit` and stored in `out/`.

- **`src/lib/collections.ts`**: Central definition of TanStack DB collections. Each collection uses `electricCollectionOptions` from `@tanstack/electric-db-collection` to configure Electric sync and tRPC mutation handlers.

- **`src/lib/electric-proxy.ts`**: Utilities for proxying Electric shape requests. Handles URL preparation, query param forwarding, and Electric Cloud authentication.

- **`src/lib/trpc/`**: tRPC routers implementing CRUD mutations. Each router validates auth, checks ownership, generates transaction IDs for Electric sync, and returns `{ item, txid }` tuples.

- **`src/routes/api/`**: Server-side API routes. Shape proxy routes (`projects.ts`, `todos.ts`, `users.ts`) validate sessions and add row-level filters before forwarding to Electric. tRPC route handles all mutations.

- **`src/routes/_authenticated/`**: Protected UI routes. Layout includes sidebar navigation, project list, and user session display. Project detail page shows todos with CRUD operations.

---

## 2. Runtime Surface Map

### Routes/Pages

1. **`/login`** (`src/routes/login.tsx`)
   - Simple email/password form
   - Auto-creates accounts in dev mode (any email/password works)
   - Redirects to `/` on success

2. **`/_authenticated`** (Layout, `src/routes/_authenticated.tsx`)
   - Protected wrapper that checks session via `beforeLoad`
   - Sidebar with project list and "New Project" form
   - Header with user email and logout button
   - Auto-creates "Default" project if user has none

3. **`/_authenticated/`** (`src/routes/_authenticated/index.tsx`)
   - Redirects to first project (`/project/$projectId`)
   - Preloads `projectCollection` and `todoCollection` in loader

4. **`/_authenticated/project/$projectId`** (`src/routes/_authenticated/project/$projectId.tsx`)
   - Main application page
   - Displays project name (editable via prompt), description (editable), todo list
   - Add/complete/delete todos
   - Project members management (owner can add/remove shared users)
   - Uses multiple `useLiveQuery` calls for todos, users, projects, and computed user lists

### Key UI Components

- **Project List Sidebar**: Live query of `projectCollection`, renders as navigation links
- **Todo List**: Live query filtered by `project_id`, supports inline editing
- **Project Members**: Cross-collection query joining `projects` and `users`, owner can toggle membership via checkboxes

### Background Processes

- **Electric Sync**: Continuous HTTP/2 streaming from Electric server (port 30000) via shape proxies. Maintains persistent connections for real-time updates.
- **No polling**: All data updates are push-based via Electric shapes
- **No WebSockets**: Electric uses HTTP/2 Server-Sent Events (SSE) for streaming

---

## 3. Data Model

### Tables/Entities

#### Domain Tables (from `src/db/schema.ts`)

1. **`projects`**
   - `id` (integer, auto-increment primary key)
   - `name` (varchar 255, required)
   - `description` (text, nullable)
   - `shared_user_ids` (text[], default `[]`) - Array of user IDs with access
   - `created_at` (timestamptz, default now)
   - `owner_id` (text, FK to `users.id`, cascade delete)

2. **`todos`**
   - `id` (integer, auto-increment primary key)
   - `text` (varchar 500, required)
   - `completed` (boolean, default false)
   - `created_at` (timestamptz, default now)
   - `user_id` (text, FK to `users.id`, cascade delete) - Creator
   - `project_id` (integer, FK to `projects.id`, cascade delete)
   - `user_ids` (text[], default `[]`) - Denormalized list of users with access (synced via triggers)

#### Auth Tables (from `src/db/auth-schema.ts`, Better-auth)

1. **`users`**
   - `id` (text, primary key)
   - `name`, `email` (unique), `email_verified`, `image`
   - `created_at`, `updated_at`

2. **`sessions`**
   - `id`, `token` (unique), `expires_at`
   - `user_id` (FK to `users.id`, cascade delete)
   - `ip_address`, `user_agent`

3. **`accounts`**
   - OAuth/provider account linking
   - `user_id` (FK to `users.id`, cascade delete)

4. **`verifications`**
   - Email verification tokens

### Relationships

- **Projects → Users**: Many-to-one via `owner_id`, many-to-many via `shared_user_ids` array
- **Todos → Projects**: Many-to-one via `project_id` (cascade delete)
- **Todos → Users**: Many-to-one via `user_id` (creator), many-to-many via `user_ids` array (denormalized)

### Indexes

No explicit indexes defined in schema. Relies on:
- Primary keys (auto-indexed)
- Foreign keys (auto-indexed)
- Unique constraints (`users.email`, `sessions.token`)

### Database Triggers

From migration `0000_slimy_frank_castle.sql`:

1. **`sync_todo_user_ids()`**: When `projects.shared_user_ids` or `owner_id` changes, updates all todos in that project to include the new user list
2. **`populate_todo_user_ids()`**: On todo insert, populates `user_ids` from the project's owner + shared users

These triggers maintain denormalized `todos.user_ids` for efficient filtering in Electric shapes.

### Type Generation

- **Zod schemas**: Generated via `drizzle-zod` (`createSelectSchema`, `createInsertSchema`, `createUpdateSchema`) in `src/db/schema.ts`
- **TypeScript types**: Inferred from Zod schemas (`z.infer<typeof selectProjectSchema>`)
- **Flow to UI**: Types flow through collection schemas → `useLiveQuery` returns typed data

---

## 4. ElectricSQL Integration (Authoritative)

### Electric Initialization

**No explicit client initialization in application code.** Electric is accessed entirely through:
1. Shape proxy routes (`/api/projects`, `/api/todos`, `/api/users`) that forward to Electric
2. TanStack DB collections using `electricCollectionOptions` which internally use `@electric-sql/client`

The Electric client is initialized by `@tanstack/electric-db-collection` when collections are created. Configuration comes from `shapeOptions.url` pointing to proxy routes.

### Shape Definitions

Shapes are defined **implicitly** via proxy routes that add `table` and `where` query parameters:

**Projects Shape** (`src/routes/api/projects.ts`):
```typescript
originUrl.searchParams.set(`table`, `projects`)
const filter = `owner_id = '${session.user.id}' OR '${session.user.id}' = ANY(shared_user_ids)`
originUrl.searchParams.set(`where`, filter)
```

**Todos Shape** (`src/routes/api/todos.ts`):
```typescript
originUrl.searchParams.set(`table`, `todos`)
const filter = `'${session.user.id}' = ANY(user_ids)`
originUrl.searchParams.set(`where`, filter)
```

**Users Shape** (`src/routes/api/users.ts`):
```typescript
originUrl.searchParams.set(`table`, `users`)
// No WHERE filter - all users synced (used for member selection UI)
```

### Auth/Session Impact

**Session validation happens in every shape proxy route** (`src/routes/api/projects.ts`, `src/routes/api/todos.ts`, `src/routes/api/users.ts`):

```typescript
const session = await auth.api.getSession({ headers: request.headers })
if (!session) {
  return new Response(JSON.stringify({ error: `Unauthorized` }), { status: 401 })
}
```

Session cookies are automatically forwarded from browser → proxy route → Electric (via `proxyElectricRequest` which preserves headers).

### Sync Boundaries

- **Per-user filtering**: All shapes filter by `session.user.id`
  - Projects: User is owner OR in `shared_user_ids`
  - Todos: User is in `user_ids` array (denormalized from project membership)
  - Users: No filter (all users synced for UI member selection)

- **No organization/tenant boundaries**: Single-tenant model with user-level access control

### Proxy Routes/Middleware

**Shape Proxy Pattern** (`src/lib/electric-proxy.ts`):

1. **`prepareElectricUrl(requestUrl)`**: 
   - Extracts Electric URL from `ELECTRIC_URL` env (defaults to `http://localhost:30000`)
   - Builds `/v1/shape` endpoint URL
   - Copies Electric protocol query params (`ELECTRIC_PROTOCOL_QUERY_PARAMS`)
   - Adds Electric Cloud auth if `ELECTRIC_SOURCE_ID` and `ELECTRIC_SECRET` are set

2. **`proxyElectricRequest(originUrl)`**:
   - Fetches from Electric server
   - Removes `content-encoding` and `content-length` headers (to allow streaming)
   - Sets `Vary: cookie` header
   - Returns streaming response

**Routes** (`src/routes/api/*.ts`):
- Each route validates session, adds `table` and `where` params, then calls `proxyElectricRequest`
- Routes are TanStack Router file-based routes with `server.handlers.GET`

### Data Flow Narrative: Postgres → Electric → Client → UI

**Step-by-step flow:**

1. **Database Change** (Postgres):
   - User creates/updates/deletes via tRPC mutation
   - tRPC router generates transaction ID: `pg_current_xact_id()::xid::text` (`src/lib/trpc.ts:generateTxId`)
   - Change written to Postgres with transaction ID

2. **Electric Capture** (Electric Server):
   - Electric reads WAL (Write-Ahead Log) from Postgres (configured with `wal_level=logical` in `docker-compose.yaml`)
   - Electric tracks changes with transaction IDs

3. **Shape Subscription** (Client):
   - TanStack DB collection calls `collection.preload()` or first `useLiveQuery`
   - Collection's `electricCollectionOptions.shapeOptions.url` points to `/api/projects` (proxy route)
   - Proxy route validates session, adds `table=projects&where=...` params
   - Request forwarded to `http://localhost:30000/v1/shape?table=projects&where=...`
   - Electric returns initial data + establishes HTTP/2 SSE stream

4. **Data Reception** (TanStack DB):
   - `@tanstack/electric-db-collection` receives shape data
   - Parses timestamps via `parser.timestamptz` function
   - Validates against Zod schema (`selectProjectSchema`)
   - Inserts/updates items in normalized TanStack DB collection

5. **UI Update** (React):
   - `useLiveQuery` reactively reads from collection
   - Query engine (differential dataflow) computes results incrementally
   - React re-renders only affected components

6. **Subsequent Changes**:
   - Electric streams incremental updates via SSE
   - TanStack DB applies diffs to collection
   - `useLiveQuery` automatically re-computes and triggers re-render

**Optimistic Updates Flow:**

1. User calls `projectCollection.insert({ ... })`
2. TanStack DB immediately applies change optimistically (UI updates instantly)
3. Collection's `onInsert` handler calls `trpc.projects.create.mutate(...)`
4. tRPC returns `{ item, txid }`
5. Collection matches `txid` when Electric syncs the change
6. Optimistic state is confirmed/replaced with server data

---

## 5. TanStack DB Integration

### Collection Definitions

**Location**: `src/lib/collections.ts`

**Pattern**: All collections use `electricCollectionOptions` from `@tanstack/electric-db-collection`:

```typescript
export const projectCollection = createCollection(
  electricCollectionOptions({
    id: `projects`,
    shapeOptions: {
      url: new URL(`/api/projects`, window.location.origin).toString(),
      parser: { timestamptz: (date: string) => new Date(date) },
    },
    schema: selectProjectSchema,
    getKey: (item) => item.id,
    onInsert: async ({ transaction }) => { ... },
    onUpdate: async ({ transaction }) => { ... },
    onDelete: async ({ transaction }) => { ... },
  })
)
```

**Collections Defined:**

1. **`usersCollection`**: Read-only (no mutation handlers), syncs all users
2. **`projectCollection`**: Full CRUD with tRPC handlers
3. **`todoCollection`**: Full CRUD with tRPC handlers

### Query Expression

**Live Queries** use `useLiveQuery` hook from `@tanstack/react-db`:

**Simple query** (`src/routes/_authenticated.tsx:63`):
```typescript
const { data: projects } = useLiveQuery((q) => q.from({ projectCollection }))
```

**Filtered query** (`src/routes/_authenticated/project/$projectId.tsx:31`):
```typescript
const { data: todos } = useLiveQuery(
  (q) => q
    .from({ todoCollection })
    .where(({ todoCollection }) => eq(todoCollection.project_id, parseInt(projectId, 10)))
    .orderBy(({ todoCollection }) => todoCollection.created_at),
  [projectId]
)
```

**Cross-collection query** (`src/routes/_authenticated/project/$projectId.tsx:46`):
```typescript
const { data: usersInProjects } = useLiveQuery(
  (q) => q
    .from({ projects: projectCollection })
    .where(({ projects }) => eq(projects.id, parseInt(projectId, 10)))
    .fn.select(({ projects }) => ({
      users: projects.shared_user_ids.concat(projects.owner_id),
      owner: projects.owner_id,
    })),
  [projectId]
)
```

**Where queries happen**: In React components via `useLiveQuery`. No server-side queries - all reads are client-side from synced collections.

### Mutations

**Optimistic Updates Pattern**:

1. **Insert** (`src/routes/_authenticated.tsx:72`):
```typescript
projectCollection.insert({
  id: Math.floor(Math.random() * 100000),
  name: newProjectName.trim(),
  owner_id: session.user.id,
  shared_user_ids: [],
  created_at: new Date(),
})
```
- UI updates immediately
- `onInsert` handler calls tRPC
- tRPC returns `txid`
- Electric sync confirms when transaction arrives

2. **Update** (`src/routes/_authenticated/project/$projectId.tsx:86`):
```typescript
todoCollection.update(todo.id, (draft) => {
  draft.completed = !draft.completed
})
```
- Uses Immer-like draft pattern
- `onUpdate` handler calls tRPC
- Optimistic state replaced on sync

3. **Delete** (`src/routes/_authenticated/project/$projectId.tsx:92`):
```typescript
todoCollection.delete(id)
```
- Item removed optimistically
- `onDelete` handler calls tRPC
- Confirmed when Electric syncs deletion

**Transaction Matching**: Collections match optimistic updates to server data using transaction IDs (`txid`) returned from tRPC mutations. Electric includes transaction IDs in sync data.

**Rollback**: If tRPC mutation fails, collection automatically rolls back optimistic change (handled by `@tanstack/electric-db-collection`).

### Persistence Configuration

**Storage**: TanStack DB uses in-memory storage by default. No explicit persistence configuration found in codebase.

**Hydration**: Collections are preloaded in route loaders:
```typescript
loader: async () => {
  await Promise.all([projectCollection.preload(), todoCollection.preload()])
}
```
This ensures data is available before components render, preventing loading flicker.

**Invalidation**: No explicit invalidation needed - Electric streams updates automatically. Collections stay in sync via SSE.

### Electric Collection Helpers Usage

**Package**: `@tanstack/electric-db-collection` (v0.2.8)

**Usage**: All collections use `electricCollectionOptions` helper:
- Wraps `createCollection` with Electric sync integration
- Handles shape subscription lifecycle
- Manages optimistic update matching via transaction IDs
- Provides `onInsert`, `onUpdate`, `onDelete` hooks for tRPC mutations

**No direct `@electric-sql/client` usage** in application code - all Electric interaction is abstracted through the collection helper.

---

## 6. Write Path & Conflict Handling

### Create/Update/Delete Flow

**Create Path**:

1. User calls `collection.insert({ ... })` in component
2. TanStack DB applies optimistic insert immediately
3. Collection's `onInsert` handler extracts data from `transaction.mutations[0].modified`
4. Calls `trpc.{resource}.create.mutate({ ... })`
5. tRPC router (`src/lib/trpc/{resource}.ts`):
   - Validates session (`authedProcedure`)
   - Checks ownership/permissions
   - Starts database transaction
   - Generates `txid` via `generateTxId(tx)` (uses `pg_current_xact_id()::xid::text`)
   - Inserts row, returns `{ item, txid }`
6. Collection receives `txid`, stores it with optimistic item
7. Electric reads change from WAL, streams update with matching `txid`
8. Collection matches `txid`, replaces optimistic item with server data

**Update Path**:

1. User calls `collection.update(id, (draft) => { ... })`
2. TanStack DB applies optimistic update (Immer-like draft)
3. `onUpdate` handler calls `trpc.{resource}.update.mutate({ id, data: { ... } })`
4. tRPC router:
   - Validates session and ownership
   - Generates `txid`
   - Updates row with `WHERE` clause ensuring ownership
   - Returns `{ item, txid }`
5. Electric streams update, collection matches `txid`

**Delete Path**:

1. User calls `collection.delete(id)`
2. Optimistic delete applied
3. `onDelete` handler calls `trpc.{resource}.delete.mutate({ id })`
4. tRPC router:
   - Validates ownership
   - Generates `txid`
   - Deletes row, returns `{ item, txid }`
5. Electric streams deletion, collection confirms

### Offline Writes

**No explicit offline handling found.** However:
- Optimistic updates work immediately (no network required for UI feedback)
- tRPC mutations will fail if offline (no retry queue observed)
- Electric sync will resume when connection restored, but mutations are not queued

**Gap**: Offline mutations are not persisted or retried. If user goes offline, creates a todo, then comes back online, the mutation may be lost if tRPC call failed.

### Server Functions/Routes

**tRPC Routes** (`src/routes/api/trpc/$.ts`):
- Handles all mutations via `fetchRequestHandler`
- Creates context with `db` and `session`
- Routes to appropriate router (`projectsRouter`, `todosRouter`, `usersRouter`)

**No server functions for reads** - all reads go through Electric shapes.

### Error Surfacing

**tRPC Errors**:
- Thrown as `TRPCError` with codes (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`)
- Propagate to collection mutation handlers
- Collection rolls back optimistic update on error

**No error UI observed** - errors would need to be caught and displayed in components (not implemented in starter).

### Reconciliation

**Transaction ID Matching**:
- Each mutation returns `txid` from Postgres transaction
- Electric includes `txid` in sync data
- Collection matches optimistic updates to server data by `txid`
- Prevents duplicate inserts and ensures correct ordering

**No conflict resolution strategy** - assumes single writer per resource (enforced by ownership checks in tRPC).

---

## 7. Local Dev Runbook

### Exact Commands

**Initial Setup:**
```sh
# 1. Install dependencies
pnpm install

# 2. Copy environment file
cp .env.example .env

# 3. Start backend services (Postgres + Electric)
pnpm backend:up
# Equivalent to: docker compose up -d

# 4. Apply database migrations
pnpm migrate
# Equivalent to: drizzle-kit migrate

# 5. Start dev server
pnpm dev
# Starts Vite dev server + Caddy proxy (HTTPS on port 5173)
```

**Other Commands:**
```sh
# Stop backend services
pnpm backend:down

# Clear database volumes
pnpm backend:clear

# Generate new migration (after schema changes)
pnpm migrate:generate

# Connect to database
pnpm psql

# Lint and fix
pnpm lint

# Format code
pnpm format

# Build for production
pnpm build
```

### Required Environment Variables

**From `.env.example`:**

```bash
# Database (required)
DATABASE_URL=postgresql://postgres:password@localhost:54321/electric

# Auth (required in production)
BETTER_AUTH_SECRET=hkbsmndkognbldsnlbndlsgfnbldkbnbndfnsknjnjd  # Generate strong secret for production

# Electric Cloud (optional - defaults to localhost:30000)
# ELECTRIC_URL=https://api.electric-sql.cloud
# ELECTRIC_SOURCE_ID=your-source-id
# ELECTRIC_SECRET=your-source-secret
```

**Defaults:**
- `DATABASE_URL`: Points to Docker Postgres on port 54321
- `ELECTRIC_URL`: Defaults to `http://localhost:30000` if not set (`src/lib/electric-proxy.ts:12`)
- `BETTER_AUTH_SECRET`: Required, but dev mode allows any email/password

### Known Failure Modes & Debugging

**Docker not running:**
- Symptom: `docker compose ps` shows nothing
- Fix: Start Docker Desktop/daemon

**Caddy not trusted:**
- Symptom: SSL warnings in browser
- Fix: Run `caddy trust` (may require sudo)

**Port conflicts:**
- Symptom: Postgres (54321) or Electric (30000) already in use
- Fix: Stop conflicting services or change ports in `docker-compose.yaml`

**Missing .env:**
- Symptom: Database connection errors
- Fix: Copy `.env.example` to `.env`

**Caddy fails to start:**
- Symptom: `Caddy exited with code 1`
- Fix: Run `caddy start` manually to see error, check certificate trust

**Debugging Commands:**
```sh
# Check Docker services
docker compose ps

# View logs
docker compose logs -f electric postgres

# Test database
psql $DATABASE_URL -c "SELECT 1"

# Check Caddy
caddy start
```

**DevTools:**
- TanStack Router DevTools: Enabled in `__root.tsx` (can be removed)
- TanStack DevTools Vite plugin: Enabled in `vite.config.ts`
- Browser DevTools: Network tab shows Electric shape requests to `/api/*` endpoints

---

## 8. Dashboard Starter Fit (0-5 Rubric)

### Layout/Navigation Foundation: **4/5**

**Evidence:**
- ✅ Sidebar navigation with project list (`src/routes/_authenticated.tsx:137-200`)
- ✅ Header with user info and logout (`src/routes/_authenticated.tsx:114-135`)
- ✅ File-based routing with layouts (`src/routes/_authenticated.tsx`)
- ⚠️ No breadcrumbs or deep navigation patterns
- ⚠️ Basic styling (Tailwind, no design system)

**Justification:** Solid foundation with authenticated layout, sidebar, and header. Missing advanced navigation patterns (breadcrumbs, tabs, nested layouts).

### Table/List Patterns: **3/5**

**Evidence:**
- ✅ Live query lists (`useLiveQuery` with `.from().where()`)
- ✅ Inline editing (project name/description via prompt, todos via checkboxes)
- ✅ Basic filtering (by `project_id`)
- ⚠️ No pagination, sorting UI, or advanced filtering
- ⚠️ No table component library integration

**Justification:** Functional list patterns with real-time updates, but lacks production-grade table features (pagination, sorting controls, column management).

### Forms + Validation: **2/5**

**Evidence:**
- ✅ Simple forms (login, new project, new todo)
- ✅ Zod schemas for validation (`createProjectSchema`, `createTodoSchema`)
- ⚠️ No form library (React Hook Form, Formik)
- ⚠️ No client-side validation feedback
- ⚠️ Uses browser `prompt()` for editing (not production-ready)

**Justification:** Basic form handling with server-side Zod validation. Missing form state management, client-side validation, and proper form components.

### Auth Readiness: **4/5**

**Evidence:**
- ✅ Better-auth integration (`src/lib/auth.ts`)
- ✅ Session management with cookies
- ✅ Protected routes (`_authenticated.tsx` with `beforeLoad`)
- ✅ Auth state collection (`src/lib/auth-client.ts`)
- ⚠️ Dev mode allows any email/password (disabled in production)
- ⚠️ No OAuth providers configured (but Better-auth supports them)

**Justification:** Production-ready auth foundation with Better-auth. Dev mode is intentionally permissive. OAuth can be added via Better-auth config.

### Theming/Design System Readiness: **2/5**

**Evidence:**
- ✅ Tailwind CSS v4 (`@tailwindcss/vite`)
- ✅ Basic utility classes used throughout
- ⚠️ No design tokens (colors, spacing, typography scale)
- ⚠️ No component library (shadcn/ui, Radix, etc.)
- ⚠️ Inline styles and hardcoded classes

**Justification:** Tailwind provides utility foundation, but no design system or component library. Styling is ad-hoc and would need significant work for consistent theming.

### Data Abstraction Boundaries: **4/5**

**Evidence:**
- ✅ Collections abstract data access (`src/lib/collections.ts`)
- ✅ tRPC routers separate domain logic (`src/lib/trpc/`)
- ✅ Schema centralized (`src/db/schema.ts`)
- ✅ Type-safe end-to-end (Zod → Drizzle → tRPC → Collections → UI)
- ⚠️ Some business logic in components (e.g., auto-create default project in `_authenticated.tsx:68`)

**Justification:** Good separation of concerns with collections, routers, and schemas. Some logic leakage into components, but easily extractable.

### Testing/CI Readiness: **1/5**

**Evidence:**
- ✅ Vitest configured (`package.json` devDependencies)
- ✅ Testing Library React installed
- ⚠️ No test files found
- ⚠️ `pnpm test` just echoes "No tests yet"
- ⚠️ No CI configuration (GitHub Actions, etc.)

**Justification:** Testing infrastructure present but unused. No examples or test coverage. CI not configured.

### Observability/Logging Readiness: **1/5**

**Evidence:**
- ⚠️ No logging library (Winston, Pino, etc.)
- ⚠️ No error tracking (Sentry, etc.)
- ⚠️ No metrics/analytics
- ⚠️ Console.log used for errors (`src/routes/login.tsx:55`)
- ✅ Docker logs available for Electric/Postgres

**Justification:** Minimal observability. Relies on Docker logs and browser console. No structured logging or error tracking.

**Overall Score: 2.6/5** - Good foundation for real-time sync and data management, but needs significant work on UI patterns, forms, testing, and observability for production use.

---

## 9. Adoption Plan

### Path A: Use as Starter

**What to Keep:**
- ✅ Electric + TanStack DB integration pattern (`src/lib/collections.ts`, `src/lib/electric-proxy.ts`)
- ✅ tRPC mutation pattern with transaction IDs (`src/lib/trpc.ts`, `src/lib/trpc/*.ts`)
- ✅ Auth integration (Better-auth + session validation in proxies)
- ✅ File-based routing structure (`src/routes/`)
- ✅ Database schema patterns (Drizzle + Zod schemas)

**What to Replace First:**
1. **UI Components**: Replace inline Tailwind with component library (shadcn/ui, Radix)
2. **Forms**: Add React Hook Form + Zod resolver for client-side validation
3. **Editing UX**: Replace `prompt()` dialogs with proper modal/form components
4. **Project auto-creation**: Remove from `_authenticated.tsx:68` (move to onboarding flow)

**What Needs Hardening:**
1. **Auth**: Configure OAuth providers, remove dev-mode permissiveness, add email verification
2. **Multi-tenancy**: Current model is single-tenant. Add organization/workspace layer if needed
3. **Schema**: Add indexes for common queries (`projects.owner_id`, `todos.project_id`, `todos.user_ids`)
4. **Error Handling**: Add error boundaries, toast notifications, retry logic
5. **Offline Support**: Add mutation queue with retry for offline writes
6. **Testing**: Add unit tests for collections, integration tests for tRPC routers, E2E tests for flows
7. **Observability**: Add structured logging, error tracking (Sentry), metrics

**Concrete "First 5 PRs" List:**

1. **PR #1: Replace prompt() with proper form modals**
   - Install shadcn/ui dialog component
   - Create `ProjectEditModal` component
   - Replace `prompt()` calls in `$projectId.tsx`

2. **PR #2: Add form validation library**
   - Install React Hook Form + Zod resolver
   - Add client-side validation to login form
   - Add validation to project/todo creation forms

3. **PR #3: Add error handling**
   - Install toast library (sonner, react-hot-toast)
   - Add error boundaries
   - Display tRPC errors in UI

4. **PR #4: Add database indexes**
   - Create migration adding indexes on `projects.owner_id`, `todos.project_id`, `todos.user_ids`
   - Run migration

5. **PR #5: Add basic tests**
   - Write test for `generateTxId` function
   - Write test for project collection `onInsert` handler
   - Write integration test for `projectsRouter.create`

### Path B: Extract Patterns Only

**Abstractions/Patterns to Copy:**

1. **Electric Shape Proxy Pattern** (`src/lib/electric-proxy.ts`, `src/routes/api/*.ts`)
   - Session validation → WHERE clause injection → proxy to Electric
   - Reusable for any Electric + auth setup

2. **Transaction ID Matching** (`src/lib/trpc.ts:generateTxId`)
   - `pg_current_xact_id()::xid::text` pattern for Electric sync
   - Critical for optimistic update reconciliation

3. **Collection + tRPC Integration** (`src/lib/collections.ts`)
   - `electricCollectionOptions` with `onInsert/onUpdate/onDelete` calling tRPC
   - Returns `{ txid }` for matching

4. **Route Loader Preloading** (`src/routes/_authenticated/index.tsx:25`)
   - `await Promise.all([collection.preload()])` pattern
   - Prevents loading flicker

5. **Auth State Collection** (`src/lib/auth-client.ts`)
   - Local-only collection for auth state
   - Enables reactive auth checks

**What to Avoid:**

1. **Domain Coupling**: Starter includes project/todo domain logic. Extract to generic CRUD patterns
2. **Brittle Assumptions**: 
   - Hardcoded user ID filtering (assumes single user context)
   - Array-based sharing (`shared_user_ids`) - may not scale
   - Denormalized `todos.user_ids` - requires triggers, can get out of sync

3. **Dev-Only Patterns**:
   - Auto-project creation
   - Permissive auth in dev mode
   - Random ID generation (`Math.floor(Math.random() * 100000)`)

**Starter-Kit Checklist for Reimplementation:**

- [ ] Electric shape proxy utility (`prepareElectricUrl`, `proxyElectricRequest`)
- [ ] tRPC transaction ID generator (`generateTxId` using `pg_current_xact_id()`)
- [ ] Collection factory pattern (wraps `electricCollectionOptions` with tRPC handlers)
- [ ] Auth session validation middleware for shape proxies
- [ ] Route loader preloading pattern
- [ ] Auth state collection setup
- [ ] Docker Compose setup (Postgres + Electric)
- [ ] Caddy plugin for HTTP/2 in dev
- [ ] Migration setup (Drizzle config)
- [ ] Type-safe schema → Zod → tRPC → Collection flow

---

## 10. Open Questions / Risks

### Security/Auth Risks

1. **SQL Injection in WHERE Clauses**: Shape proxies build WHERE clauses via string interpolation (`'${session.user.id}' = ANY(user_ids)`). While `session.user.id` comes from validated session, this pattern is risky if extended. **Recommendation**: Use parameterized queries or Electric's built-in auth system.

2. **Dev Mode Auth**: `disableSignUp: process.env.NODE_ENV === 'production'` and `minPasswordLength: process.env.NODE_ENV === 'production' ? 8 : 1` allow weak auth in dev. **Risk**: Accidental deployment with weak auth. **Mitigation**: Use separate `NODE_ENV` or feature flags.

3. **Session Cookie Security**: Better-auth handles this, but verify `trustedOrigins` in production matches actual domains.

4. **Electric Insecure Mode**: `ELECTRIC_INSECURE: true` in `docker-compose.yaml` is for local dev only. **Risk**: Must disable in production.

### Sync Correctness Risks

1. **Transaction ID Collision**: `pg_current_xact_id()` returns 32-bit values that wrap. **Risk**: In high-throughput scenarios, IDs could collide. **Mitigation**: Monitor transaction volume, consider timestamp-based IDs for high-scale.

2. **Denormalized `user_ids` Array**: `todos.user_ids` is denormalized via triggers. **Risks**:
   - Triggers can fail silently
   - Manual DB updates bypass triggers
   - Array operations are slower than joins
   - **Mitigation**: Add database constraints, monitor trigger execution, consider normalized junction table for scale.

3. **Optimistic Update Race Conditions**: If user rapidly creates/updates same resource, multiple optimistic updates could conflict. **Risk**: Last write wins, but UI might flicker. **Mitigation**: Debounce rapid mutations or use version numbers.

4. **Shape Subscription Failures**: If Electric connection drops, shapes must resubscribe. **Risk**: Data could be stale until reconnection. **Mitigation**: `@tanstack/electric-db-collection` handles reconnection, but monitor connection health.

### Scaling Risks

1. **Shape Size**: Syncing all users (`/api/users` has no WHERE filter) could be large. **Risk**: With thousands of users, initial sync is slow. **Mitigation**: Add pagination or filter users by project membership.

2. **Array Operations**: `shared_user_ids` and `user_ids` arrays don't scale well. **Risk**: Large arrays slow queries and sync. **Mitigation**: Consider normalized `project_members` and `todo_access` tables for >100 users per project.

3. **No Pagination**: All todos for a project sync at once. **Risk**: Projects with thousands of todos cause slow initial load. **Mitigation**: Add shape pagination or virtual scrolling.

4. **No Indexes**: Schema has no explicit indexes beyond PKs/FKs. **Risk**: Queries slow as data grows. **Mitigation**: Add indexes on `projects.owner_id`, `todos.project_id`, `todos.user_ids` (GIN index for array).

5. **Electric Server Capacity**: Single Electric instance in Docker. **Risk**: Bottleneck at high scale. **Mitigation**: Use Electric Cloud or scale Electric horizontally.

### DX Risks

1. **Complexity**: Three-layer stack (Electric + TanStack DB + tRPC) has learning curve. **Risk**: Onboarding time, debugging complexity. **Mitigation**: Document patterns, provide examples.

2. **Debugging Sync Issues**: Hard to debug why data isn't syncing (Electric logs, shape params, transaction IDs). **Risk**: Long debugging cycles. **Mitigation**: Add logging to shape proxies, Electric devtools.

3. **Type Safety Gaps**: While end-to-end types exist, runtime errors can occur if schemas drift. **Risk**: Type mismatches cause runtime errors. **Mitigation**: Validate schemas in CI, use Zod runtime validation.

4. **Migration Complexity**: Drizzle migrations + Electric schema sync must stay in sync. **Risk**: Schema drift between Postgres and Electric. **Mitigation**: Document migration process, add checks.

### Beta/Rapidly Changing API Surfaces

1. **TanStack DB**: Package versions (`@tanstack/react-db@0.1.52`, `@tanstack/electric-db-collection@0.2.8`) suggest early stage. **Risk**: Breaking changes, API evolution. **Mitigation**: Pin versions, monitor changelogs, test upgrades carefully.

2. **Electric SQL**: `@electric-sql/client@1.2.0` is relatively stable, but shape API may evolve. **Risk**: Proxy pattern might need updates. **Mitigation**: Follow Electric releases, test shape compatibility.

3. **Better-auth**: `better-auth@1.4.3` is stable, but auth patterns evolve. **Risk**: Breaking changes in auth API. **Mitigation**: Pin version, test auth flows on upgrades.

4. **tRPC v10**: `@trpc/server@11.7.2` and `@trpc/client@11.7.2` are v11 (not v10 as README states). **Risk**: Version mismatch in docs. **Mitigation**: Update README, verify compatibility.

**Recommendation**: Treat this starter as a reference implementation. For production, pin all dependency versions and test upgrades in staging before deploying.

---

## Conclusion

This starter provides a **solid foundation** for building real-time, local-first web applications with ElectricSQL and TanStack DB. The core integration patterns (shape proxies, transaction ID matching, optimistic updates) are well-implemented and reusable.

**Strengths:**
- Clean separation of reads (Electric) and writes (tRPC)
- Type-safe end-to-end
- Real-time sync with optimistic updates
- Production-ready auth integration

**Gaps for Production:**
- UI/UX patterns (forms, tables, modals)
- Testing infrastructure
- Observability/logging
- Offline mutation queuing
- Scaling considerations (indexes, pagination)

**Recommended Path**: Use as a **reference implementation** to extract patterns, then rebuild with production-grade UI components, testing, and observability. The Electric + TanStack DB integration is the valuable part to preserve.
