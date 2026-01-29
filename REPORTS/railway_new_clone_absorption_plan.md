# Railway New Clone Absorption Plan

**Target Repo:** `~/Dev/operator` (ElectricSQL + TanStack DB Portal)  
**Source Repo:** `~/Dev/railway-new-clone` (React + React Flow Railway Clone)  
**Plan Date:** 2026-01-24  
**Purpose:** Implementation plan to integrate Railway clone UI into operator

---

## 1. Integration Strategy

### Decision: (A) Copy UI components into operator directly

**Recommendation**: **Option (A) - Copy UI components directly into operator**

**Justification**:

1. **Different Routing Systems**: railway-new-clone uses `wouter`, operator uses `@tanstack/react-router`. Converting to a package would require maintaining two router abstractions, adding complexity.

2. **Different Build Systems**: railway-new-clone has custom Vite plugins (`vite-plugin-manus-runtime`, `vite-plugin-jsx-loc`) that are dev-only and not needed in operator. Operator uses TanStack Start with Nitro and Caddy plugins.

3. **Tight Integration Needed**: The Railway UI will eventually call operator's tRPC mutations and use TanStack DB collections. Direct integration allows immediate access to operator's patterns without abstraction layers.

4. **Component-Level Reuse**: The valuable parts (React Flow components, shadcn/ui components, styling) are at the component level, not the app level. Copying components preserves flexibility.

5. **Dependency Management**: Operator already has most dependencies (React 19, Tailwind 4, Vite 7). Only need to add React Flow and a few UI libraries.

6. **No Monorepo Overhead**: Creating a workspace/package adds build complexity, version management, and deployment overhead without clear benefit.

**Alternative Considered**: Option (B) - Turn railway-new-clone into a package/workspace
- **Rejected because**: Would require maintaining two routing systems, two build configs, and abstraction layers that add complexity without clear benefit.

**Implementation Approach**:
- Copy components from `railway-new-clone/client/src/` into `operator/src/`
- Migrate routes from wouter to TanStack Router
- Replace mock data/API with TanStack DB collections + tRPC
- Merge CSS themes carefully to avoid conflicts
- Add missing dependencies to operator's package.json

---

## 2. Routing + App Shell Merge

### How to mount the Railway screen inside operator routing

**Current Operator Routing Structure**:
```
src/routes/
├── __root.tsx                    # Root layout
├── _authenticated.tsx            # Auth guard + sidebar layout
├── _authenticated/
│   ├── index.tsx                # Dashboard
│   └── project/
│       └── $projectId.tsx        # Project detail
├── login.tsx                     # Login page
└── api/                          # API routes
```

**Integration Strategy**: Add Railway routes under `_authenticated` group (requires auth) or create new route group.

### List exact route(s) to add

**Recommended Route Structure**:

1. **`/new`** → Main creation entry point
   - File: `src/routes/_authenticated/new.tsx`
   - Component: Railway `New` page (creation modal)

2. **`/new/template`** → Template browser
   - File: `src/routes/_authenticated/new/template.tsx`
   - Component: Railway `Template` page (template grid)

3. **`/new/template/$templateId`** → Template detail with flow
   - File: `src/routes/_authenticated/new/template/$templateId.tsx`
   - Component: Railway `TemplateDetailWithFlow` page (React Flow visualization)

4. **`/new/empty`** → Empty project creation
   - File: `src/routes/_authenticated/new/empty.tsx`
   - Component: Railway `Empty` page (or stub)

**Alternative**: If Railway UX should be public (no auth):
- Create `_public` route group: `src/routes/_public/new.tsx`
- Or use root-level routes: `src/routes/new.tsx`

**Recommendation**: Use `_authenticated` group since project creation requires user context.

### Identify layout expectations (full-bleed canvas, sidebar, top bar)

**Current Operator Layout** (`_authenticated.tsx`):
- Header bar (top)
- Sidebar (left, 256px wide)
- Main content area (right, flex-1)

**Railway Clone Layout Expectations**:

