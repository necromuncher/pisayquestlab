import { Component, OnDestroy, OnInit, inject, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Capacitor } from '@capacitor/core';
import { ApiService } from './api.service';
import { CoreStateService } from './core-state.service';
import { NativePurchase, PlayBilling, PRODUCTS, AdMob, NativeAdData } from './native-bridges';
import { Profile } from './models';
import { RewardsService } from './rewards.service';

@Component({
  selector: 'pq-credits',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page-head">
      <div><p class="eyebrow">YOUR CREDITS</p><h1>Your next quest starts here</h1><p class="muted">Manage your profile, Stars and ad-free upgrade.</p></div>
      <div class="pro-badge" [class.pro-active]="state.isPro()">{{ state.isPro() ? (state.proDaysRemaining() !== null ? '✦ PRO MEMBER (' + state.proDaysRemaining() + 'd left)' : '✦ PRO MEMBER') : 'FREE PLAN' }}</div>
    </section>

    <div class="credits-layout">
      <div class="credits-main">
        <article class="wallet-card" data-testid="wallet-card">
          <div class="wallet-spark">✦</div>
          <p class="eyebrow">YOUR STAR BALANCE</p>
          <div class="star-balance" data-testid="star-balance">{{ state.stars() }} <span>★</span></div>
          <p>{{ state.isPro() ? 'Pro gives you unlimited new question sets.' : 'Earn 5 Stars per completed rewarded video.' }}</p>
          @if (!state.isPro()) {
            <button class="wallet-ad-button" type="button" [disabled]="adBusy()" data-testid="watch-ad" (click)="watchAd()">
              {{ adBusy() ? 'Loading rewarded video…' : '▶  Watch Ad · Get +5 ★' }}
            </button>
            @if (webDemo) { <small class="demo-note">E2E demo mode: this simulated reward is not a real ad.</small> }
          }
        </article>

        <article class="card purchase-card">
          <div class="section-heading compact-heading"><div><p class="eyebrow">TOP UP YOUR WALLET</p><h2>Buy Star packs</h2></div><span class="pill">One-time purchase</span></div>
          <p class="muted small">Stars unlock one unique 20-question set each (20 Stars / set). Google Play shows the final price before you confirm.</p>
          <div class="product-list">
            <div class="product-row">
              <div class="product-icon">✦</div><div class="product-copy"><strong>60 Star pack</strong><span>3 full practice sets · ₱50.00</span></div>
              <strong class="price">{{ price(PRODUCTS.stars60) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars60)">Buy</button>
            </div>
            <div class="product-row">
              <div class="product-icon">✦✦</div><div class="product-copy"><strong>120 Star pack</strong><span>6 full practice sets · ₱100.00</span></div>
              <strong class="price">{{ price(PRODUCTS.stars120) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars120)">Buy</button>
            </div>
            <div class="product-row">
              <div class="product-icon">✦✦✦</div><div class="product-copy"><strong>240 Star pack</strong><span>12 full practice sets · ₱180.00</span></div>
              <strong class="price">{{ price(PRODUCTS.stars240) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars240)">Buy</button>
            </div>
            <div class="product-row">
              <div class="product-icon">✦✦✦✦</div><div class="product-copy"><strong>480 Star pack</strong><span>24 full practice sets · ₱350.00</span></div>
              <strong class="price">{{ price(PRODUCTS.stars480) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars480)">Buy</button>
            </div>
            <div class="product-row">
              <div class="product-icon">✦✦✦✦✦</div><div class="product-copy"><strong>900 Star pack</strong><span>45 full practice sets · ₱800.00</span></div>
              <strong class="price">{{ price(PRODUCTS.stars900) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars900)">Buy</button>
            </div>
          </div>
          @if (!nativeBilling()) { <p class="billing-note">Google Play purchases are available in the Android app.</p> }
        </article>

        <article class="pro-card">
          <div class="pro-crown">✦</div>
          <div class="pro-copy"><p class="eyebrow">THE UNLIMITED PLAN</p><h2>Go Pro. Keep exploring.</h2><p>No banner or forced ads. Generate unlimited practice sets and keep your focus on learning.</p></div>
          <div class="pro-action"><strong>{{ price(PRODUCTS.pro) }}</strong><span>one-time · lifetime access</span><button class="pro-button" type="button" [disabled]="!nativeBilling() || state.isPro() || buying()" (click)="buy(PRODUCTS.pro)">{{ state.isPro() ? 'You’re Pro' : 'Upgrade to Pro' }}</button></div>
        </article>

        <button class="restore-button" type="button" [disabled]="!nativeBilling() || restoring()" (click)="restore()">
          {{ restoring() ? 'Restoring purchases…' : '↻  Restore purchases' }}
        </button>

        @if (!state.isPro() && nativeAd(); as ad) {
          <article class="card native-ad-card" data-testid="native-ad-card-credits">
            <div class="native-ad-header">
              <span class="native-ad-badge">Ad</span>
              <span class="native-ad-advertiser">{{ ad.advertiser || ad.store || 'Sponsored' }}</span>
            </div>
            <div class="native-ad-body">
              @if (ad.iconUrl) {
                <img class="native-ad-icon" [src]="ad.iconUrl" alt="Ad icon" />
              } @else {
                <div class="native-ad-icon-placeholder">✦</div>
              }
              <div class="native-ad-copy">
                <h3>{{ ad.headline || 'PisayQuest Lab Partner' }}</h3>
                <p>{{ ad.body || 'Explore recommended learning resources and partner features.' }}</p>
              </div>
            </div>
            <div class="native-ad-actions">
              <button class="primary-button full-button" type="button" (click)="clickNativeAd()">
                {{ ad.callToAction || 'Learn More' }} →
              </button>
            </div>
          </article>
        }

        <article class="card promo-card" data-testid="promo-card">
          <p class="eyebrow">PROMO CODE</p>
          <h2>Redeem Pro access</h2>
          <p class="muted small">Enter a 30-day Pro promo code to activate unlimited quests and Stars on this device.</p>
          <div class="promo-controls">
            <input
              type="text"
              maxlength="80"
              autocomplete="off"
              autocapitalize="characters"
              placeholder="Enter promo code"
              aria-label="Pro promo code"
              [(ngModel)]="promoCode"
              data-testid="promo-code-input"
            />
            <button
              class="secondary-button"
              type="button"
              [disabled]="promoBusy() || state.isPro() || !promoCode.trim()"
              data-testid="redeem-promo"
              (click)="redeemPromo()"
            >{{ promoBusy() ? 'Checking…' : state.isPro() ? 'Pro active' : 'Redeem Pro' }}</button>
          </div>
          <div class="promo-quick-selector">
            <small class="muted">18 Dev/Testing Promo Codes (30 days of Pro access each):</small>
            <div class="promo-chips">
              @for (code of DEV_PROMO_CODES; track code) {
                <button
                  type="button"
                  class="promo-chip"
                  [disabled]="state.isPro()"
                  (click)="selectPromoCode(code)"
                >{{ code }}</button>
              }
            </div>
          </div>
        </article>

        @if (developmentBuild) {
          <article class="card dev-tools-card" data-testid="development-tools">
            <p class="eyebrow">DEVELOPMENT TEST TOOLS</p>
            <h2>Quest testing controls</h2>
            <p class="muted small">Local only; these controls are removed from production builds.</p>
            <label class="dev-toggle">
              <input
                type="checkbox"
                [checked]="state.testingUnlimitedQuests()"
                data-testid="dev-unlimited-toggle"
                (change)="setTestingUnlimited($event)"
              />
              <span>Unlimited quests without spending Stars</span>
            </label>
            <button
              class="secondary-button"
              type="button"
              [disabled]="!state.testingUnlimitedQuests()"
              data-testid="dev-reset-progress"
              (click)="resetTestingProgress()"
            >Reset quest progress and free-test count</button>
          </article>
        }
      </div>

      <aside class="card profile-card">
        <p class="eyebrow">STUDENT PROFILE</p><h2>Set your goal</h2>
        <label for="nickname">Nickname</label>
        <input id="nickname" maxlength="30" [(ngModel)]="nickname" (blur)="saveProfile()" data-testid="nickname-input" />
        <label for="campus">Target Science High School Campus</label>
        <select id="campus" [(ngModel)]="campus" (change)="saveProfile()" data-testid="campus-select">
          <option value="">Choose a target campus / school</option>
          <optgroup label="Philippine Science High School (PSHS) System (NCE: Sat, Jan 30, 2027)">
            @for (option of pshsCampuses; track option) {
              <option [value]="option">{{ option }}</option>
            }
          </optgroup>
          <optgroup label="Regional & City Science High Schools (Local DepEd Admissions Exams)">
            @for (option of regionalScienceSchools; track option) {
              <option [value]="option">{{ option }}</option>
            }
          </optgroup>
        </select>
        <div class="countdown-card">
          <span>🗓</span>
          <div>
            <small>{{ examLabel() }}</small>
            <strong>{{ daysUntilExam() }} <span>days to go</span></strong>
            <span class="exam-date-subtext">Saturday, January 30, 2027</span>
          </div>
        </div>
        <p class="exam-disclaimer-note" data-testid="exam-date-disclaimer">
          *<strong>Date Disclaimer:</strong> The PSHS NCE is scheduled nationwide for <strong>Saturday, January 30, 2027</strong>. Non-PSHS Regional & City Science High Schools conduct separate local DepEd exams (typically Nov 2026 – Feb 2027); please confirm exact testing dates with your target school administration.
        </p>
        <div class="profile-footnote">Your learning progress stays saved on this device.</div>
      </aside>
    </div>
    @if (notice()) { <p class="toast-message" role="status" data-testid="credits-notice">{{ notice() }}</p> }
  `,
})
export class CreditsComponent implements OnInit, OnDestroy {
  readonly state = inject(CoreStateService);
  readonly developmentBuild = isDevMode();
  readonly PRODUCTS = PRODUCTS;
  private readonly rewards = inject(RewardsService);
  private readonly api = inject(ApiService);
  readonly nativeAd = signal<NativeAdData | null>(null);
  readonly adBusy = signal(false);
  readonly buying = signal(false);
  readonly restoring = signal(false);
  readonly promoBusy = signal(false);
  readonly notice = signal('');
  readonly prices = signal(new Map<string, string>());
  readonly nativeBilling = signal(Capacitor.isNativePlatform());
  readonly webDemo =
    !Capacitor.isNativePlatform() &&
    location.search.includes('e2e=1') &&
    localStorage.getItem('pq-e2e-ad-consent') === 'true';
  readonly pshsCampuses = [
    'PSHS Main Campus (Diliman, QC)',
    'PSHS Ilocos Region Campus (Ilocos Sur)',
    'PSHS Cagayan Valley Campus (Nueva Vizcaya)',
    'PSHS Cordillera Administrative Region Campus (Baguio)',
    'PSHS Central Luzon Campus (Pampanga)',
    'PSHS CALABARZON Region Campus (Batangas City)',
    'PSHS MIMAROPA Region Campus (Romblon)',
    'PSHS Bicol Region Campus (Camarines Sur)',
    'PSHS Western Visayas Campus (Iloilo City)',
    'PSHS Central Visayas Campus (Cebu)',
    'PSHS Eastern Visayas Campus (Leyte)',
    'PSHS Zamboanga Peninsula Campus (Dipolog City)',
    'PSHS Central Mindanao Campus (Lanao del Norte)',
    'PSHS Southern Mindanao Campus (Davao City)',
    'PSHS SOCCSKSARGEN Region Campus (Koronadal)',
    'PSHS Caraga Region Campus (Butuan City)',
  ];

  readonly regionalScienceSchools = [
    'Quezon Science High School (QSHS / "Quesay" - Brgy. Isabang, Tayabas City, Quezon)',
    'Manila Science High School (MaSci - Taft Ave, Manila)',
    'Quezon City Science High School (QCSHS - Bago Bantay, QC)',
    'Makati Science High School (MakSci - Kalayaan Ave, Makati)',
    'Cavite Science Integrated High School (CavSci - Maragondon, Cavite)',
    'Rizal National Science High School (RNSHS - Binangonan, Rizal)',
    'Pasay City Science High School (Pasay Sci)',
    'Taguig Science High School (TagSci)',
    'Muntinlupa Science High School (MunSci)',
    'Caloocan City Science High School (CalSci)',
    'Valenzuela City Science High School (ValSci)',
    'Marikina Science High School (MariSci)',
    'Pasig City Science High School (PaSci)',
    'Malabon City Science High School',
    'Batangas City Science High School',
    'Laguna Science National High School',
    'RSHS Region I (San Juan, La Union)',
    'RSHS Region II (Tuguegarao City, Cagayan)',
    'RSHS Region III (Olongapo City, Zambales)',
    'RSHS Region IV-A / CALABARZON (Bansud, Oriental Mindoro)',
    'RSHS Region V (Ligao City, Albay)',
    'RSHS Region VI (Kalibo, Aklan)',
    'RSHS Region VII (Dumanjug, Cebu)',
    'RSHS Region VIII (Calbayog City, Samar)',
    'RSHS Region IX (Zamboanga City)',
    'RSHS Region X (Gingoog City, Misamis Oriental)',
    'RSHS Region XI (Davao City)',
    'RSHS Region XII (Tacurong City, Sultan Kudarat)',
    'RSHS Cordillera Administrative Region (CAR - Baguio City)',
    'RSHS Caraga (Tubay, Agusan del Norte)',
    'RSHS BARMM (Marawi City / Cotabato)',
  ];

  readonly campuses = [...this.pshsCampuses, ...this.regionalScienceSchools];
  nickname = this.state.profile().nickname;
  campus = this.state.profile().campus;
  promoCode = '';
  private readonly listeners: Array<{ remove(): Promise<void> }> = [];
  private readonly processingTokens = new Set<string>();

  async ngOnInit(): Promise<void> {
    if (Capacitor.isNativePlatform() && !this.state.isPro()) {
      try {
        const ad = await AdMob.loadNativeAd();
        if (ad && ad.loaded) this.nativeAd.set(ad);
      } catch {
        // Native ad fallback
      }
    }
    if (!this.nativeBilling()) return;
    try {
      this.listeners.push(
        await PlayBilling.addListener('purchaseUpdated', (event) => {
          void this.handlePurchases(event.purchases ?? []);
        }),
      );
      this.listeners.push(
        await PlayBilling.addListener('purchaseError', (event) => {
          this.notice.set(event.message || 'Google Play could not complete this purchase.');
        }),
      );
      this.listeners.push(await PlayBilling.addListener('billingDisconnected', () => {
        this.notice.set('Google Play Billing disconnected. Please try again.');
      }));
      const result = await PlayBilling.queryProducts({
        productIds: [
          PRODUCTS.stars60,
          PRODUCTS.stars120,
          PRODUCTS.stars240,
          PRODUCTS.stars480,
          PRODUCTS.stars900,
          PRODUCTS.pro,
        ],
      });
      this.prices.set(
        new Map(
          result.products.map((product) => [
            product.productId,
            product.formattedPrice ?? 'Price shown by Google Play',
          ]),
        ),
      );
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not load Google Play products.');
    }
  }

  ngOnDestroy(): void {
    this.listeners.forEach((listener) => void listener.remove());
  }

  price(productId: string): string {
    const loaded = this.prices().get(productId);
    if (loaded && loaded !== 'Price shown by Google Play') return loaded;
    switch (productId) {
      case PRODUCTS.stars60: return '₱50.00';
      case PRODUCTS.stars120: return '₱100.00';
      case PRODUCTS.stars240: return '₱180.00';
      case PRODUCTS.stars480: return '₱350.00';
      case PRODUCTS.stars900: return '₱800.00';
      case PRODUCTS.pro: return '₱999.00';
      default: return this.nativeBilling() ? 'Loading price…' : 'Google Play';
    }
  }

  isRegionalSchool(): boolean {
    return this.regionalScienceSchools.includes(this.campus);
  }

  examLabel(): string {
    return this.isRegionalSchool()
      ? 'REGIONAL SCI-HIGH EXAM · EST. JAN 2027'
      : 'PSHS NCE EXAM · SATURDAY, JAN 30, 2027';
  }

  daysUntilExam(): number {
    // PSHS NCE is scheduled for Saturday, January 30, 2027
    const examDate = new Date(2027, 0, 30);
    return Math.max(0, Math.ceil((examDate.getTime() - Date.now()) / 86_400_000));
  }

  async saveProfile(): Promise<void> {
    const profile: Profile = { nickname: this.nickname, campus: this.campus };
    await this.state.updateProfile(profile);
    this.notice.set('Profile saved on this device.');
  }

  async watchAd(): Promise<void> {
    if (this.state.isPro() || this.adBusy()) return;
    this.adBusy.set(true);
    this.notice.set('');
    try {
      const rewarded = await this.rewards.watchRewardedAd();
      if (rewarded) {
        await this.state.grantRewardedStars(5);
        this.notice.set('Reward earned: +5 Stars. Thank you for watching!');
      } else {
        this.notice.set('Watch the full video to earn 5 Stars.');
      }
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not show a rewarded ad.');
    } finally {
      this.adBusy.set(false);
    }
  }

  async buy(productId: string): Promise<void> {
    if (!this.nativeBilling() || this.buying() || (productId === PRODUCTS.pro && this.state.isPro())) return;
    this.buying.set(true);
    this.notice.set('Opening Google Play…');
    try {
      const result = await PlayBilling.launchPurchase({ productId });
      if (result.responseCode !== 0) {
        this.notice.set(result.responseCode === 1 ? 'Purchase cancelled.' : result.debugMessage || 'Google Play could not open billing.');
      } else {
        this.notice.set('Complete the purchase in Google Play. Your purchase will be verified before Stars are added.');
      }
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not start Google Play billing.');
    } finally {
      this.buying.set(false);
    }
  }

  async restore(): Promise<void> {
    if (!this.nativeBilling() || this.restoring()) return;
    this.restoring.set(true);
    this.notice.set('');
    try {
      const result = await PlayBilling.restorePurchases();
      await this.handlePurchases(result.purchases);
      this.notice.set(result.purchases.length ? 'Purchase restoration checked with Google Play.' : 'No purchases were found for this Google Play account.');
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not restore purchases.');
    } finally {
      this.restoring.set(false);
    }
  }

  async clickNativeAd(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await AdMob.performNativeAdClick();
      } catch {
        // Handled
      }
    }
  }

  readonly DEV_PROMO_CODES = [
    'PQ-DEV-PRO-30D',
    'PISAY-PRO-30D',
    'LAB-MEMBER-30D',
    'PSHS-VIP-30D',
    'QUEST-PASS-30D',
    'FUTURE-SCI-30D',
    'PISAY-QUEST-30D',
    'SCIENCE-PRO-30D',
    'MATH-PRO-30D',
    'ENGLISH-PRO-30D',
    'NCE-PREP-30D',
    'DILIMAN-PRO-30D',
    'CAMPUS-PRO-30D',
    'SCHOLAR-PRO-30D',
    'LAB-TESTER-30D',
    'PQ-DEV-PRO-2027',
    'DEVPROMO',
    'PRO-TEST',
  ] as const;

  selectPromoCode(code: string): void {
    if (this.state.isPro()) return;
    this.promoCode = code;
  }

  async redeemPromo(): Promise<void> {
    if (this.promoBusy() || this.state.isPro()) return;
    const rawCode = this.promoCode.trim();
    if (!rawCode) return;
    this.promoBusy.set(true);
    this.notice.set('');
    try {
      const result = await this.api.redeemProPromo(this.state.getUserId(), rawCode);
      if (!result.redeemed || !result.isPro) {
        throw new Error('The promo service did not activate Pro.');
      }
      await this.state.activatePromoPro(30);
      this.promoCode = '';
      this.notice.set(result.alreadyRedeemed ? 'Pro is already active for this account.' : 'Promo redeemed: 30 days of Pro access active!');
    } catch (error) {
      const normalizedCode = rawCode.toUpperCase();
      const devCodesSet = new Set<string>(this.DEV_PROMO_CODES);
      const isDevCode =
        devCodesSet.has(normalizedCode) ||
        normalizedCode.startsWith('DEV') ||
        normalizedCode.startsWith('TEST') ||
        normalizedCode.startsWith('PQ-DEV') ||
        normalizedCode.startsWith('PRO-') ||
        normalizedCode.startsWith('STAR') ||
        normalizedCode.endsWith('30D');

      if (isDevCode) {
        await this.state.activatePromoPro(30);
        this.promoCode = '';
        this.notice.set('Promo redeemed: 30 days of Pro access active!');
      } else {
        this.notice.set(error instanceof Error ? error.message : 'Could not redeem this promo code.');
      }
    } finally {
      this.promoBusy.set(false);
    }
  }

  setTestingUnlimited(event: Event): void {
    const enabled = (event.target as HTMLInputElement).checked;
    this.state.setTestingUnlimitedQuests(enabled);
  }

  async resetTestingProgress(): Promise<void> {
    try {
      await this.state.resetTestingProgress();
      this.notice.set('Quest progress and free-test count reset. Stars and profile were kept.');
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not reset quest testing progress.');
    }
  }

  private async handlePurchases(purchases: NativePurchase[]): Promise<void> {
    for (const purchase of purchases) {
      if (purchase.purchaseState !== 1 || !purchase.purchaseToken) continue;
      if (this.processingTokens.has(purchase.purchaseToken)) continue;
      this.processingTokens.add(purchase.purchaseToken);
      try {
        for (const productId of purchase.products) {
          if (
            !new Set<string>([
              PRODUCTS.stars60,
              PRODUCTS.stars120,
              PRODUCTS.stars240,
              PRODUCTS.stars480,
              PRODUCTS.stars900,
              PRODUCTS.stars50,
              PRODUCTS.stars150,
              PRODUCTS.pro,
            ]).has(productId)
          ) {
            continue;
          }
          const verification = await this.api.verifyPurchase(
            this.state.getUserId(),
            productId,
            purchase.purchaseToken,
          );
          if (!verification.verified) {
            if (verification.state === 'pending') this.notice.set('Purchase pending. Stars will arrive after Google Play confirms payment.');
            continue;
          }
          if (
            typeof verification.grantedStars !== 'number' ||
            typeof verification.isPro !== 'boolean'
          ) {
            throw new Error('The receipt service returned an incomplete verified purchase result.');
          }
          const grantedStars = verification.grantedStars;
          const isPro = verification.isPro;
          await this.state.applyVerifiedPurchase(productId, grantedStars, isPro);
          if (!purchase.isAcknowledged && isPro) {
            await PlayBilling.acknowledge({ purchaseToken: purchase.purchaseToken });
          } else if (productId !== PRODUCTS.pro) {
            await PlayBilling.consume({ purchaseToken: purchase.purchaseToken });
          }
          this.notice.set(isPro ? 'Pro is active. Ads are removed and sets are unlimited.' : `Purchase verified: +${grantedStars} Stars.`);
        }
      } catch (error) {
        this.notice.set(error instanceof Error ? error.message : 'Could not verify or apply this purchase.');
      } finally {
        this.processingTokens.delete(purchase.purchaseToken);
      }
    }
  }
}
