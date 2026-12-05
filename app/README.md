# PisayQuest Lab

PisayQuest Lab combines a standalone Angular frontend, a Capacitor Android shell with Kotlin Billing and AdMob bridges, and a Cloudflare Worker question-bank API. The Android build compiles Angular and packages its production bundle into the app.

## Implemented functionality

- **Quest:** English, Mathematics, and Science each have one free 20-question set. Additional sets cost 20 Stars or are unlimited with Pro. Stars are charged only when the student submits the first answer. Unanswered and in-progress sets are saved, bookmarked on their subject cards, and can be resumed; students can keep active sets in multiple subjects. Each active card shows question progress.
- **Visual shell:** a lightweight, responsive HTML canvas draws subtle atom motifs with proton/neutron nuclei and orbiting electrons alongside DNA helices. Motifs drift gently on their own; there is no pointer or tap interaction. The canvas stays behind the UI and respects reduced-motion preferences.
- **Question practice:** immediate answer feedback and explanations, passage display for passage-linked questions, balanced correct-answer positions, streak milestones, completion sounds, and a perfect-score celebration. The perfect-quest result can generate a branded share card on demand in post or story format, then save or share it.
- **Lab:** per-subject accuracy and set trends, a heuristic readiness estimate, topic weakness recommendations from the Worker, shareable subject progress cards, and progress reset. Progress analysis is available after one completed quest, reports positive records and growth areas by subject, recommends unfinished subjects, and recalculates averages across every completed quest including repeats. The app only presents NCE readiness encouragement above the 70% practice benchmark when all three subjects have completed quests; this is motivational feedback, not an admission prediction. The Worker uses a deterministic below-70% topic threshold and topic templates; it does not perform live web search or generative-AI analysis. A free progress reset does not change Stars or profile; Pro has unlimited resets.
- **Credits:** local Star balance, rewarded-ad rewards, profile and exam countdown, Google Play Star packs and Pro, purchase restoration, and Worker-verified promo redemption. Product prices are loaded from Google Play on Android.
- **Local persistence:** the complete app snapshot, including the wallet, profile, question history, active sets, and Pro flag, is stored in IndexedDB in the app's browser/WebView. On load, previously saved English questions from Sets A-F are backfilled with their source passage when an older cached set is missing it. It is device-local; there is no sign-in, cloud progress synchronization, or SQLite integration.
- **Worker:** unique question delivery with a per-user issued-question ledger and local seen-ID exclusions, passage content, randomized answer positions, Play purchase verification, promo redemption, and topic diagnostics.

### Platform and release limitations

- Google Play Billing and AdMob are **Android-native features**. They do not run in a normal hosted web browser. Web E2E tests may simulate rewarded ads; that simulation is not an ad integration or a real reward source.
- The app currently creates a local client `userId`; it is not an authenticated account. Progress and Star balances do not transfer across devices. The Worker README documents this trust boundary and production requirement.
- Lab readiness is an estimate based on saved performance and completed-set count, not a validated PSHS admission prediction. Worker recommendations are rule-based study prompts, not sourced curriculum content.
- Android package setup and Worker routes are in source, but this repository does **not** provision Play Console products, a production Cloudflare D1 database, Worker secrets, or production hosting. The existing root Wrangler Worker now serves the legacy site at `/`, the Angular app at `/app`, and the app APIs from one deployment; complete the deployment checklist below before release.

## Requirements

- Windows 10/11
- JDK 21
- Android SDK and an Android emulator or device
- Node.js and npm for Capacitor and the Worker

## Run the Android app from PowerShell

Open PowerShell in `C:\projects\PisayQuestLab\app`:

```powershell
cd C:\projects\PisayQuestLab\app
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot'
npm install
npm run android:build
```

The debug APK is written to:

```text
androidApp\build\outputs\apk\debug\androidApp-debug.apk
```

Start an emulator or connect an Android device with USB debugging enabled, then install and launch:

```powershell
.\gradlew.bat :androidApp:installDebug
```

Alternatively, open `C:\projects\PisayQuestLab\app` in Android Studio, wait for Gradle sync to finish, select the `androidApp` run configuration, and run it on an emulator or device. Gradle builds the Angular frontend and copies its production bundle into the Capacitor Android assets before assembling the APK.

The Android Studio Kotlin lockfile warning is handled in the root Gradle build: Yarn lockfiles remain managed by Kotlin, while its unused npm package-lock update tasks are skipped. The iOS simulator task is unavailable on Windows; that warning does not prevent Android builds.

## Run the local question API

Use a second PowerShell terminal:

```powershell
cd C:\projects\PisayQuestLab\app\worker
npm install
npm run db:migrate:local
npm run db:seed:local
npm run dev -- --local --port 8787
```

In another terminal, confirm the Worker is responding:

