# Forma ERP — Ardena Glass Design System (React + TypeScript + Vite)

Faithful 1:1 React conversion of `forma_erp_ardena_glass_design_system.html` preserving the exact layout, glassmorphism design tokens, dark/light backdrop images, interactive modules, Chart.js visualizations, Lucide icons, and micro-interactions.

## Project Structure

- `index.html` — HTML entry with exact root theme/density/sidebar attributes and Google Fonts
- `src/styles/ardena-glass.css` & `src/index.css` — Full Ardena Glass CSS design system + Tailwind CSS v3.4.17
- `src/components/*.tsx` & `src/App.tsx` — React 18 + TypeScript UI shell components
- `src/types/erp.ts` & `src/data/initialData.ts` — Strongly typed ERP domain models and seed dataset
- `src/engine/formaEngine.js` — Modular JavaScript interactive engine (views, charts, Kanban drag-and-drop, gliding hover pills, command palette, modals, drawers)
- `src/assets/` — Extracted dark and light architectural room backdrops

## Run Locally

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

This project is pre-configured for GitHub Pages (`base: "./"` in `vite.config.ts`, `public/.nojekyll`, and `.github/workflows/deploy.yml`).

### Option 1: GitHub Actions (Recommended)

1. Push this repository to GitHub (`main` or `master` branch).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push a commit (or run **Deploy to GitHub Pages** manually from the **Actions** tab).

### Option 2: Manual `dist/` Deploy

```bash
npm run build
npx gh-pages -d dist
```
