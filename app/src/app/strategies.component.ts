import { Component, EventEmitter, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CoreStateService } from './core-state.service';

export interface StrategyChecklist {
  id: number;
  number: string;
  title: string;
  items: Array<{ headline: string; detail: string }>;
}

export const STRATEGY_CHECKLISTS: StrategyChecklist[] = [
  {
    id: 1,
    number: '01',
    title: '1. Preparation for taking the NCE',
    items: [
      {
        headline: 'Study Plan',
        detail: 'Organize your study by creating a plan. Understand the main concepts of the subjects covered.',
      },
      {
        headline: 'Study Time',
        detail: 'Allocate sufficient time for each subject. Avoid the urge to stay up late or cram the night before the examination.',
      },
    ],
  },
  {
    id: 2,
    number: '02',
    title: '2. Practice Answering Test Questions',
    items: [
      {
        headline: 'Question Analysis',
        detail: 'Read the questions carefully before providing an answer. Understanding the question structure and considering the expected type of answer can be helpful.',
      },
      {
        headline: 'Matching Concepts',
        detail: 'Whenever possible, align each answer with their relevance on the primary idea of the corresponding subject.',
      },
    ],
  },
  {
    id: 3,
    number: '03',
    title: '3. Test Research',
    items: [
      {
        headline: 'Understanding Test Type',
        detail: 'Identify the specific test format, whether it will be multiple-choice, true or false, essay, etc. Familiarize yourself with the test structures to enhance your comfort level during the examination.',
      },
      {
        headline: 'Practice with Sample Questions',
        detail: 'Engage with this reviewer to be familiar to the test style.',
      },
    ],
  },
  {
    id: 4,
    number: '04',
    title: '4. Time Tactics',
    items: [
      {
        headline: 'Time Management',
        detail: 'Know the allocated time for each part of the test. Avoid rushing and ensure ample time for every question or section.',
      },
      {
        headline: 'Start with the Easy Parts',
        detail: 'To maximize time utilization, begin by tackling questions that you find easier. This minimizes the risk of spending excessive time on more challenging sections.',
      },
    ],
  },
  {
    id: 5,
    number: '05',
    title: '5. Focus on the Details',
    items: [
      {
        headline: 'Read Carefully',
        detail: 'Scrutinize questions thoroughly and respond accurately. Ensure a clear understanding of each question before providing your answer.',
      },
      {
        headline: 'Proofreading',
        detail: 'If time permits, dedicate a moment to review and verify your answers before submission.',
      },
    ],
  },
  {
    id: 6,
    number: '06',
    title: '6. Stay Calm and Confident',
    items: [
      {
        headline: 'Breathing',
        detail: 'When you feel too nervous, take deep breaths to stay calm.',
      },
      {
        headline: 'Positive Outlook',
        detail: 'Avoid succumbing to negative thoughts. Believe in yourself and in your preparation.',
      },
    ],
  },
];

