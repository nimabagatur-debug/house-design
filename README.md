# GerPrint — гэрийн төлөвлөгч · house planner

Free web app for drawing a house plan in 2D, seeing it in 3D, estimating the cost in ₮ and printing simple technical sheets. Mongolian and English, light and dark themes.

> **Conceptual plans only.** Every design made with GerPrint is a concept. It must be reviewed by a licensed architect and structural engineer before permits or construction.

## Phase A (this release)

- Next.js 14 (App Router) + TypeScript + Tailwind, one shared data model for 2D and 3D
- 2D editor (Konva): walls, rooms, doors, windows, furniture, snapping, undo/redo, door flip
- 3D view (React Three Fiber): orbit and walk modes, cutaway, roof (flat / gable / hip)
- Multiple floors with automatic stairs, floor opening and railing
- Cost estimate in ₮ with editable unit prices, CSV export
- Technical sheets A-01…A-05 (foundation, wall section, roof, roof framing, doors & windows) — PNG, SVG, print/PDF
- Autosave in the browser; with Supabase: email login and cloud save
- МН / EN, light / dark, desktop and phone layouts
- Open/save project `.json` (old Orgoo files open too), plan PNG

Coming next — **Phase B:** wizard, style templates, sample library, construction specs, cost by material (₮/USD), validation, DXF/GLB/OBJ/Excel export. **Phase C:** partner templates for building companies, imperial units, guides, realistic materials, section views.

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

## Project layout

```
src/app/            start page, /login, /editor/[id]
src/components/     TopBar, LeftPanel, RightPanel, Plan2D, View3D, CostView, DrawingsView …
src/lib/            types, geometry, project model & stairs, cost, drawings, 2D engine, 3D builder, storage, i18n
src/store/editor.ts Zustand store: project, selection, undo/redo, autosave state
supabase/schema.sql database table + security policies
public/             GerPrint icon, logo, favicon
```

## Keyboard

V select · W wall · R room · D door · N window · H pan · Space+drag pan · Q/E rotate · F flip door · arrows nudge · Del delete · Ctrl+D duplicate · Ctrl+Z / Ctrl+Shift+Z undo/redo · Esc cancel