1. **`/new` page**: Full-bleed background (GridBackground), centered modal
   - **Conflict**: Operator's sidebar would interfere
   - **Solution**: Create `_authenticated-fullscreen.tsx` route group that omits sidebar, or conditionally hide sidebar for `/new/*` routes

2. **`/new/template/:id` page**: Split view (left: form, right: React Flow canvas)
   - **Requirement**: Full viewport height, no sidebar
   - **Solution**: Same as above - use fullscreen layout

3. **Header**: Railway clone has its own `Header` component
   - **Conflict**: Operator has header in `_authenticated.tsx`
   - **Solution**: Conditionally render Railway header for `/new/*` routes, or integrate Railway header into operator's header

**Recommended Layout Strategy**:
- Create `_authenticated-fullscreen.tsx` route group that:
  - Still requires authentication (inherits `_authenticated` beforeLoad)
  - Renders full-bleed layout (no sidebar, custom header)
  - Routes: `/new`, `/new/template`, `/new/template/$templateId`, `/new/empty`

**File Structure**:
```
src/routes/
├── _authenticated-fullscreen.tsx    # Fullscreen layout (auth required, no sidebar)
├── _authenticated-fullscreen/
│   ├── new.tsx
│   ├── new/
│   │   ├── template.tsx
│   │   ├── template/
│   │   │   └── $templateId.tsx
│   │   └── empty.tsx
```

---

## 3. State Model Alignment

### How Railway clone stores nodes/edges today

**Current State Model** (railway-new-clone):
- **Location**: Component-local state in `OnboardingFlow.tsx`
- **Hooks**: `useNodesState(initialNodes)` / `useEdgesState(initialEdges)`
- **Persistence**: None - state is ephemeral, resets on remount
- **Scope**: Single component instance

**Evidence**: `client/src/components/flow/OnboardingFlow.tsx` lines 83-84:
```typescript
const [nodes, , onNodesChange] = useNodesState(initialNodes);
const [edges, , onEdgesChange] = useEdgesState(initialEdges);
```

### How we should represent the "draft graph" inside operator

**Recommended Approach**: **Local-only React state initially, migrate to TanStack DB local collection later**

**Phase 1 (Initial Integration)**:
- Keep React Flow state as component-local (`useNodesState`/`useEdgesState`)
- Store draft project metadata (name, template ID, config) in React state
- **Rationale**: Simplest integration, no schema changes needed, matches current Railway clone behavior

**Phase 2 (Future Enhancement)**:
- Create TanStack DB local collection for draft projects:
  ```typescript
  export const draftProjectCollection = createCollection({
    id: 'draft-projects',
    schema: draftProjectSchema,
    getKey: (item) => item.id,
    // No electricCollectionOptions - local-only, not synced
  })
  ```
- Store nodes/edges as JSON in draft project document
- **Benefits**: Persistence across page refreshes, can resume drafts, can list all drafts

**Why Not Start with Local Collection**:
- Adds complexity to initial integration
- Requires schema design for draft state
- React Flow state is already well-managed by `useNodesState` hooks
- Can migrate incrementally once basic flow works

**State Structure (Phase 1)**:
```typescript
// In TemplateDetailWithFlow component
const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
const [draftConfig, setDraftConfig] = useState({
  templateId: string,
  projectName?: string,
  // ... other config
});
```

**State Structure (Phase 2 - Future)**:
```typescript
// Draft project document
{
  id: string,
  user_id: string,
  template_id: string,
  project_name?: string,
  flow_state: {
    nodes: Node[],
    edges: Edge[],
  },
  created_at: Date,
  updated_at: Date,
}
```

---

## 4. Design System Reconciliation

### Tailwind config alignment (v3/v4, PostCSS, CSS vars)

**Current State**:
- **railway-new-clone**: Tailwind CSS 4.1.14, uses `@import "tailwindcss"`, no `tailwind.config.js`
- **operator**: Tailwind CSS 4.1.13, uses `@import "tailwindcss"`, no `tailwind.config.js`

