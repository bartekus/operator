# Railway New Clone Analysis

**Source Repo:** `~/Dev/railway-new-clone`  
**Analysis Date:** 2026-01-24  
**Purpose:** Source-grounded analysis of Railway clone UI for integration into operator

---

## 1. Repo Topology (railway-new-clone)

### Tree (2-3 levels)

```
railway-new-clone/
├── client/
│   ├── index.html
│   ├── public/
│   └── src/
│       ├── App.tsx                    # Root app with wouter router
│       ├── main.tsx                   # Entry point (React 19 createRoot)
│       ├── index.css                  # Tailwind CSS 4 + theme vars
│       ├── components/
│       │   ├── flow/
│       │   │   ├── CustomNodes.tsx    # React Flow node components
│       │   │   └── OnboardingFlow.tsx  # Main React Flow canvas
│       │   ├── ui/                     # shadcn/ui components (50+ files)
│       │   ├── CreationModal.tsx
│       │   ├── Header.tsx
│       │   ├── GridBackground.tsx
│       │   ├── SearchInput.tsx
│       │   ├── OptionsList.tsx
│       │   └── TemplateCard.tsx
│       ├── pages/
│       │   ├── New.tsx                # Main creation entry (/new)
│       │   ├── Template.tsx            # Template browser (/new/template)
│       │   ├── TemplateDetailWithFlow.tsx  # Template deploy with flow
│       │   ├── Empty.tsx
│       │   ├── Project.tsx
│       │   └── Home.tsx
│       ├── lib/
│       │   ├── mockData.ts            # Hardcoded template data
│       │   ├── types.ts                # TypeScript interfaces
│       │   ├── constants.ts            # CREATION_OPTIONS array
│       │   ├── api.ts                  # Mock API functions
│       │   └── utils.ts                # clsx/tailwind-merge helpers
│       ├── contexts/
│       │   └── ThemeContext.tsx        # Theme provider (next-themes)
│       └── hooks/
│           ├── useComposition.ts
│           ├── useMobile.tsx
│           └── usePersistFn.ts
├── server/
│   └── index.ts                       # Express server (minimal)
├── shared/
│   └── const.ts
├── package.json
├── vite.config.ts                     # Vite config with custom plugins
├── tsconfig.json
└── components.json                    # shadcn/ui config
```

### Major folders purpose

- **`client/src/`**: Main React application source
- **`client/src/components/flow/`**: React Flow-specific components (nodes, canvas)
- **`client/src/components/ui/`**: shadcn/ui component library (Radix UI wrappers)
- **`client/src/pages/`**: Route-level page components
- **`client/src/lib/`**: Utilities, mock data, type definitions
- **`server/`**: Minimal Express server (not actively used in dev mode)

### Framework (Vite/Next/CRA), router used (if any), state mgmt

- **Framework**: Vite 7.1.7 (not Next.js, not CRA)
- **Router**: `wouter` v3.3.5 (lightweight React router, not TanStack Router)
  - Evidence: `client/src/App.tsx` uses `<Switch>` and `<Route>` from `wouter`
  - Routes defined in `App.tsx` lines 15-28
- **State Management**: 
  - React Flow state: `useNodesState` / `useEdgesState` hooks (local component state)
  - No global state library (no Zustand, Redux, Jotai)
  - React `useState` for component-local state
  - Evidence: `OnboardingFlow.tsx` lines 83-84 use `useNodesState`/`useEdgesState`

---

## 2. Runtime Surface Map

### Routes/pages (if any)

Routes defined in `client/src/App.tsx`:

1. **`/`** → `Home` component (`pages/Home.tsx`)
2. **`/new`** → `New` component (`pages/New.tsx`) - **Main creation entry point**
3. **`/new/template`** → `Template` component (`pages/Template.tsx`) - Template browser
4. **`/new/template/:id`** → `TemplateDetailWithFlow` component (`pages/TemplateDetailWithFlow.tsx`) - **Template deploy with React Flow visualization**
5. **`/new/empty`** → `Empty` component (`pages/Empty.tsx`)
6. **`/project/:id`** → `Project` component (`pages/Project.tsx`)
7. **`/404`** → `NotFound` component
8. **Fallback** → `NotFound` component

