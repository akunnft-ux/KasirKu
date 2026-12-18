# KasirKu

KasirKu is an **offline-first Android Point of Sale (POS)** app for small-to-medium retail shops in Indonesia. It is designed to run on a single Android phone or tablet, with fast cashier flows, local SQLite storage, and backup/restore that can survive app uninstall or device changes.

> Status: **M0 scaffold** (project skeleton + CI/build workflows + M0 spike harness). Core POS features are planned across milestones M1–M7.

## Highlights

- **Offline-first**: core cashier operations do not require internet.
- **Fast checkout flow**: scan/search → add to cart → pay → receipt.
- **Local data ownership**: SQLite is the single source of truth on device.
- **Backup/restore focused**: logical backup format (`.kasirbak`, JSON Lines + gzip) designed for safe restore/migration.
- **Modular architecture**: strict layering (`UI → Service → Repository → DbDriver`) and feature-based modules.
- **Lightweight stack**: Capacitor + Preact + TypeScript.

## MVP Scope (planned)

- Store setup and owner PIN lock
- Products/categories (with photo and barcode)
- Camera barcode scan + USB/Bluetooth keyboard-wedge scanner support
- Cart, cash payment, change calculation, receipt preview/share
- Transaction history and void
- Manual stock adjustment + stock movement history
- Backup/restore (manual + automatic) and pre-migration snapshots
- Light/dark theme, phone/tablet layouts

Out of scope for MVP: multi-device sync/cloud, online store, payment gateway, loyalty points, decimal quantities, iOS, complex tax, multi-branch.

## Tech Stack

- **App shell:** Capacitor (Android)
- **UI:** Preact + TypeScript + Vite
- **State/routing:** `@preact/signals`, `wouter-preact` (hash routing)
- **Styling:** Tailwind CSS + CSS variable design tokens
- **Database:** `@capacitor-community/sqlite` (native), `jeep-sqlite` + `sql.js` (browser dev/testing)
- **Validation/IDs:** `zod`, `ulidx`
- **Testing/quality:** Vitest, Testing Library, ESLint, Prettier

## Repository Structure

```text
src/
  app/        # app shell, wiring, registry
  core/       # db, platform adapters, config, i18n, utils, events, errors
  features/   # feature modules (products, sales, backup, etc.)
  ui/         # reusable UI components (no business logic)
  styles/     # tokens and base styles
android/      # Capacitor Android project (committed)
docs/         # decisions and manual QA checklist
.github/      # CI and APK build workflows
```

## Local Development

### Prerequisites

- Node.js 20+
- npm

### Install & run (browser dev mode)

```bash
npm install
npm run dev
```

Browser dev mode uses web/mock adapters (no Android SDK required).

### Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Android / APK Build

This project is built for Android via **GitHub Actions** (the development machine does not need Android SDK).

- Workflow: `.github/workflows/build-apk.yml`
- Triggers: push to `main`, tag `v*`, or manual dispatch
- Output: APK artifact (and GitHub Release asset when pushing a `vX.Y.Z` tag)

### Release signing (required for install-over-install updates)

Create a release keystore once (owner action), store it safely, and add GitHub Actions secrets:

- `KEYSTORE_BASE64`
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS`
- `KEY_PASSWORD`

See `docs/DECISIONS.md` and `PRD.md` (sections 5.3–5.4) for details.

## M0 Spike Harness

The M0 test screen includes a spike harness to validate device assumptions before feature development:

- **S1:** SQLite native (CRUD, rollback, foreign keys, large payload, bulk inserts)
- **S2:** Backup file write/list/pick on device storage (Documents)
- **S3:** Camera/gallery → 1:1 crop → 360px WebP
- **S4:** ML Kit barcode scan + keyboard-wedge detection

## Project Docs

- `PRD.md` — product requirements (source of truth)
- `AGENTS.md` — agent working rules
- `docs/DECISIONS.md` — decision log
- `docs/MANUAL-QA.md` — manual QA checklist

## License

No license file has been added yet.