**Alignment Strategy**:
1. **Upgrade operator's Tailwind**: `4.1.13` → `4.1.14` (patch version, low risk)
2. **Merge CSS Variables**: Railway theme uses oklch colors, operator uses default Tailwind
   - **Option A**: Adopt Railway's oklch theme as operator's default theme
   - **Option B**: Namespace Railway theme vars (`--railway-primary`, etc.)
   - **Recommendation**: **Option A** - Railway theme is more polished, adopt it

3. **PostCSS**: Both use Tailwind Vite plugin (`@tailwindcss/vite`), no PostCSS config needed

**CSS Variable Merge Plan**:
- Copy Railway's `:root` CSS variables from `railway-new-clone/client/src/index.css` (lines 45-80)
- Merge into `operator/src/styles.css`
- Keep operator's existing styles, add Railway theme vars
- Test for conflicts (unlikely, but verify)

**Custom Utility Classes**:
- Copy Railway's custom classes (`.dot-grid-bg`, `.gradient-primary`, `.hover-scale`, etc.)
- Add to `operator/src/styles.css`

### Collision avoidance plan

**Potential Collisions**:

1. **CSS Variable Names**: Both define `--primary`, `--background`, etc.
   - **Risk**: High - same names, different values
   - **Solution**: Adopt Railway's values (they're more specific/complete)

2. **Tailwind Class Names**: Both use standard Tailwind classes
   - **Risk**: None - Tailwind classes are standardized

3. **Component Class Names**: shadcn/ui components use prefixed classes
   - **Risk**: Low - shadcn uses scoped class names

4. **Global Styles**: Railway has custom body/html styles
   - **Risk**: Medium - may override operator's styles
   - **Solution**: Merge carefully, test operator's existing pages

**Verification Steps**:
1. Copy Railway CSS vars to operator
2. Run operator dev server
3. Navigate to existing operator pages (`/`, `/project/:id`)
4. Verify no visual regressions
5. Navigate to new Railway pages (`/new`)
6. Verify Railway styling works correctly

### Whether to adopt shadcn/ui in operator and rewrap railway components

**Recommendation**: **Adopt shadcn/ui in operator**

**Rationale**:
1. **Railway components already use shadcn/ui**: 50+ components already built
2. **Consistent Design System**: shadcn/ui provides consistent, accessible components
3. **Radix UI Foundation**: Built on Radix UI (accessible, unstyled primitives)
4. **Operator Currently Has**: Basic Tailwind, no component library
5. **Future-Proof**: shadcn/ui is widely adopted, well-maintained

**Implementation**:
1. Copy all `client/src/components/ui/*` components from railway-new-clone
2. Copy `components.json` (shadcn config) to operator root
3. Ensure Radix UI dependencies are in operator's package.json
4. Update path aliases in `tsconfig.json` if needed

**No Rewrapping Needed**: Railway components are already shadcn/ui components, can use as-is.

---

## 5. React / Build Compatibility

### React version alignment

**Current Versions**:
- **railway-new-clone**: React 19.2.1
- **operator**: React 19.2.0

**Action**: Upgrade operator to React 19.2.1 (or keep 19.2.0 - patch versions compatible)

**Risk**: None - patch version difference, React 19 APIs are the same

### Vite config differences

**railway-new-clone vite.config.ts**:
- Plugins: `react()`, `tailwindcss()`, `jsxLocPlugin()`, `vitePluginManusRuntime()`, `vitePluginManusDebugCollector()`
- Root: `client/` directory
- Aliases: `@/` → `client/src/`, `@shared/` → `shared/`

**operator vite.config.ts**:
- Plugins: `devtools()`, `nitro()`, `viteTsConfigPaths()`, `caddyPlugin()`, `tailwindcss()`, `tanstackStart()`, `viteReact()`
- Root: project root
- Aliases: `@/` → `src/` (via tsconfig paths)

**Compatibility**: No conflicts - operator's config is more complex (TanStack Start, Nitro), but Railway plugins are dev-only and not needed.

**Action**: No changes needed to operator's vite.config.ts

### Any required polyfills or build plugins

**Required Additions**:
1. **React Flow CSS**: Must import `'reactflow/dist/style.css'` in component or root CSS
2. **No Polyfills Needed**: Both use modern browsers (ES2022 target)