### Entry points and page composition

**Entry Point**: `client/src/main.tsx`
- Uses React 19 `createRoot` API
- Renders `<App />` component
- Imports `index.css` (Tailwind + theme)

**App Composition** (`client/src/App.tsx`):
- Wraps app in `ErrorBoundary`
- Provides `ThemeProvider` (dark theme default)
- Provides `TooltipProvider` (Radix UI)
- Renders `Toaster` (sonner toast notifications)
- Renders `Router` (wouter Switch/Route)

**Key Page: `/new`** (`pages/New.tsx`):
- Full-screen `GridBackground` component
- Fixed `Header` component
- Centered `CreationModal` (always open)
- `SearchInput` for filtering options
- `OptionsList` rendering `CREATION_OPTIONS` from `lib/constants.ts`

**Key Page: `/new/template/:id`** (`pages/TemplateDetailWithFlow.tsx`):
- Split view: left side (template details + deploy button), right side (React Flow canvas)
- Uses `OnboardingFlow` component for visualization
- Mock deploy flow with `setTimeout` delays (lines 40-56)

### Any mock APIs / JSON fixtures / hardcoded data

**Mock Data Location**: `client/src/lib/mockData.ts`

- **`MOCK_TEMPLATES`**: Array of 20+ template objects with:
  - `id`, `name`, `description`, `icon` (emoji), `provider`, `downloads`, `successRate`, `version`, `services`, `tags`
  - Examples: Redis, Activepieces, Astro, Cal.com, Directus, etc.
- **`getTemplateById(id: string)`**: Returns template by ID
- **`searchTemplates(query: string)`**: Filters templates by name/description/provider/tags

**Mock API Location**: `client/src/lib/api.ts`

- **`createProject(request)`**: Simulates project creation with random delay (300-900ms)
  - Returns mock `Project` object with generated ID
  - Currently has error simulation disabled (line 34: `shouldError = false`)
- **`getTemplates()`**: Returns empty array (templates come from mockData.ts)
- **`getProject(id)`**: Returns mock project data

**Hardcoded Constants**: `client/src/lib/constants.ts`

- **`CREATION_OPTIONS`**: Array of 7 creation option objects:
  - GitHub Repository, Database, Template, Docker Image, Function, Bucket, Empty Project
  - Each has `id`, `label`, `icon`, `path`

---

## 3. React Flow Architecture

### Where React Flow is instantiated

**Primary Location**: `client/src/components/flow/OnboardingFlow.tsx`

- React Flow component rendered at line 97: `<ReactFlow>`
- Imported from `reactflow` package (line 7-17)
- CSS imported: `'reactflow/dist/style.css'` (line 18)

### Node types + edge types

**Node Types** (defined in `client/src/components/flow/CustomNodes.tsx`):

1. **`start`** → `StartNode` component
   - Displays "Start" label with Play icon
   - Single source handle (right side)
   - Status: always 'complete'

2. **`template`** → `TemplateNode` component
   - Displays template name + icon (emoji or Layers icon)
   - Target handle (left) + source handle (right)
   - Status: 'idle' | 'active' | 'complete'
   - Shows "Configuring..." when status is 'active'

3. **`project`** → `ProjectNode` component
   - Displays "Project" label with CheckCircle2 icon when complete
   - Single target handle (left side)
   - Status: 'complete' shows success state

**Node Types Map**: `nodeTypes` object exported from `CustomNodes.tsx` (lines 82-86)

**Edge Types**:
- Default edge type: `ConnectionLineType.SmoothStep` (line 104 in OnboardingFlow.tsx)
- Edge style: `stroke: 'oklch(0.65 0.24 285)'` (purple), `strokeWidth: 2` (line 109)
- Edges animated when project not yet created (line 61)

### Custom node components (files + props)

