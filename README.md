# GerPrint — гэрийн төлөвлөгч · house planner

Free web app for drawing a house plan in 2D, seeing it in 3D, estimating the cost in ₮ and printing simple technical sheets. Mongolian and English, light and dark themes.

> **Conceptual plans only.** Every design made with GerPrint is a concept. It must be reviewed by a licensed architect and structural engineer before permits or construction.

## Phase A

- Next.js 14 (App Router) + TypeScript + Tailwind, one shared data model for 2D and 3D
- 2D editor (Konva): walls, rooms, doors, windows, furniture, snapping, undo/redo, door flip
- 3D view (React Three Fiber): orbit and walk modes, cutaway, roof (flat / gable / hip)
- Multiple floors with automatic stairs, floor opening and railing
- Cost estimate in ₮ with editable unit prices, CSV export
- Technical sheets A-01…A-05 (foundation, wall section, roof, roof framing, doors & windows) — PNG, SVG, print/PDF
- Autosave in the browser; with Supabase: email login and cloud save
- МН / EN, light / dark, desktop and phone layouts
- Open/save project `.json` (old Orgoo files open too), plan PNG

## Phase B

- **Plan generator / wizard** — house, summer house or apartment; width, depth, bedrooms, bathrooms, 1–2 storeys, garage, veranda, study; house shape **rectangle, L, T or wings**. Walls are worked out from the rooms, every room gets a door on a route to the exit, windows go on outside walls, furniture is placed, stairs go into the stair hall.
- **Random design** button (start screen and wizard) — a new house shape, size and style each time; only designs that pass the plan checks are shown.
- **Doors open toward the exit** — generated doors, doors you place yourself, and a one-click fix under Specs. Exterior doors open outward; garage doors are overhead doors.
- **9 styles** — Modern, Scandinavian, Classic, Steppe contemporary, Mountain chalet, Industrial loft, Japandi, Farmhouse, Stone villa (roof, facade, colours, floors, furniture tones).
- **Sample library** — 6×6, L-shaped, 9×7 two-storey, 3 bed / 2.5 bath with garage wing, ranch with two wings, T-shaped, summer house with veranda, apartments 54 and 75 m².
- **Construction spec for Mongolia** (Specs tab) — region with indicative frost depth, 5 exterior wall systems, roof and floor insulation, windows, heating; R-values against GerPrint's target values. All values are indicative: confirm frost depth with a geotechnical survey and thermal values with the current БНбД 23-02-09.
- **Plan checks** — doors, daylight, room sizes, corridor width, stairs, way out, door swing, insulation, frost depth; click a check to jump to the item.
- **Cost** — ₮ or $ (editable exchange rate) and a **material take-off** (concrete, rebar, bricks/blocks, insulation, roofing, windows, doors…) with editable prices.
- **Exports** — DXF (CAD, metres, layers), GLB and OBJ (3D), Excel .xlsx (cost, materials, rooms, doors & windows).

## Phase C

- **Partner companies** — "Designs from building companies" on the start screen: company card, its house designs, contact window. Edit `src/config/partners.ts`, or add rows to the Supabase `partners` table (see `supabase/schema.sql`). Set `PARTNER_CONTACT_EMAIL` to show the "Become a partner" address. The example card is marked as an example.
- **Metric / imperial units** (Specs tab).
- **Alignment guides** in 2D — pink dashed lines when furniture, walls or rooms line up with other items; hold Alt to move furniture freely.
- **Realistic 3D** — brick, timber, stone or plaster facade from the style, wood and tile floors, metal or tiled roof, grass, paving and sky; one roof per wing (cross gables); **section cut** with a slider.

## Technical drawings

A-00 cover (key data, room schedule, sheet index, site sketch, notes) · A-1x floor plan per floor (axes, 3 dimension chains, door/window tags, stairs, section line, north arrow) · A-20/A-21 four elevations · A-30 building section through the stairs (foundations, slabs, roof, levels, build-ups) · A-40 foundation · A-41 wall build-up · A-50/A-51 roof · A-60 door & window schedule. **Print all** sends every sheet to one PDF (A3 landscape).