**Build Plugins**: None required - operator's existing plugins are sufficient.

### A dependency reconciliation plan (exact packages to upgrade/downgrade)

**Packages to Add to operator**:

```json
{
  "dependencies": {
    "reactflow": "^11.11.4",
    "sonner": "^2.0.7",
    "next-themes": "^0.4.6",
    "framer-motion": "^12.23.22",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "tailwind-merge": "^3.3.1",
    "tailwindcss-animate": "^1.0.7"
  }
}
```

**Radix UI Dependencies** (for shadcn/ui components):
```json
{
  "dependencies": {
    "@radix-ui/react-accordion": "^1.2.12",
    "@radix-ui/react-alert-dialog": "^1.1.15",
    "@radix-ui/react-dialog": "^1.1.15",
    "@radix-ui/react-dropdown-menu": "^2.1.16",
    "@radix-ui/react-label": "^2.1.7",
    "@radix-ui/react-popover": "^1.1.15",
    "@radix-ui/react-select": "^2.2.6",
    "@radix-ui/react-separator": "^1.1.7",
    "@radix-ui/react-slot": "^1.2.3",
    "@radix-ui/react-tabs": "^1.1.13",
    "@radix-ui/react-tooltip": "^1.2.8",
    "@radix-ui/react-visually-hidden": "^1.2.4"
  }
}
```

**Packages to Upgrade**:
- `zod`: `4.0.14` → `4.1.12` (railway uses 4.1.12)
- `tailwindcss`: `4.1.13` → `4.1.14` (optional, patch version)

