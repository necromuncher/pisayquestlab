# PisayQuest Lab API Worker

The Worker provides the question and billing API integrated into the repository's root Cloudflare Worker. Its `wrangler.toml` is used for local API development; production deploys use the root `wrangler.toml` so the static Angular app, current website, APIs, checkout and receipt routes share one deployment. It exposes:

- `POST /api/questions/generate` — selects and records exactly 20 unseen questions for a user ID, including any associated reading passage and question range.
- `POST /api/purchases/verify` — verifies one-time product receipts against the Google Play Developer API.
- `POST /api/promos/redeem` — checks the private Worker-side promo code and activates the Pro entitlement.
- `POST /api/lab/deep-analyze` — returns subtopics below 70% accuracy and practice recommendations.
- `GET /health` — local/deployment health probe.

## Local setup

1. Create a D1 database, then replace the placeholder `database_id` in the repository-root `wrangler.toml`.
2. Run `npx wrangler d1 migrations apply pisayquestlab-api --local`.
3. Populate the `questions` table with reviewed question content. Generation returns `409` if fewer than 20 unseen questions exist for the requested subject.
4. For purchase verification, set the Worker secret `PLAY_SERVICE_ACCOUNT_JSON` to a Google Play Developer API service-account JSON value. Grant that service account the minimum required Play Console permissions. The package name is configured in `wrangler.toml`.
5. To test Pro promo redemption locally, copy `.dev.vars.example` to `.dev.vars`. The sample `PQ-DEV-PRO-2027` code is for local development only and must not be used for a public release.
6. For a closed test or production release, provision a private promo code with `npx wrangler secret put PRO_PROMO_CODE --config ..\..\wrangler.toml` from this directory. Share it only with intended testers; never place it in Angular code, `wrangler.toml`, or a committed file. Configure production `CORS_ORIGINS` in the root `wrangler.toml` and deploy from the repository root with `npm run deploy`.

The Worker verifies purchases with Google Play and records the purchase and aggregate entitlement in D1. The app applies the verified grant to its local wallet, then consumes a Star pack or acknowledges Pro. Do not ship service-account credentials in the app. User identity must be authenticated before treating a client-supplied `userId` as an account boundary.

The Worker records verified purchases and aggregate entitlements in D1, while the app applies the verified response to its local IndexedDB snapshot. The current Worker does not expose a sign-in flow or an authenticated entitlement-sync endpoint. A client-generated `userId` is not proof of identity, so it must not be used as an authorization boundary or as a production cross-device restore mechanism. Add authenticated identity and server-authoritative entitlement synchronization before relying on these records for account recovery.

The `database_id` currently in the root `wrangler.toml` is a placeholder. A Worker deployment is not production-ready until a real D1 database is provisioned, migrated, seeded, and bound. Configure the production application origin in `CORS_ORIGINS`; configure `PLAY_SERVICE_ACCOUNT_JSON` and `PRO_PROMO_CODE` as Worker secrets. Never put secrets in `wrangler.toml`, frontend configuration, or source control.

To provision and seed a remote database after replacing the placeholder ID, run from the repository root:

```powershell
npm run db:migrate:remote
npm run db:seed:remote
npm run deploy
```

The app's native bridge calls the Worker for purchase verification; configure Play Console products `stars_50`, `stars_150`, and `pro_ad_free` with package `com.ealegro.pisayquestlab`. Purchase tests require an installed build from a Play testing track and licensed tester accounts. The question, lab, and promo endpoints can be exercised locally without Play Billing.

## Local checks

```powershell
npm run check
npm run db:migrate:local
npm run db:seed:local
npm run dev -- --local --port 8787
```

The Angular Playwright suite starts the local API Worker, unified root Worker, and Angular dev server automatically when they are not already running. Browser tests mock rewarded ads and do not verify real AdMob delivery, Play Billing, production secrets, remote D1, authentication, or deployed CORS.

## Importing the initial question bank

The provided mock exam PDFs and tagged D/E/F seed-bank text file are parsed with strict checks for 100 questions in every subject section, four unique options per item, and complete answer keys. Exact duplicate questions are skipped across all sources. The text importer preserves its supplied topics and answer keys. From the repository root, run:

```powershell
Set-Location app\worker
npm run import:bank -- C:\projects\PisayQuestLab\pdf
npm run db:migrate:local
npm run db:seed:local
```

The generated SQL is written to `seeds/initial_questions.sql`. It extracts passage numbers, question ranges, and passage text from PDFs and associates them with each relevant question; rerunning the seed updates existing rows to repair older imported records. The provided answer keys do not include solution rationales, so imported explanations record the keyed answer and note that no rationale was supplied. The `import:pdfs` script name remains as a compatibility alias.