## Building services (concept)
- `src/lib/mep.ts` builds electrical (board, sockets, switches, lights, circuits), heating (boiler, radiators sized from heat loss, supply/return pipes, bath underfloor) and ventilation (heat-recovery unit, supply/extract terminals, ducts, air paths, split AC) from the plan.
- 2D editor: right panel → "Building services" layers. Drawings: sheets E-1x, H-1x, V-1x per floor.
- Concept only — a licensed electrician / heating and ventilation engineer designs the real systems.

## 3D
- Sky, sun from the south-west with soft shadows, ambient occlusion (Good quality; Fast for phones), steppe and lawn, the plot fence and paths from the gate to the doors.
- Facade details in the realistic view: base course, window trims and sills, closed front doors, entrance landing and canopy, eaves boards, soffits, gutters, downpipes, a chimney for coal / wood heating; roof and wall colour swatches.
- Wing roofs: the ridge points into the neighbouring block and a lower roof runs into a higher one, forming valleys; trims are cut where one roof passes under another.

## Furniture models
- `src/lib/furniture3d.ts`: detailed models built in code for the whole catalogue (cushions, legs, drawers, handles, worktops, taps…), still sized from each item's width / depth / height. Mongolian items use original painted ornament and rug textures drawn in code (`textures.ts`).
- Soft built-in reflections (RoomEnvironment) so metal and glass read correctly; no downloads.

## Plot
- Width/depth apply on Enter or when the field loses focus; size presets; drag the fence edges and corners. The gate follows the fence.

## Run locally

Needs Node.js 18.17+ (20 recommended).

```bash
npm install
npm run dev        # http://localhost:3000
```

Without Supabase settings the app runs in **local-only mode**: everything works and projects are kept in the browser (localStorage).

## Supabase (login + cloud save) — optional

1. Create a project at https://supabase.com.
2. **SQL Editor** → paste `supabase/schema.sql` → **Run**. This creates the `projects` table with row-level security (each user sees only their own projects).
3. **Project Settings → API**: copy the Project URL and the `anon` public key.
4. Copy `.env.example` to `.env.local` and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
5. **Authentication → URL Configuration**: set *Site URL* to your site (e.g. `https://gerprint.vercel.app`) and add `http://localhost:3000/**` and `https://your-site/**` to *Redirect URLs*.
6. Restart `npm run dev`. The **Нэвтрэх / Sign in** button sends a magic link by email.

The anon key is safe in the browser because of the RLS policies. Never put the `service_role` key in this app.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On https://vercel.com → **Add New → Project** → import the repo (framework: Next.js, defaults are fine).
3. In **Environment Variables** add the two `NEXT_PUBLIC_SUPABASE_…` values (skip for local-only mode).
4. **Deploy**. Then put the Vercel URL into Supabase Site URL / Redirect URLs (step 5 above).

## Scripts

| command | what it does |
|---|---|
| `npm run dev` | development server |
| `npm run build` | production build (type-checks too) |
| `npm start` | run the production build |
| `npm run typecheck` | TypeScript check only |
| `NEXT_PUBLIC_SPA=1 npx next build` | static one-page preview build (output in `.next-spa/`) |

## Project layout

```
src/app/            start page, /login, /editor/[id]
src/components/     TopBar, LeftPanel, RightPanel, Plan2D, View3D, CostView, DrawingsView …
src/lib/            types, geometry, project model & stairs, cost, drawings, 2D engine, 3D builder, storage, i18n,
                    generate (wizard/samples/random), doors (exit swing), styles, specs, validate, materials, exports, textures, units
src/config/         partners.ts — building-company partners
src/store/editor.ts Zustand store: project, selection, undo/redo, autosave state
supabase/schema.sql database table + security policies
public/             GerPrint icon, logo, favicon
```

## Keyboard

V select · W wall · R room · D door · N window · H pan · Space+drag pan · Q/E rotate · F flip door · arrows nudge · Del delete · Ctrl+D duplicate · Ctrl+Z / Ctrl+Shift+Z undo/redo · Esc cancel