@Component({
  selector: 'pq-strategies',
  standalone: true,
  template: `
    <div class="strategies-page">
      <header class="page-head strategies-head">
        <div>
          <button class="text-button back-link" type="button" data-testid="back-to-lab" (click)="goLab.emit()">← Back to Lab</button>
          <p class="eyebrow">EXAM PREPARATION GUIDE</p>
          <h1>TEST-TAKING SKILLS STRATEGIES</h1>
          <p class="muted">Having effective skills is essential to improve your examination performance and achieve good results.</p>
        </div>
      </header>

      <section class="flask-hero-section" data-testid="flask-hero">
        <div class="flask-container">
          <svg class="lab-flask-svg" viewBox="0 0 200 240" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="flaskLiquidGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="#044e3a" />
                <stop offset="40%" stop-color="#059669" />
                <stop offset="75%" stop-color="#10b981" />
                <stop offset="100%" stop-color="#6ee7b7" />
              </linearGradient>
              <linearGradient id="flaskGlowGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#a7f3d0" stop-opacity="0.4" />
                <stop offset="100%" stop-color="#059669" stop-opacity="0.1" />
              </linearGradient>
              <clipPath id="flaskBodyClip">
                <path d="M85 30 H115 V85 L175 195 A20 20 0 0 1 158 225 H42 A20 20 0 0 1 25 195 L85 85 Z" />
              </clipPath>
            </defs>

            <!-- Flask Outer Glass Base Shadow -->
            <ellipse cx="100" cy="228" rx="70" ry="8" fill="#000000" fill-opacity="0.08" />

            <!-- Liquid Fill inside Flask -->
            <g clip-path="url(#flaskBodyClip)">
              @if (fillPercentage() > 0) {
                <rect
                  x="15"
                  [attr.y]="liquidY()"
                  width="170"
                  [attr.height]="liquidHeight()"
                  fill="url(#flaskLiquidGrad)"
                  class="liquid-rect"
                />
                <!-- Liquid Surface Wave Line -->
                <ellipse
                  cx="100"
                  [attr.cy]="liquidY()"
                  [attr.rx]="liquidSurfaceWidth()"
                  ry="5"
                  fill="#a7f3d0"
                  fill-opacity="0.75"
                />
                <!-- Rising Chemical Bubbles -->
                <g class="rising-bubbles">
                  <circle cx="85" [attr.cy]="liquidY() + 20" r="3" fill="#ffffff" opacity="0.8" class="bubble b1" />
                  <circle cx="115" [attr.cy]="liquidY() + 40" r="4.5" fill="#ffffff" opacity="0.7" class="bubble b2" />
                  <circle cx="98" [attr.cy]="liquidY() + 10" r="2.5" fill="#ffffff" opacity="0.9" class="bubble b3" />
                  <circle cx="70" [attr.cy]="liquidY() + 50" r="3.5" fill="#ffffff" opacity="0.65" class="bubble b4" />
                  <circle cx="130" [attr.cy]="liquidY() + 35" r="4" fill="#ffffff" opacity="0.75" class="bubble b5" />
                  @if (isComplete()) {
                    <circle cx="100" cy="60" r="5" fill="#a7f3d0" class="bubble b-top1" />
                    <circle cx="90" cy="35" r="4" fill="#6ee7b7" class="bubble b-top2" />
                    <circle cx="110" cy="20" r="6" fill="#34d399" class="bubble b-top3" />
                  }
                </g>
              }
            </g>

            <!-- Glass Flask Outline & Highlights -->
            <path
              d="M85 30 H115 V85 L175 195 A20 20 0 0 1 158 225 H42 A20 20 0 0 1 25 195 L85 85 Z"
              fill="url(#flaskGlowGrad)"
              stroke="#0e7490"
              stroke-width="4.5"
              stroke-linejoin="round"
            />

            <!-- Top Flask Lip / Neck Ring -->
            <rect x="78" y="24" width="44" height="8" rx="4" fill="#e0f2fe" stroke="#0e7490" stroke-width="3" />

            <!-- Glass Reflection Highlight Line -->
            <path d="M48 200 L93 115 V88" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" opacity="0.55" />
          </svg>
        </div>

        <div class="flask-status-card">
          <div class="flask-status-header">
            <span class="flask-pill" [class.complete-pill]="isComplete()">
              {{ isComplete() ? '✓ 100% COMPLETED' : fillPercentage() + '% FILLED (' + completedCount() + '/6 CHECKED)' }}
            </span>
            <span class="flask-step-count">Card {{ activeStep() + 1 }} of 6</span>
          </div>
          <div class="flask-progress-bar">
            <span [style.width.%]="fillPercentage()" [class.complete-bar]="isComplete()"></span>
          </div>
          <p class="flask-status-msg">
            @if (isComplete()) {
              <strong>Flask Fully Filled! 🎉</strong> You have checked off all 6 test-taking strategies. You are fully prepared for the NCE!
            } @else {
              Check the completion box on each of the 6 cards below to pour chemical strategies into the flask! ({{ completedCount() }} of 6 checked)
            }
          </p>
        </div>
      </section>

      <section
        class="slider-section"
        data-testid="checklist-slider"
        (touchstart)="onTouchStart($event)"
        (touchend)="onTouchEnd($event)"
      >
        <div class="slider-controls-top">
          <button
            class="slider-arrow prev-arrow"
            type="button"
            [disabled]="activeStep() === 0"
            aria-label="Previous checklist card"
            data-testid="prev-checklist"
            (click)="prevStep()"
          >◀</button>

          <div class="slider-dots" role="tablist" aria-label="Checklist card indicators">
            @for (checklist of checklists; track checklist.id; let i = $index) {
              <button
                type="button"
                class="slider-dot"
                [class.active]="activeStep() === i"
                [class.visited]="isStrategyCompleted(checklist.id)"
                [attr.aria-label]="'Go to card ' + (i + 1)"
                [attr.data-testid]="'dot-' + i"
                (click)="goToStep(i)"
              ></button>
            }
          </div>

          <button
            class="slider-arrow next-arrow"
            type="button"
            [disabled]="activeStep() === checklists.length - 1"
            aria-label="Next checklist card"
            data-testid="next-checklist"
            (click)="nextStep()"
          >▶</button>
        </div>

        <div class="slider-card-viewport">
          <article class="card checklist-card" data-testid="active-checklist-card">
            <header class="checklist-card-header">
              <div class="checklist-card-top-row">
                <span class="checklist-num-badge">CHECKLIST {{ currentCard().number }} / 06</span>
                <label
                  class="checklist-checkbox-toggle"
                  [class.checked]="isCurrentCompleted()"
                  [attr.data-testid]="'checklist-toggle-' + currentCard().id"
                >
                  <input
                    type="checkbox"
                    [checked]="isCurrentCompleted()"
                    (change)="toggleCurrentCompleted()"
                  />
                  <span class="checkbox-box">{{ isCurrentCompleted() ? '✓' : '' }}</span>
                  <span class="checkbox-label-text">{{ isCurrentCompleted() ? 'Completed' : 'Mark as Completed' }}</span>
                </label>
              </div>
              <h2>{{ currentCard().title }}</h2>
            </header>

            <div class="checklist-items">
              @for (item of currentCard().items; track item.headline) {
                <div class="checklist-item-row" [class.item-completed]="isCurrentCompleted()">
                  <span class="item-check-icon">{{ isCurrentCompleted() ? '✓' : '•' }}</span>
                  <div>
                    <strong>{{ item.headline }}</strong>
                    <p>{{ item.detail }}</p>
                  </div>
                </div>
              }
            </div>
          </article>
        </div>
      </section>

      <footer class="strategies-footer-section">
        <p>By using these strategies, you can improve your test-taking abilities and ensure good results.</p>
        <strong class="good-luck-banner">Good luck! 🍀</strong>
      </footer>
    </div>
  `,
})
export class StrategiesComponent implements OnInit {
  @Output() readonly goLab = new EventEmitter<void>();
  readonly state = inject(CoreStateService);