**Packages Already Present** (no changes needed):
- `react`: 19.2.0 (compatible with 19.2.1)
- `react-dom`: 19.2.0 (compatible)
- `lucide-react`: operator has 0.544.0, railway has 0.453.0 (operator's is newer ✅)
- `tailwindcss`: 4.1.13 vs 4.1.14 (compatible)
- `vite`: 7.1.7 (matches)

**Installation Command**:
```bash
cd /Users/bart/Dev/operator
pnpm add reactflow sonner next-themes framer-motion class-variance-authority clsx tailwind-merge tailwindcss-animate
pnpm add @radix-ui/react-accordion @radix-ui/react-alert-dialog @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-label @radix-ui/react-popover @radix-ui/react-select @radix-ui/react-separator @radix-ui/react-slot @radix-ui/react-tabs @radix-ui/react-tooltip @radix-ui/react-visually-hidden
pnpm add -D zod@4.1.12  # Upgrade zod
```

---

## 6. Electric/TanStack DB Hook Points (Future)

### Identify where, eventually, the "Create Project" flow will call a tRPC mutation (returning txid), then rely on Electric sync for read model update

**Current Railway Clone Flow** (`TemplateDetailWithFlow.tsx`):
1. User clicks "Deploy" button (line 109)
2. `handleDeploy` function runs (lines 40-56)
3. Simulates API call with `setTimeout` (mock delay)
4. Sets `projectCreated` state to `true`
5. Navigates to `/project/:id`

**Future Integration Points**:

**1. Template Selection** (`/new/template/:templateId`):
- **Current**: Reads from `mockData.ts` (`getTemplateById`)
- **Future**: Query TanStack DB collection for templates (if templates are stored in DB)
- **Or**: Keep templates as static/mock data (templates may not need sync)

**2. Project Creation** (`TemplateDetailWithFlow.tsx` - `handleDeploy`):
- **Current**: Mock API call, generates fake project ID
- **Future**: 
  ```typescript
  const handleDeploy = async () => {
    setIsDeploying(true);
    
    // Insert into TanStack DB collection (optimistic update)
    const newProject = projectCollection.insert({
      id: Math.floor(Math.random() * 100000), // Temporary ID
      name: projectName || template.name,
      description: template.description,
      owner_id: session.user.id,
      template_id: template.id,
      shared_user_ids: [],
      created_at: new Date(),
    });
    
    // Call tRPC mutation (returns txid)
    const result = await trpc.projects.create.mutate({
      name: newProject.name,
      description: newProject.description,
      owner_id: newProject.owner_id,
      template_id: newProject.template_id,
      shared_user_ids: newProject.shared_user_ids,
    });
    
    // Electric sync will update the collection with server data
    // (including real ID from server)
    
    // Navigate to project page
    navigate({ to: '/project/$projectId', params: { projectId: newProject.id.toString() } });
  };
  ```

**3. Project Read** (`/project/:id`):
- **Current**: Mock project data
- **Future**: Use `useLiveQuery` to read from `projectCollection`
  ```typescript
  const { data: project } = useLiveQuery((q) =>
    q.from({ projectCollection }).where(eq(projectCollection.id, projectId))
  );
  ```

**4. Draft Project State** (Future - Phase 2):
- Store draft configuration in local collection (not synced)
- When user clicks "Deploy", convert draft to real project via tRPC mutation

### For now: stub mutation calls, but define the interface shape

**Stub Interface** (for initial integration):

```typescript
// In TemplateDetailWithFlow component
const handleDeploy = async () => {
  setIsDeploying(true);
  
  // TODO: Replace with real tRPC mutation
  // const result = await trpc.projects.createFromTemplate.mutate({
  //   template_id: template.id,
  //   project_name: projectName,
  //   config: draftConfig,
  // });
  // return { txid: result.txid, project_id: result.project_id };
  
  // Stub: Simulate API call
  await new Promise((resolve) => setTimeout(resolve, 2000));
  
  const projectId = `proj_${Math.random().toString(36).substr(2, 9)}`;
  setProjectCreated(true);
  
  // TODO: Navigate using TanStack Router
  // navigate({ to: '/project/$projectId', params: { projectId } });
  
  // Stub: Use window.location for now
  window.location.href = `/project/${projectId}`;
};
```

**Future tRPC Mutation Shape**:

```typescript
// In src/lib/trpc/projects.ts (future)
createFromTemplate: authedProcedure
  .input(z.object({
    template_id: z.string(),
    project_name: z.string().optional(),
    config: z.record(z.unknown()).optional(),
  }))
  .mutation(async ({ ctx, input }) => {
    const result = await ctx.db.transaction(async (tx) => {
      const txid = await generateTxId(tx);
      const [newProject] = await tx
        .insert(projectsTable)
        .values({
          name: input.project_name || `Project from ${input.template_id}`,
          description: '',
          owner_id: ctx.session.user.id,
          template_id: input.template_id,
          config: input.config,
          shared_user_ids: [],
          created_at: new Date(),
        })
        .returning();
      return { item: newProject, txid };
    });
    return result;
  }),
```

**Collection Hook Point** (future):

```typescript
// In src/lib/collections.ts (future)
export const projectCollection = createCollection(
  electricCollectionOptions({
    // ... existing config
    onInsert: async ({ transaction }) => {
      const { modified: newProject } = transaction.mutations[0];
      const result = await trpc.projects.createFromTemplate.mutate({
        template_id: newProject.template_id,
        project_name: newProject.name,
        config: newProject.config,
      });
      return { txid: result.txid };
    },
  })
);
```

---

## 7. PR Slices (first 5 PRs)

### PR 1: Add Dependencies and Base UI Components

**Goal**: Add React Flow, shadcn/ui dependencies, and copy base UI components

**Files Touched**:
- `package.json` - Add dependencies
- `src/components/ui/*` - Copy all shadcn/ui components from railway-new-clone
- `src/lib/utils.ts` - Copy `cn()` helper
- `components.json` - Copy shadcn config

**Verification Steps**:
1. Run `pnpm install`
2. Verify no dependency conflicts
3. Import a shadcn component in a test file, verify it compiles
4. Run `pnpm dev`, verify dev server starts

**Estimated Size**: Medium (50+ component files)

---

### PR 2: Merge CSS Theme and Add Railway Styling

**Goal**: Merge Railway's oklch color theme into operator's styles.css

**Files Touched**:
- `src/styles.css` - Merge Railway CSS variables and custom classes
- `package.json` - Upgrade tailwindcss to 4.1.14 (optional)

**Verification Steps**:
1. Run `pnpm dev`
2. Navigate to existing operator pages (`/`, `/project/:id`)
3. Verify no visual regressions (colors, spacing, fonts)
4. Check browser console for CSS errors
5. Verify Railway theme vars are available (inspect `:root` in DevTools)

**Estimated Size**: Small (CSS file changes)

---

### PR 3: Create Fullscreen Layout Route Group

**Goal**: Create `_authenticated-fullscreen` route group for Railway pages (no sidebar)

**Files Touched**:
- `src/routes/_authenticated-fullscreen.tsx` - New route group (auth required, fullscreen layout)
- `src/routes/__root.tsx` - Verify root layout compatibility

**Verification Steps**:
1. Create a test route under `_authenticated-fullscreen`
2. Navigate to test route, verify:
   - Authentication is required (redirects to login if not auth'd)
   - No sidebar is rendered
   - Full viewport is available
3. Verify existing `_authenticated` routes still work (sidebar still shows)

**Estimated Size**: Small (1-2 route files)

---

### PR 4: Copy and Adapt Railway Page Components (No React Flow)

**Goal**: Copy Railway page components, adapt routing, add `/new` route

**Files Touched**:
- `src/routes/_authenticated-fullscreen/new.tsx` - New route, Railway New page
- `src/components/CreationModal.tsx` - Copy from railway-new-clone
- `src/components/SearchInput.tsx` - Copy
- `src/components/OptionsList.tsx` - Copy
- `src/components/GridBackground.tsx` - Copy
- `src/components/Header.tsx` - Copy and adapt (TanStack Router Link)
- `src/lib/constants.ts` - Copy CREATION_OPTIONS

**Adaptations**:
- Replace `wouter` hooks (`useLocation`, `useRoute`) with TanStack Router (`useNavigate`, `useParams`)
- Replace `wouter` `<Link>` with TanStack Router `<Link>`
- Update import paths (`@/` alias)

**Verification Steps**:
1. Navigate to `/new` route
2. Verify creation modal displays
3. Verify search input filters options
4. Verify clicking an option works (can stub navigation)
5. Verify styling matches Railway aesthetic
6. Verify no console errors

**Estimated Size**: Medium (6-8 component files)

---

### PR 5: Add React Flow and Template Detail Page

**Goal**: Add React Flow visualization to template detail page

**Files Touched**:
- `src/components/flow/CustomNodes.tsx` - Copy React Flow node components
- `src/components/flow/OnboardingFlow.tsx` - Copy React Flow canvas
- `src/routes/_authenticated-fullscreen/new/template/$templateId.tsx` - Template detail route
- `src/routes/_authenticated-fullscreen/new/template.tsx` - Template browser route
- `src/components/TemplateCard.tsx` - Copy
- `src/lib/mockData.ts` - Copy (temporary, will be replaced later)
- `src/styles.css` - Add React Flow CSS import and custom styles

**Adaptations**:
- Replace `wouter` routing with TanStack Router
- Update import paths
- Ensure React Flow CSS is imported

**Verification Steps**:
1. Navigate to `/new/template`
2. Verify template grid displays
3. Click a template, navigate to `/new/template/:id`
4. Verify React Flow canvas renders
5. Verify nodes display correctly (Start, Template, Project)
6. Verify flow interactions work (pan, zoom, node click)
7. Verify deploy button works (can stub for now)
8. Verify no console errors

**Estimated Size**: Large (React Flow + 3-4 page files)

---

## 8. Verification Checklist

### How to confirm the React Flow canvas works inside operator

**Visual Verification**:
1. Navigate to `/new/template/:templateId`
2. Verify React Flow canvas renders (right side of split view)
3. Verify nodes display:
   - Start node (left, with Play icon)
   - Template node (center, with template icon/name)
   - Project node (right, appears after deploy)
4. Verify edges connect nodes (smooth step curves)
5. Verify background dots pattern renders

**Interaction Verification**:
1. **Pan**: Click and drag canvas, verify viewport moves
2. **Zoom**: Use mouse wheel or controls, verify zoom works (min 0.5x, max 1.5x)
3. **Controls**: Click zoom in/out, fit view buttons, verify they work
4. **MiniMap**: Verify minimap appears in bottom-right, shows node positions
5. **Node Click**: Click a node, verify selection state (purple border, shadow)
6. **Node Drag**: Drag a node, verify it repositions

**State Verification**:
1. Click "Deploy" button
2. Verify template node status changes to "active" (if implemented)
3. After deploy completes, verify project node appears
4. Verify edge animation stops (if implemented)

**Console Verification**:
1. Open browser DevTools console
2. Verify no React Flow warnings/errors
3. Verify no missing CSS warnings
4. Verify no React hydration errors (if SSR enabled)

---

### How to validate no CSS breakage across existing operator pages

**Existing Pages to Test**:
1. `/` (dashboard)
2. `/project/:id` (project detail)
3. `/login` (login page)

**Visual Checks**:
1. **Colors**: Verify text colors are readable (not black on black, etc.)
2. **Spacing**: Verify margins/padding haven't changed
3. **Fonts**: Verify font family and sizes match original
4. **Layout**: Verify sidebar, header, content areas render correctly
5. **Buttons**: Verify button styles match original
6. **Forms**: Verify input styles match original

**CSS Variable Checks**:
1. Inspect `:root` element in DevTools
2. Verify operator's original CSS variables still exist (if any)
3. Verify Railway CSS variables are present
4. Verify no variable name conflicts (same name, different values)

**Browser Compatibility**:
1. Test in Chrome/Edge (Chromium)
2. Test in Firefox
3. Test in Safari (if on Mac)
4. Verify oklch() color syntax is supported (modern browsers only)

**Responsive Checks**:
1. Resize browser window to mobile size (< 768px)
2. Verify existing pages still work on mobile
3. Verify Railway pages work on mobile (may need adjustments)

---

### How to validate build/dev server stability

**Dev Server Checks**:
1. Run `pnpm dev`
2. Verify server starts without errors
3. Verify no port conflicts (operator uses default TanStack Start port)
4. Verify HMR (Hot Module Replacement) works:
   - Edit a component file
   - Verify changes appear in browser without full reload
5. Verify no memory leaks (check memory usage over time)

**Build Checks**:
1. Run `pnpm build`
2. Verify build completes without errors
3. Verify no TypeScript errors
4. Verify no ESLint errors (if linting enabled)
5. Check build output size (verify no unexpected bloat)

**Type Safety Checks**:
1. Run `pnpm check` or `tsc --noEmit`
2. Verify no TypeScript errors
3. Verify all imports resolve correctly
4. Verify React Flow types are available

**Dependency Checks**:
1. Run `pnpm install` (fresh install)
2. Verify all dependencies install correctly
3. Verify no peer dependency warnings
4. Verify lockfile is consistent (`pnpm-lock.yaml`)

**Route Generation Checks**:
1. After adding routes, verify `src/routeTree.gen.ts` regenerates
2. Verify TanStack Router recognizes new routes
3. Verify route types are correct (autocomplete in IDE)

**Electric/TanStack DB Checks** (if applicable):
1. Verify Electric proxy routes still work (`/api/projects`, `/api/todos`)
2. Verify TanStack DB collections still work
3. Verify tRPC endpoints still work

---

## Summary

**Integration Path**: Copy components directly into operator, migrate routes to TanStack Router, merge CSS themes, add React Flow.

**Key Decisions**:
1. Use `_authenticated-fullscreen` route group for Railway pages (no sidebar)
2. Keep React Flow state as component-local initially (migrate to TanStack DB later)
3. Adopt Railway's oklch color theme as operator's default
4. Adopt shadcn/ui component library in operator
5. Stub API calls initially, integrate tRPC mutations in future PRs

**Risk Mitigation**:
- CSS conflicts: Test existing pages after theme merge
- Routing conflicts: Use separate route group for Railway pages
- Dependency conflicts: Add dependencies incrementally, test after each PR

**Success Metrics**:
- `/new` route accessible and functional
- React Flow canvas renders and interacts correctly
- No visual regressions on existing operator pages
- Build and dev server remain stable