**File**: `client/src/components/flow/CustomNodes.tsx`

**Props Interface**: `NodeData` (lines 9-13)
```typescript
interface NodeData {
  label: string;
  icon?: string;
  status?: 'idle' | 'active' | 'complete';
}
```

**Components**:
- `StartNode({ data, selected }: NodeProps<NodeData>)` - lines 15-28
- `TemplateNode({ data, selected }: NodeProps<NodeData>)` - lines 31-54
- `ProjectNode({ data, selected }: NodeProps<NodeData>)` - lines 57-79

All nodes use:
- Tailwind classes: `bg-card`, `border-border`, `border-primary` (when selected)
- Selection state: `selected` prop triggers purple border + shadow + scale transform
- Handles: `Handle` component from `reactflow` with `Position.Left`/`Position.Right`

### Layout/positioning strategy (manual, dagre, elk, custom)

**Strategy**: **Manual positioning** (no automatic layout engine)

- Evidence: Nodes have hardcoded `position: { x, y }` values in `OnboardingFlow.tsx`:
  - Start node: `{ x: 50, y: 200 }` (line 36)
  - Template node: `{ x: 300, y: 200 }` (line 48)
  - Project node: `{ x: 550, y: 200 }` (line 70)
- No imports of `dagre`, `elkjs`, or layout utilities
- `fitView` prop enabled on ReactFlow (line 105) - auto-fits viewport to nodes

### Interactions supported: drag/drop, connect, pan/zoom, context menus, keyboard, etc.

**Supported Interactions** (from `OnboardingFlow.tsx`):

1. **Pan/Zoom**: Enabled by default (React Flow default)
   - `minZoom={0.5}` (line 106)
   - `maxZoom={1.5}` (line 107)

2. **Node Click**: `onNodeClick` handler (lines 86-93)
   - Calls optional `onNodeClick` prop callback with node ID

3. **Node/Edge Changes**: `onNodesChange` / `onEdgesChange` handlers (lines 100-101)
   - Connected to `useNodesState` / `useEdgesState` hooks
   - Enables drag-to-reposition of nodes

4. **Controls**: `<Controls />` component (line 113)
   - Zoom in/out, fit view, lock/unlock buttons

5. **MiniMap**: `<MiniMap />` component (lines 114-118)
   - Overview map in bottom-right corner

6. **Background**: `<Background variant={BackgroundVariant.Dots} />` (line 112)
   - Dot grid pattern

**Not Supported**:
- Edge connection (no `onConnect` handler)
- Context menus (no `onNodeContextMenu`)
- Keyboard shortcuts (not configured)
- Node deletion (no delete handlers)

### State model: where nodes/edges live, how mutations happen

**State Location**: Component-local state in `OnboardingFlow.tsx`

**State Hooks**:
- `const [nodes, , onNodesChange] = useNodesState(initialNodes)` (line 83)
- `const [edges, , onEdgesChange] = useEdgesState(initialEdges)` (line 84)

**Initial State Construction**:
- `initialNodes` array built conditionally based on props:
  - Always includes 'start' node
  - Adds 'template' node if `selectedTemplate` prop provided
  - Adds 'project' node if `projectCreated` prop is true
- `initialEdges` array built conditionally:
  - Adds edge from 'start' to 'template' if template selected
  - Adds edge from 'template' (or 'start') to 'project' if project created

**Mutations**:
- Nodes/edges updated via React Flow's built-in change handlers
- No external state management (no Zustand, Redux, etc.)
- State is **ephemeral** - resets on component remount
- No persistence to localStorage or backend

---

## 4. UI System + Styling

### Tailwind? CSS modules? styled-components?

**Styling System**: **Tailwind CSS 4.1.14** (not CSS modules, not styled-components)

- Evidence: `package.json` line 85: `"tailwindcss": "^4.1.14"`
- Uses Tailwind CSS 4's new `@import "tailwindcss"` syntax (no config file)
- Evidence: `client/src/index.css` line 1: `@import "tailwindcss";`
- Vite plugin: `@tailwindcss/vite` v4.1.3 (line 72 in package.json, line 2 in vite.config.ts)