  readonly checklists = STRATEGY_CHECKLISTS;
  readonly activeStep = signal(0);

  private touchStartX = 0;

  readonly currentCard = computed(() => this.checklists[this.activeStep()]);
  readonly completedCount = computed(() => this.state.completedStrategies().length);
  readonly isCurrentCompleted = computed(() => this.state.completedStrategies().includes(this.currentCard().id));

  readonly fillPercentage = computed(() => {
    return Math.min(100, Math.round((this.completedCount() / this.checklists.length) * 100));
  });

  readonly isComplete = computed(() => this.completedCount() >= this.checklists.length);

  async ngOnInit(): Promise<void> {
    await this.state.markStrategiesOpened();
  }

  isStrategyCompleted(id: number): boolean {
    return this.state.completedStrategies().includes(id);
  }

  toggleCurrentCompleted(): void {
    void this.state.toggleStrategyCompleted(this.currentCard().id);
  }

  // SVG liquid geometry calculations:
  // Liquid Y ranges from 220 (empty at bottom) down to 75 (fully filled near top neck)
  readonly liquidY = computed(() => {
    const percent = this.fillPercentage();
    if (percent === 0) return 220;
    const startY = 210;
    const endY = 75;
    return startY - ((startY - endY) * percent) / 100;
  });

  readonly liquidHeight = computed(() => {
    const y = this.liquidY();
    return Math.max(0, 225 - y);
  });

  readonly liquidSurfaceWidth = computed(() => {
    const percent = this.fillPercentage();
    return Math.max(16, 65 - (45 * percent) / 100);
  });

  goToStep(index: number): void {
    if (index < 0 || index >= this.checklists.length) return;
    this.activeStep.set(index);
  }

  nextStep(): void {
    if (this.activeStep() < this.checklists.length - 1) {
      this.goToStep(this.activeStep() + 1);
    }
  }

  prevStep(): void {
    if (this.activeStep() > 0) {
      this.goToStep(this.activeStep() - 1);
    }
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0]?.clientX ?? 0;
  }

  onTouchEnd(event: TouchEvent): void {
    const touchEndX = event.changedTouches[0]?.clientX ?? 0;
    const diffX = this.touchStartX - touchEndX;
    if (Math.abs(diffX) > 40) {
      if (diffX > 0) {
        this.nextStep(); // Swiped left -> Next
      } else {
        this.prevStep(); // Swiped right -> Prev
      }
    }
  }
}
