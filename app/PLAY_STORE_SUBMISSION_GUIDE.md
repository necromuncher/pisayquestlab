# Google Play Store Submission Guide for PisayQuest Lab

This guide outlines everything you need to submit **PisayQuest Lab** to the Google Play Console.

---

## 1. Generated Release App Bundle (.aab)

The production-ready, minified Android App Bundle has been verified and compiled:
- **Location:** `androidApp/build/outputs/bundle/release/androidApp-release.aab`
- **Gradle Command to rebuild:**
  ```bash
  ./gradlew :androidApp:bundleRelease
  ```

---

## 2. Google Play Console Listing Information

### App Details
- **App Name:** PisayQuest Lab
- **Short Description (80 chars max):** PSHS NCE Practice Exam Lab — Master English, Math & Science with 20-item quests.
- **Full Description:**
  ```text
  Prepare for the Philippine Science High School National Competitive Examination (PSHS NCE) with PisayQuest Lab!

  PisayQuest Lab is an interactive exam preparation tool designed to help elementary students build confidence and mastery across the core subjects tested in the PSHS NCE:

  ✦ Core Subjects:
  • English — Verbal aptitude, reading comprehension, vocabulary, and grammar.
  • Mathematics — Quantitative ability, problem-solving, geometry, and algebra.
  • Science — Scientific inquiry, life science, physical science, earth and space science.

  ✦ Key Features:
  • 20-Item Practice Quests: Bite-sized, timed sets modeled after actual PSHS NCE questions.
  • Learning Lab Diagnostics: Instant subject breakdown, accuracy trends, and personalized focus area recommendations.
  • Star Rewards & Pro Access: Earn Stars through practice or rewarded videos, or upgrade to Pro for unlimited ad-free quests.
  • Progress Card Sharing: Celebrate milestone scores and share progress cards with family and teachers.

  Start practicing today and take your next step toward becoming a PSHS Scholar!
  ```
- **Category:** Education / Educational Games
- **Tags:** Exam Prep, Education, Science, Mathematics, English, PSHS NCE

---

## 3. Google Play Data Safety Form Answers

| Category | Data Type | Collected / Shared | Purpose |
| :--- | :--- | :--- | :--- |
| **App Info & Performance** | Crash logs & Diagnostics | Optional / Shared with Google | Analytics & App Stability |
| **Device & Other IDs** | Device ID | Collected by Google AdMob | Advertising / Ad Fraud Prevention |
| **Financial Info** | Purchase History | Processed by Google Play Billing | In-app purchases & entitlement verification |

- **Is all data encrypted in transit?** Yes (HTTPS/TLS)
- **Can users request data deletion?** Yes (Users can reset local progress directly in the app or clear app data).

---

## 4. In-App Products Setup in Google Play Console

Configure the following 6 Managed Products under **Monetize > In-app products** in Google Play Console:

| Product ID | Name | Default Price (PHP) |
| :--- | :--- | :--- |
| `stars_60` | 60 Star pack | ₱50.00 |
| `stars_120` | 120 Star pack | ₱100.00 |
| `stars_240` | 240 Star pack | ₱180.00 |
| `stars_480` | 480 Star pack | ₱350.00 |
| `stars_900` | 900 Star pack | ₱800.00 |
| `pro_ad_free` | Pro Lifetime Access | ₱999.00 |

---

## 5. Summary of Technical Enhancements Implemented
- Enabled R8 minification (`isMinifyEnabled = true`) & resource shrinking (`isShrinkResources = true`).
- Configured ProGuard rules for Capacitor reflection, Play Billing, and AdMob in `proguard-rules.pro`.
- Implemented Android 12+ backup rules (`data_extraction_rules.xml` & `backup_rules.xml`).
- Configured `orientation` and `windowSoftInputMode` in `AndroidManifest.xml` to prevent screen rotation or keyboard re-launches from destroying active quest state.
- Created `PRIVACY_POLICY.md` for Play Store Compliance.