### Component library (Radix/shadcn/Headless UI/etc.)

**Component Library**: **shadcn/ui** (built on Radix UI)

- Evidence: `components.json` file exists with shadcn schema
- All UI components in `client/src/components/ui/` are shadcn/ui components
- Radix UI packages in dependencies (lines 16-42 in package.json):
  - `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-select`, etc.
- 50+ UI component files (accordion, alert, button, card, dialog, etc.)

### Icon set

**Icon Library**: **lucide-react** v0.453.0

- Evidence: `package.json` line 51: `"lucide-react": "^0.453.0"`
- Used in `CustomNodes.tsx`: `Play`, `Layers`, `CheckCircle2` icons
- Used in `TemplateDetailWithFlow.tsx`: `ArrowLeft`, `Settings` icons
- Used in `Header.tsx`: (none directly, but available)

### Theming approach (tokens, CSS vars)

**Theming**: **CSS Custom Properties (CSS Variables)** with oklch color space

**Theme File**: `client/src/index.css`

**CSS Variables Defined** (lines 45-80 for `:root`, lines 82-116 for `.dark`):
- Color system uses **oklch()** color space (not hex/rgb)
- Primary color: `oklch(0.65 0.24 285)` (purple)
- Background: `oklch(0.12 0.015 280)` (very dark)
- Foreground: `oklch(0.98 0 0)` (near-white)
- Card: `oklch(0.16 0.015 280)` (dark gray)
- Border: `oklch(0.20 0.015 280)`
- Full semantic color system: `--primary`, `--background`, `--foreground`, `--card`, `--border`, `--muted`, `--accent`, `--destructive`, etc.

**Tailwind Theme Integration** (lines 6-43):
- `@theme inline` block maps CSS vars to Tailwind color tokens
- Example: `--color-primary: var(--primary)` enables `text-primary`, `bg-primary` classes

**Theme Provider**: `client/src/contexts/ThemeContext.tsx`
- Uses `next-themes` package (line 53 in package.json: `"next-themes": "^0.4.6"`)
- Default theme: `"dark"` (line 40 in App.tsx)

**Custom CSS Classes** (lines 180-331 in index.css):
- `.dot-grid-bg`: Dot grid background pattern
- `.gradient-primary`: Purple-pink gradient
- `.hover-scale`: Hover scale transform
- React Flow custom styles (lines 304-331)

---

## 5. Dependencies + Risk

### Notable deps (React version, reactflow version)

**React Version**: `19.2.1` (railway-new-clone) vs `19.2.0` (operator)
- **Risk**: Low - patch version difference, should be compatible

**React Flow Version**: `reactflow@11.11.4`
- **Risk**: Medium - operator doesn't have React Flow yet, will need to add
- Peer dependencies: React 19 compatible

**Router**: `wouter@3.3.5` (railway-new-clone) vs `@tanstack/react-router@1.139.7` (operator)
- **Risk**: **HIGH** - Different routing libraries, will need to migrate routes to TanStack Router

**Tailwind CSS**: `4.1.14` (railway-new-clone) vs `4.1.13` (operator)
- **Risk**: Low - patch version difference

**Vite**: `7.1.7` (railway-new-clone) vs `7.1.7` (operator)
- **Risk**: None - same version

### Known pitfalls: peer deps, build config, CSS collisions

**Peer Dependency Risks**:
- React Flow requires React 18+ (operator has React 19.2.0 ✅)
- Radix UI components require React 18+ (operator has React 19.2.0 ✅)
- `next-themes` requires React 18+ (operator has React 19.2.0 ✅)

**Build Config Differences**:
- railway-new-clone: Custom Vite plugins (`vite-plugin-manus-runtime`, `vite-plugin-jsx-loc`)
- operator: Uses `@tanstack/react-start/plugin/vite`, `nitro/vite`, `caddyPlugin`
- **Risk**: Medium - plugin conflicts possible, but railway plugins are dev-only

