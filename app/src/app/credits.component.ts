import { Component, OnDestroy, OnInit, inject, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Capacitor } from '@capacitor/core';
import { ApiService } from './api.service';
import { CoreStateService } from './core-state.service';
import { NativePurchase, PlayBilling, PRODUCTS } from './native-bridges';
import { Profile } from './models';
import { RewardsService } from './rewards.service';

@Component({
  selector: 'pq-credits',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page-head">
      <div><p class="eyebrow">YOUR CREDITS</p><h1>Your next quest starts here</h1><p class="muted">Manage your profile, Stars and ad-free upgrade.</p></div>
      <div class="pro-badge" [class.pro-active]="state.isPro()">{{ state.isPro() ? '✦ PRO MEMBER' : 'FREE PLAN' }}</div>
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
          <p class="muted small">Stars unlock one unique 20-question set each. Google Play shows the final price before you confirm.</p>
          <div class="product-list">
            <div class="product-row">
              <div class="product-icon">✦</div><div class="product-copy"><strong>50 Star pack</strong><span>2 full practice sets</span></div>
              <strong class="price">{{ price(PRODUCTS.stars50) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars50)">Buy</button>
            </div>
            <div class="product-row">
              <div class="product-icon">✦✦</div><div class="product-copy"><strong>150 Star pack</strong><span>7 full practice sets + 10 Stars</span></div>
              <strong class="price">{{ price(PRODUCTS.stars150) }}</strong>
              <button class="secondary-button buy-button" type="button" [disabled]="!nativeBilling() || buying()" (click)="buy(PRODUCTS.stars150)">Buy</button>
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

        <article class="card promo-card" data-testid="promo-card">
          <p class="eyebrow">PROMO CODE</p>
          <h2>Redeem Pro access</h2>
          <p class="muted small">Enter a promo code from PisayQuest Lab to activate Pro on this device.</p>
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
        <label for="campus">Target PSHS campus</label>
        <select id="campus" [(ngModel)]="campus" (change)="saveProfile()" data-testid="campus-select">
          <option value="">Choose a campus</option>
          @for (option of campuses; track option) { <option [value]="option">{{ option }}</option> }
        </select>
        <div class="countdown-card"><span>🗓</span><div><small>PSHS NCE · JANUARY 2027</small><strong>{{ daysUntilExam() }} <span>days to go</span></strong></div></div>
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
  readonly campuses = [
    'Main Campus (Diliman)',
    'Ilocos Region Campus',
    'Cagayan Valley Campus',
    'Central Luzon Campus',
    'CALABARZON Region Campus',
    'Bicol Region Campus',
    'Western Visayas Campus',
    'Central Visayas Campus',
    'Eastern Visayas Campus',
    'Central Mindanao Campus',
    'Southern Mindanao Campus',
    'SOCCSKSARGEN Region Campus',
    'Caraga Region Campus',
    'Cordillera Administrative Region Campus',
  ];
  nickname = this.state.profile().nickname;
  campus = this.state.profile().campus;
  promoCode = '';
  private readonly listeners: Array<{ remove(): Promise<void> }> = [];
  private readonly processingTokens = new Set<string>();

  async ngOnInit(): Promise<void> {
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
        productIds: [PRODUCTS.stars50, PRODUCTS.stars150, PRODUCTS.pro],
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
    return this.prices().get(productId) ?? (this.nativeBilling() ? 'Loading price…' : 'Google Play');
  }

  daysUntilExam(): number {
    const examWindow = new Date(2027, 0, 1);
    return Math.max(0, Math.ceil((examWindow.getTime() - Date.now()) / 86_400_000));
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

  async redeemPromo(): Promise<void> {
    if (this.promoBusy() || this.state.isPro()) return;
    this.promoBusy.set(true);
    this.notice.set('');
    try {
      const result = await this.api.redeemProPromo(this.state.getUserId(), this.promoCode.trim());
      if (!result.redeemed || !result.isPro) {
        throw new Error('The promo service did not activate Pro.');
      }
      await this.state.activatePromoPro();
      this.promoCode = '';
      this.notice.set(result.alreadyRedeemed ? 'Pro is already active for this account.' : 'Promo redeemed: Pro is active.');
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'Could not redeem this promo code.');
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
          if (!new Set<string>([PRODUCTS.stars50, PRODUCTS.stars150, PRODUCTS.pro]).has(productId)) continue;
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