```powershell
Invoke-RestMethod http://127.0.0.1:8787/health
```

The initial question bank contains 1,793 unique questions from mock exam Sets A-F. The D/E/F text bank's 900 entries add 895 unique questions; five exact overlaps with earlier sets are skipped. The local D1 database currently contains 600 Science, 600 Mathematics, and 593 English questions; the Worker serves exactly 20 unseen questions for a subject when at least 20 remain for that user.

Each subject has one free 20-question set (English, Mathematics, and Science). Starting a subject's next set costs 20 Stars unless the student is Pro. In `npm start` development builds, the Credits tab also includes local-only unlimited-quest and progress-reset controls.

For local Pro-promo testing, copy `worker\.dev.vars.example` to `worker\.dev.vars` before starting Wrangler. The sample `PQ-DEV-PRO-2027` code is development-only; never use it for public or closed testing. Configure a private code on a deployed Worker with `npx wrangler secret put PRO_PROMO_CODE` from `app\worker`.

## Production release checklist

1. **Cloudflare:** create a D1 database, put its real ID in the root `wrangler.toml`, then from the repository root apply migrations and seed the reviewed bank:

   ```powershell
   cd C:\projects\PisayQuestLab
   npm run db:migrate:remote
   npm run db:seed:remote
   ```

   Configure `CORS_ORIGINS`, `PRO_PROMO_CODE`, and `PLAY_SERVICE_ACCOUNT_JSON` as appropriate, then deploy the website, Angular assets, APIs, and existing receipt routes together with `npm run deploy`. The root `wrangler.toml` retains the existing R2 binding and cleanup cron. Never commit `.dev.vars` or service-account credentials.
2. **Android / Google Play:** create the `stars_50`, `stars_150`, and `pro_ad_free` one-time products in Play Console using the same package name, publish a test track, and test purchases with licensed testers. Configure Play Developer API access for the Worker service account. Verify product prices, pending purchases, acknowledgement, consumption, and restore on a real Play-installed build.
3. **AdMob:** verify the App ID and ad unit IDs in `androidApp/src/main/res/values/strings.xml`, register the Android app in AdMob, and test with Google test ads before serving live ads. Ads are only shown in the native Android app; the web build has no AdMob implementation.
4. **API URL and hosting:** the Angular build deployed at `/app` calls the same-origin API on `https://pisayquestlab.ealegro.com`. The native Android app uses that same API origin by default. Local web development continues to use the local Worker on port 8787.
5. **Account and entitlement design:** before relying on remote entitlements or cross-device recovery, add authenticated user identity and a server-authoritative entitlement sync. Currently the client-generated ID is not authentication, and a local IndexedDB wallet is not recoverable on another device or after browser data is cleared.

Do not treat a successful local build or E2E run as proof that production billing, ads, D1, promo secrets, or hosted CORS are configured. The root D1 database ID is currently a placeholder, so the unified production deployment is blocked until a real D1 database is provisioned and its ID is configured.

The root `package.json` provides one-command entry points for the repository:

```powershell
npm run build
npm run test:e2e
npm run deploy
```

`npm run deploy` builds the Angular SPA with `/app/` asset paths, then deploys it together with the existing root Worker through the root `wrangler.toml`. The Worker routes `/app/*` to the SPA, app API routes to the question/billing API, and retains the current homepage, checkout, receipt, R2, and cron behavior.

To re-import the source PDFs and tagged D/E/F text bank and regenerate the initial seed:

```powershell
cd C:\projects\PisayQuestLab\app\worker
npm run import:bank -- C:\projects\PisayQuestLab\pdf
npm run db:seed:local
```

## Run the Kotlin web preview

These are the existing Compose Multiplatform previews, not the Angular frontend:

```powershell
cd C:\projects\PisayQuestLab\app
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot'
.\gradlew.bat :webApp:wasmJsBrowserDevelopmentRun
```

Use `.\gradlew.bat :webApp:jsBrowserDevelopmentRun` for the JavaScript browser target instead.

Run the Angular frontend with `npm start` in a separate terminal while the local Worker is running:

```powershell
cd C:\projects\PisayQuestLab\app
npm start
```

Open `http://localhost:4200`. The development app calls the local Worker at `http://127.0.0.1:8787`; the Android app uses the deployed Worker URL. To use a development Worker from an emulator, override `window.__PISAYQUEST_API__` in the app's runtime configuration with the emulator-accessible host.

## Build verification

```powershell
cd C:\projects\PisayQuestLab\app
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot'
npm run build
npm run test:e2e
cd worker
npm run check
cd ..
.\gradlew.bat :androidApp:assembleDebug
```

Playwright starts the local Angular server and local Wrangler Worker as needed. Its E2E ad flow is explicitly simulated and does not test the AdMob SDK or Google Play Billing.