**CSS Collision Risks**:
- Both use Tailwind CSS 4 with `@import "tailwindcss"`
- Both define CSS variables, but railway uses oklch colors, operator uses default Tailwind
- **Risk**: **HIGH** - CSS variable names may conflict (`--primary`, `--background`, etc.)
- **Mitigation**: Need to namespace railway theme vars or merge carefully

**Path Alias Conflicts**:
- railway-new-clone: `@/*` → `client/src/*`
- operator: `@/*` → `src/*`
- **Risk**: Low - same alias name, but different base paths (will work if copied correctly)

### Any packages that will conflict with operator (routing libs, tailwind versions, react versions)

**Conflicts**:

1. **Router**: `wouter` vs `@tanstack/react-router`
   - **Action Required**: Remove wouter, migrate all routes to TanStack Router
   - **Files Affected**: `App.tsx`, all page components using `useLocation`/`useRoute`

2. **Theme Provider**: `next-themes` (railway) vs none (operator)
   - **Risk**: Low - operator doesn't have theme switching, can add next-themes

3. **Toast Library**: `sonner@2.0.7` (railway) vs none (operator)
   - **Risk**: None - can add to operator

4. **Form Library**: `react-hook-form@7.64.0` + `@hookform/resolvers@5.2.2` + `zod@4.1.12` (railway) vs `zod@4.0.14` (operator)
   - **Risk**: Low - zod version difference, should upgrade operator to 4.1.12

5. **Animation**: `framer-motion@12.23.22` (railway) vs none (operator)
   - **Risk**: None - can add if needed

**No Conflicts**:
- React versions compatible (19.2.1 vs 19.2.0)
- Tailwind versions compatible (4.1.14 vs 4.1.13)
- Vite versions match (7.1.7)
- TypeScript versions compatible (5.6.3 vs 5.7.2)

---

## 6. Extractable Assets

### Components we can copy as-is

**Can Copy As-Is** (with minor path alias adjustments):

1. **React Flow Components**:
   - `client/src/components/flow/CustomNodes.tsx` - Node components
   - `client/src/components/flow/OnboardingFlow.tsx` - Flow canvas

2. **UI Primitives** (shadcn/ui):
   - `client/src/components/ui/*` - All 50+ shadcn components
   - `client/src/lib/utils.ts` - `cn()` helper (clsx + tailwind-merge)

3. **Layout Components**:
   - `client/src/components/GridBackground.tsx` - Dot grid background
   - `client/src/components/Header.tsx` - Header bar (needs route updates)

4. **Page Components** (require route migration):
   - `client/src/pages/New.tsx` - Creation entry
   - `client/src/pages/Template.tsx` - Template browser
   - `client/src/pages/TemplateDetailWithFlow.tsx` - Template deploy with flow

5. **Utility Components**:
   - `client/src/components/SearchInput.tsx`
   - `client/src/components/OptionsList.tsx`
   - `client/src/components/TemplateCard.tsx`
   - `client/src/components/CreationModal.tsx`

### Components requiring adaptation

**Require Adaptation**:

1. **Router-Dependent Components**:
   - All page components using `wouter` hooks (`useLocation`, `useRoute`)
   - **Action**: Replace with TanStack Router hooks (`useNavigate`, `useParams`)

2. **Theme Context**:
   - `client/src/contexts/ThemeContext.tsx` - Uses `next-themes`
   - **Action**: Add `next-themes` to operator or adapt to operator's theming approach

3. **Mock Data/API**:
   - `client/src/lib/mockData.ts` - Hardcoded templates
   - `client/src/lib/api.ts` - Mock API functions
   - **Action**: Replace with TanStack DB collections + tRPC mutations

4. **Header Component**:
   - `client/src/components/Header.tsx` - Uses `wouter` Link
   - **Action**: Replace with TanStack Router Link

### Generic primitives worth porting (dialogs, panels, dropdowns)

**Worth Porting** (shadcn/ui components):

