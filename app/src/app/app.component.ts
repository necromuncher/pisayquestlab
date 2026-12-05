import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { AdMob } from './native-bridges';
import { BackgroundNetworkComponent } from './background-network.component';
import { CoreStateService } from './core-state.service';
import { CreditsComponent } from './credits.component';
import { LabComponent } from './lab.component';
import { QuestComponent } from './quest.component';
import { Tab } from './models';

@Component({
  selector: 'pq-root',
  standalone: true,
  imports: [BackgroundNetworkComponent, QuestComponent, LabComponent, CreditsComponent],
  template: `
    <div class="app-shell">
      <pq-background-network />
      <header class="topbar">
        <a class="brand" href="#" (click)="navigate('quest', $event)" aria-label="PisayQuest Lab home">
          <span class="brand-mark" data-testid="brand-logo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 3h6"/>
              <path d="M10 9h4"/>
              <path d="M10 3v6l-4.5 8.5A2 2 0 0 0 7.2 20h9.6a2 2 0 0 0 1.7-2.5L14 9V3"/>
              <circle cx="12" cy="15" r="1.5" fill="currentColor"/>
            </svg>
          </span>
          <span class="brand-name">PisayQuest <b>Lab</b><small>PSHS NCE Practice Laboratory</small></span>
        </a>
        <div class="topbar-right">
          @if (state.isPro()) { <span class="pro-top-pill">✦ PRO</span> }
          <button class="top-stars" type="button" aria-label="Open credits" (click)="navigate('credits')">★ {{ state.stars() }}</button>
          <div class="avatar">{{ state.profile().nickname.charAt(0).toUpperCase() }}</div>
        </div>
      </header>

      <main class="main-content">
        @if (state.error()) {
          <div class="global-error" role="alert">
            <span>{{ state.error() }}</span>
            <button type="button" aria-label="Dismiss error" (click)="state.clearError()">×</button>
          </div>
        }
        @if (!state.ready()) {
          <section class="loading-state"><div class="loader"></div><p>Opening your learning lab…</p></section>
        } @else {
          @switch (tab()) {
            @case ('quest') { <pq-quest (goCredits)="navigate('credits')" (goLab)="navigate('lab')" /> }
            @case ('lab') { <pq-lab (goCredits)="navigate('credits')" /> }
            @case ('credits') { <pq-credits /> }
          }
        }
      </main>

      <nav class="bottom-nav" aria-label="Main navigation">
        <button type="button" data-testid="tab-quest" [class.active]="tab() === 'quest'" [attr.aria-current]="tab() === 'quest' ? 'page' : null" (click)="navigate('quest')">
          <span class="nav-icon">⌂</span><span>Quest</span>
        </button>
        <button type="button" data-testid="tab-lab" [class.active]="tab() === 'lab'" [attr.aria-current]="tab() === 'lab' ? 'page' : null" (click)="navigate('lab')">
          <span class="nav-icon">▥</span><span>Lab</span>
        </button>
        <button type="button" data-testid="tab-credits" [class.active]="tab() === 'credits'" [attr.aria-current]="tab() === 'credits' ? 'page' : null" (click)="navigate('credits')">
          <span class="nav-icon">★</span><span>Credits</span>
        </button>
      </nav>
    </div>
  `,
})
export class AppComponent implements OnInit {
  readonly state = inject(CoreStateService);
  readonly tab = signal<Tab>('quest');

  constructor() {
    effect(() => {
      if (!this.state.ready() || !Capacitor.isNativePlatform()) return;
      if (this.state.isPro()) {
        void AdMob.hideBanner().catch((error: unknown) =>
          console.error('Could not remove the AdMob banner for Pro.', error),
        );
      } else {
        void AdMob.showBanner({ bottomOffsetDp: 72 }).catch((error: unknown) =>
          console.error('Could not show the AdMob banner.', error),
        );
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await this.state.initialize();
  }

  navigate(tab: Tab, event?: Event): void {
    event?.preventDefault();
    if (tab === 'quest') void this.state.leaveSet();
    this.tab.set(tab);
  }
}
