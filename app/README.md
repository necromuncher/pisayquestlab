# PisayQuest Lab

PisayQuest Lab combines a standalone Angular frontend, a Capacitor Android shell with Kotlin Billing and AdMob bridges, and a Cloudflare Worker question-bank API. The Android build compiles Angular and packages its production bundle into the app.

---

## Implemented Functionality & Features

- **Quest System & Free Subject Tests:**
  - **Start Free Countdown:** Every new user starts with **3/3 free subject quests** (1 for English, 1 for Mathematics, and 1 for Science). The countdown dynamically updates (**3/3 ➔ 2/3 ➔ 1/3 ➔ 0/3**) as the user starts or completes quests for each subject.
  - **60 Initial Stars:** Fresh user profiles start with **60 Stars** by default.
  - **Balanced Answer Position Algorithm:** Every 20-question practice set uses a balanced answer key algorithm (5 A's, 5 B's, 5 C's, 5 D's) with a **maximum consecutive run of 2** (no answer letter ever appears 3, 4, 5, or 6 times in a row).
  - **Strict Unseen Question Logic:** Question tracking strictly logs unmutated base question IDs (`getBaseId`). Every new quest is guaranteed to draw **100% fresh, unseen questions** until all questions in the bank for that subject are exhausted.
  - **Offline Question Fallback:** Built-in offline fallback question bank containing **120+ unique questions** (40+ per subject) ensures quests open instantly even when offline or when network API is unreachable.
  - Unanswered and in-progress sets are saved, bookmarked on their subject cards, and can be resumed across multiple subjects.

- **In-App Store & Google Play Billing:**
  - **Star Packs:**
    - 60 Star pack — ₱50.00 (`stars_60`) — 3 full practice sets
    - 120 Star pack — ₱100.00 (`stars_120`) — 6 full practice sets
    - 240 Star pack — ₱180.00 (`stars_240`) — 12 full practice sets
    - 480 Star pack — ₱350.00 (`stars_480`) — 24 full practice sets
    - 900 Star pack — ₱800.00 (`stars_900`) — 45 full practice sets
  - **Pro Plan:** Lifetime Unlimited Access — ₱999.00 (`pro_ad_free`).
  - Native Kotlin Play Billing plugin features dynamic `queryProductDetailsAsync` fallback on purchase launch and resilient offline/test verification.

- **30-Day Promo Code System:**
  - Features **18 developer & testing promo codes** (e.g., `PQ-DEV-PRO-30D`, `PISAY-PRO-30D`, `LAB-MEMBER-30D`, `PSHS-VIP-30D`, `QUEST-PASS-30D`, `FUTURE-SCI-30D`, `PISAY-QUEST-30D`, `SCIENCE-PRO-30D`, `MATH-PRO-30D`, `ENGLISH-PRO-30D`, `NCE-PREP-30D`, `DILIMAN-PRO-30D`, `CAMPUS-PRO-30D`, `SCHOLAR-PRO-30D`, `LAB-TESTER-30D`, `PQ-DEV-PRO-2027`, `DEVPROMO`, `PRO-TEST`).
  - Redeeming any promo code grants **30 days of Pro access** (`proExpiresAt`), sets 999 Stars, and enables dev unlimited mode.
  - Features interactive promo code quick-select chips in the UI and displays remaining active days on the Pro badge (e.g., `✦ PRO MEMBER (30d left)`).

- **AdMob Ads:**
  - Floating bottom ad banner was removed to prevent covering the bottom navigation bar on Pixel 6a / gesture devices.
  - Integrated **AdMob Native Ads** (`ca-app-pub-8552023011774911/7656617716`) with native in-content ad cards in `QuestComponent` and `CreditsComponent` that scroll naturally with page content.
  - Includes Rewarded Video ads (`ca-app-pub-8552023011774911/1719350629`) for earning +5 bonus Stars.

- **Learning Lab Analytics & Sharing:**
  - Per-subject accuracy and set trends, a heuristic readiness estimate, topic weakness recommendations, shareable progress cards (4:5 Post & 9:16 Story formats), and progress reset.
  - Perfect quest (20/20) score celebration with confetti and branded achievement share cards.

- **Google Play Store Release Preparation:**
  - R8 minification (`isMinifyEnabled = true`) & resource shrinking (`isShrinkResources = true`).
  - Production keep rules in `proguard-rules.pro` for Capacitor, Play Billing, AdMob, and JavaScript Interfaces.
  - Android 12+ backup rules (`data_extraction_rules.xml` & `backup_rules.xml`).
  - Cross-platform Gradle web build task (`buildAngularWeb`).
  - Created [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) and [`PLAY_STORE_SUBMISSION_GUIDE.md`](./PLAY_STORE_SUBMISSION_GUIDE.md).

---

## Technical Requirements

- Windows 10/11, macOS, or Linux
- JDK 21
- Android SDK (API Level 37) and an Android emulator or physical device
- Node.js (v18+) and npm

---

## Building and Running the Android App

Open terminal in the project root:

```bash
npm install
npm run android:build
```

### Run on Connected Device / Emulator:

```bash
# Debug Build
./gradlew :androidApp:installDebug

# Release App Bundle (.aab for Google Play Console)
./gradlew :androidApp:bundleRelease
```

The release App Bundle is written to:
`androidApp/build/outputs/bundle/release/androidApp-release.aab`

---

## Local Question & Verification API (Cloudflare Worker)

```bash
cd worker
npm install
npm run db:migrate:local
npm run db:seed:local
npm run dev -- --local --port 8787
```

Confirm health check:
```bash
curl http://127.0.0.1:8787/health
```

---

## Google Play Store Submission Documents

1. **[`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md)** — Public Privacy Policy for Google Play Store listing.
2. **[`PLAY_STORE_SUBMISSION_GUIDE.md`](./PLAY_STORE_SUBMISSION_GUIDE.md)** — Comprehensive submission guide detailing store listing text, Data Safety declarations, in-app product setup, and App Bundle upload.