1. **Dialogs**: `components/ui/dialog.tsx` (Radix UI Dialog wrapper)
2. **Dropdowns**: `components/ui/dropdown-menu.tsx` (Radix UI DropdownMenu)
3. **Select**: `components/ui/select.tsx` (Radix UI Select)
4. **Popover**: `components/ui/popover.tsx` (Radix UI Popover)
5. **Tooltip**: `components/ui/tooltip.tsx` (Radix UI Tooltip)
6. **Button**: `components/ui/button.tsx` (Variant-based button)
7. **Card**: `components/ui/card.tsx` (Card container)
8. **Input**: `components/ui/input.tsx` (Text input)
9. **Toast/Toaster**: `components/ui/sonner.tsx` (Sonner toast notifications)

**All shadcn/ui components** are worth porting as they're reusable primitives.

### Any design tokens or CSS vars to bring over

**Design Tokens to Bring Over** (from `client/src/index.css`):

1. **Color System** (oklch-based):
   - `--primary: oklch(0.65 0.24 285)` - Purple primary
   - `--background: oklch(0.12 0.015 280)` - Very dark background
   - `--foreground: oklch(0.98 0 0)` - Near-white text
   - `--card: oklch(0.16 0.015 280)` - Card background
   - `--border: oklch(0.20 0.015 280)` - Border color
   - Full semantic color palette (lines 45-80)

2. **Radius Tokens**:
   - `--radius: 0.5rem` (base)
   - `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl` (calculated)

3. **Custom Utility Classes**:
   - `.dot-grid-bg` - Dot grid pattern
   - `.gradient-primary` - Purple-pink gradient
   - `.hover-scale` - Hover scale effect
   - `.smooth-transition` - Cubic-bezier transitions

4. **React Flow Custom Styles** (lines 304-331):
   - `.react-flow__controls` - Custom control styling
   - `.react-flow__minimap` - Custom minimap styling

**Consideration**: Merge with operator's existing theme or namespace railway theme vars to avoid conflicts.

---

## 7. Minimal Integration Target

### Define the single smallest "Railway screen" we should get running inside operator first (1 page, static data OK)

**Minimal Integration Target**: **`/new` route with static creation modal**

**Components Required**:
1. `pages/New.tsx` - Main page component
2. `components/CreationModal.tsx` - Modal wrapper
3. `components/SearchInput.tsx` - Search input
4. `components/OptionsList.tsx` - Options list renderer
5. `components/GridBackground.tsx` - Background pattern
6. `components/Header.tsx` - Header (adapted for TanStack Router)
7. `lib/constants.ts` - CREATION_OPTIONS array
8. `components/ui/dialog.tsx` - shadcn dialog (and dependencies)
9. `components/ui/button.tsx` - shadcn button
10. `lib/utils.ts` - `cn()` helper

**Route**: `/new` (or `/apps/new` if preferred)

**Data**: Static `CREATION_OPTIONS` array (no API calls)

**State**: Local React state only (search query filtering)

**Success Criteria**:
- Route accessible at `/new`
- Modal displays with search input
- Options list renders 7 creation options
- Search filters options correctly
- Clicking an option navigates (stub navigation OK)
- Visual styling matches Railway aesthetic (dark theme, purple accents)

**Why This Target**:
- Smallest meaningful Railway UX surface
- No React Flow dependency (simpler)
- No API dependencies (static data)
- Tests routing integration
- Tests theme/styling integration
- Can be extended incrementally (add React Flow next, then API integration)

---

## Evidence Summary

**Key File References**:
- Router: `client/src/App.tsx` lines 4, 15-28
- React Flow: `client/src/components/flow/OnboardingFlow.tsx` lines 7-18, 83-84, 97-119
- Node Types: `client/src/components/flow/CustomNodes.tsx` lines 82-86
- Theme: `client/src/index.css` lines 1, 45-80, 304-331
- Mock Data: `client/src/lib/mockData.ts` lines 7-251
- Dependencies: `package.json` lines 14-67, 69-91
- Build Config: `vite.config.ts` lines 1-188
