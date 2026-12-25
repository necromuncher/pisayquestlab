import { Component, EventEmitter, computed, inject, Output, signal } from '@angular/core';
import { ApiService, DeepAnalysis } from './api.service';
import { CoreStateService } from './core-state.service';
import { SUBJECTS, Subject } from './models';

type ShareAspect = 'post' | 'story';
type ShareTheme = 'dark' | 'light';

@Component({
  selector: 'pq-lab',
  standalone: true,
  template: `
    <section class="page-head">
      <div>
        <p class="eyebrow">YOUR LEARNING LAB</p>
        <h1>Progress you can build on</h1>
        <p class="muted">Every practice set helps reveal what to focus on next.</p>
      </div>
      <div class="page-head-cards">
        <div class="readiness-card" data-testid="readiness-card">
          <div class="card-left">
            <span class="readiness-ring">{{ readiness() }}%</span>
            <span><strong>Readiness</strong><small>January 2027 NCE</small></span>
          </div>
          <span class="card-tag-indicator" [class]="'tag-' + readinessStatus().level" data-testid="readiness-tag">
            {{ readinessStatus().text }}
          </span>
        </div>

        <div
          class="readiness-card strategies-card"
          role="button"
          tabindex="0"
          aria-label="View Test-Taking Skills Strategies"
          data-testid="strategies-card"
          (click)="goStrategies.emit()"
          (keydown.enter)="goStrategies.emit()"
          (keydown.space)="goStrategies.emit()"
        >
          <div class="card-left">
            <span class="readiness-ring strategies-ring">💡</span>
            <span><strong>Test-Taking</strong><small>Skills Strategies</small></span>
          </div>
          <span class="card-tag-indicator" [class]="'tag-' + strategiesStatus()" data-testid="strategies-tag">
            @switch (strategiesStatus()) {
              @case ('unread') { Unread }
              @case ('not-finished') { Not Finished }
              @case ('completed') { ✓ Completed }
            }
          </span>
        </div>
      </div>
    </section>

    <div class="lab-summary-grid">
      <article class="card summary-stat"><span class="stat-icon cyan">✓</span><strong>{{ state.masteryCount() }}</strong><span>correct answers</span></article>
      <article class="card summary-stat"><span class="stat-icon green">◎</span><strong>{{ state.accuracy() }}%</strong><span>overall accuracy</span></article>
      <article class="card summary-stat"><span class="stat-icon amber">▤</span><strong>{{ state.completedSets().length }}</strong><span>sets completed</span></article>
    </div>

    <section class="section-heading">
      <div><p class="eyebrow">SUBJECT BREAKDOWN</p><h2>Three skills. One goal.</h2></div>
      <span class="muted small">Updated after every completed set</span>
    </section>
    <div class="lab-graphs">
      @for (subject of subjects; track subject.id) {
        <article class="card graph-card" [attr.data-testid]="'subject-graph-' + subject.id">
          <div class="graph-title">
            <div class="subject-icon compact" [attr.data-subject]="subject.id">{{ subject.icon }}</div>
            <div><h3>{{ subject.title }}</h3><span class="muted small">{{ questionCount(subject.id) }} answered</span></div>
            <strong class="graph-percent">{{ accuracy(subject.id) }}%</strong>
          </div>
          <div class="chart-bars" role="img" [attr.aria-label]="chartLabel(subject.id)">
            <div class="chart-correct" [style.width.%]="accuracy(subject.id)"></div>
            <div class="chart-incorrect" [style.width.%]="100 - accuracy(subject.id)"></div>
          </div>
          <div class="chart-legend">
            <span><i class="legend-dot correct-dot"></i>Correct {{ accuracy(subject.id) }}%</span>
            <span><i class="legend-dot wrong-dot"></i>To review {{ 100 - accuracy(subject.id) }}%</span>
          </div>
          <div class="trend-heading"><span>SET ACCURACY TREND</span><span>{{ completedFor(subject.id).length }} sets</span></div>
          @if (completedFor(subject.id).length) {
            <div class="trend-chart" role="img" [attr.aria-label]="trendLabel(subject.id)">
              @for (set of completedFor(subject.id).slice(-8); track set.id; let i = $index) {
                <div class="trend-column" [title]="'Set ' + (i + 1) + ': ' + setAccuracy(set) + '%'">
                  <span class="trend-value">{{ setAccuracy(set) }}%</span>
                  <div class="trend-track"><i [style.height.%]="setAccuracy(set)"></i></div>
                  <small>{{ i + 1 }}</small>
                </div>
              }
            </div>
          } @else {
            <p class="empty-trend">Complete a 20-item set to start your trend.</p>
          }
          <button
            type="button"
            class="share-open-button"
            [attr.data-testid]="'share-progress-' + subject.id"
            (click)="openShareComposer(subject.id)"
          >↗ Share {{ subject.title }} progress</button>
        </article>
      }
    </div>
    @if (shareSubject(); as subject) {
      <div class="share-composer-backdrop" role="presentation" (click)="closeShareComposer()">
        <section
          class="share-composer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-composer-title"
          data-testid="share-composer"
          (click)="$event.stopPropagation()"
        >
          <header class="share-composer-header">
            <div>
              <p class="eyebrow">SHARE WITH FAMILY AND FRIENDS</p>
              <h2 id="share-composer-title">{{ subjectTitle(subject) }} progress</h2>
            </div>
            <button class="share-close" type="button" aria-label="Close share composer" data-testid="close-share-composer" (click)="closeShareComposer()">×</button>
          </header>
          <div class="share-composer-controls">
            <div class="share-choice-group" aria-label="Card layout">
              <button type="button" [class.selected]="shareAspect() === 'post'" data-testid="share-layout-post" (click)="setShareAspect('post')">Social Post (4:5)</button>
              <button type="button" [class.selected]="shareAspect() === 'story'" data-testid="share-layout-story" (click)="setShareAspect('story')">Story / Vertical (9:16)</button>
            </div>
            <div class="share-choice-group share-theme-group" aria-label="Card theme">
              <button type="button" [class.selected]="shareTheme() === 'dark'" data-testid="share-theme-dark" (click)="setShareTheme('dark')">Dark</button>
              <button type="button" [class.selected]="shareTheme() === 'light'" data-testid="share-theme-light" (click)="setShareTheme('light')">Light</button>
            </div>
          </div>
          <div class="share-preview-frame" [class.story-preview]="shareAspect() === 'story'">
            @if (shareImageUrl()) {
              <img [src]="shareImageUrl()" alt="Generated PisayQuest Lab subject progress card" data-testid="share-card-preview" />
            } @else {
              <div class="share-preview-loading" role="status">{{ shareImageBusy() ? 'Creating your progress card…' : 'Preparing your progress card…' }}</div>
            }
          </div>
          @if (shareNotices()[subject]; as notice) {
            <p class="share-notice" role="status" data-testid="share-notice">{{ notice }}</p>
          }
          <nav class="share-destinations" aria-label="Share progress card">
            <button type="button" class="share-destination facebook" data-testid="share-facebook" (click)="shareToSocial('facebook')"><span>f</span>Facebook</button>
            <button type="button" class="share-destination instagram" data-testid="share-instagram" (click)="saveForInstagram(subject)"><span>◎</span>Instagram</button>
            <button type="button" class="share-destination x-social" data-testid="share-x" (click)="shareToSocial('x')"><span>𝕏</span>X</button>
            <button type="button" class="share-destination more-social" data-testid="share-more" (click)="shareProgress(subject)"><span>↗</span>More apps</button>
          </nav>
          <button class="share-download-button" type="button" [disabled]="shareImageBusy() || !shareImageUrl()" data-testid="download-share-card" (click)="downloadShareCard(subject)">
            {{ shareImageBusy() ? 'Creating image…' : 'Save image' }}
          </button>
        </section>
      </div>
    }

    <section class="deep-search-card">
      <div class="deep-icon">⌕</div>
      <div class="deep-copy">
        <p class="eyebrow">DEEP-SEARCH DIAGNOSTIC</p>
        <h2>Celebrate wins. Find your next step.</h2>
        <p>Complete one subject quest to unlock a personal progress analysis. You can analyze again as you grow.</p>
      </div>
      <button class="primary-button" type="button" [disabled]="loading() || !state.completedSets().length" (click)="analyze()">
        {{ loading() ? 'Analyzing…' : 'Analyze my progress' }}
      </button>
    </section>
    @if (!state.completedSets().length) {
      <p class="analysis-hint" data-testid="analysis-unavailable">Complete any one 20-item subject quest to get your first analysis.</p>
    }
    @if (analysisError()) {
      <p class="inline-error" role="alert">{{ analysisError() }}</p>
    }
    @if (analysis(); as result) {
      <section class="recommendations" data-testid="lab-recommendations">
        <article class="analysis-summary card" data-testid="analysis-summary">
          <p class="eyebrow">YOUR PROGRESS, SO FAR</p>
          @if (aboveAverage() && allSubjectsCompleted()) {
            <h2>Outstanding work — you’re ready to take on the PSHS NCE ahead!</h2>
            <p>Your average accuracy is {{ state.accuracy() }}%, above the 70% practice benchmark across all three subjects. This is a strong practice result—keep reviewing and building on it.</p>
          } @else if (aboveAverage()) {
            <h2>Excellent progress — your results are above the practice benchmark!</h2>
            <p>Your current average accuracy is {{ state.accuracy() }}%, at or above the 70% practice benchmark. Complete the remaining subject quests for a fuller readiness picture.</p>
          } @else {
            <h2>Every completed quest is progress worth celebrating.</h2>
            <p>Your average is {{ state.accuracy() }}% across {{ state.completedSets().length }} completed {{ state.completedSets().length === 1 ? 'quest' : 'quests' }} and {{ answeredQuestionCount() }} answers. This is a starting point, not a limit—use the focus tips below to improve one skill at a time.</p>
          }
          <p class="analysis-coverage" data-testid="analysis-coverage">
            Average includes every answer across {{ state.completedSets().length }} completed {{ state.completedSets().length === 1 ? 'quest' : 'quests' }}, including additional quests.
          </p>
          <div class="analysis-highlights">
            @for (subject of subjects; track subject.id) {
              @if (completedFor(subject.id).length && accuracy(subject.id) >= 70) {
                <span class="analysis-highlight positive" [attr.data-testid]="'positive-' + subject.id">
                  ✓ {{ subject.title }} {{ accuracy(subject.id) }}% — strong work
                </span>
              } @else if (completedFor(subject.id).length) {
                <span class="analysis-highlight growth" [attr.data-testid]="'growth-' + subject.id">
                  ↑ {{ subject.title }} {{ accuracy(subject.id) }}% — room to grow
                </span>
              }
            }
          </div>
          @if (unfinishedSubjects().length) {
            <p class="unfinished-quest" data-testid="unfinished-quest">
              <strong>Keep your momentum:</strong> complete {{ unfinishedSubjectNames() }} quest{{ unfinishedSubjects().length === 1 ? '' : 's' }} to explore those subjects and make your next analysis more complete.
            </p>
          } @else {
            <p class="unfinished-quest" data-testid="unfinished-quest">
              <strong>All three subjects explored!</strong> Keep completing additional quests; every new result will be included in your average and next analysis.
            </p>
          }
        </article>
        <section class="analysis-subject-breakdown" data-testid="analysis-subject-breakdown">
          <div class="section-heading">
            <div><p class="eyebrow">COMPLETE RESULTS</p><h2>Every subject, every completed quest</h2></div>
            <span class="muted small">{{ answeredQuestionCount() }} answers counted</span>
          </div>
          <div class="analysis-subject-grid">
            @for (subject of subjects; track subject.id) {
              @if (completedFor(subject.id).length) {
                <article class="card analysis-subject-card" [attr.data-testid]="'analysis-subject-' + subject.id">
                  <div class="analysis-subject-title"><h3>{{ subject.title }}</h3><strong>{{ accuracy(subject.id) }}%</strong></div>
                  <p>{{ correctCount(subject.id) }} correct out of {{ questionCount(subject.id) }} answers</p>
                  <small>{{ completedFor(subject.id).length }} completed {{ completedFor(subject.id).length === 1 ? 'quest' : 'quests' }} included</small>
                </article>
              }
            }
          </div>
        </section>
        <div class="section-heading">
          <div><p class="eyebrow">YOUR FOCUS AREAS</p><h2>{{ result.focusAreas.length ? 'Recommended practice' : 'Strong work across your topics' }}</h2></div>
          <span class="pill">{{ result.focusAreas.length }} topics to focus</span>
        </div>
        @if (result.focusAreas.length) {
          <div class="recommendation-grid">
            @for (focus of result.focusAreas; track focus.subject + focus.topic) {
              <article class="card recommendation-card">
                <div class="recommendation-top"><span class="pill">{{ subjectTitle(focus.subject) }}</span><strong class="focus-percent">{{ focus.accuracy }}%</strong></div>
                <h3>{{ focus.topic }}</h3>
                <p>{{ focus.practiceDrill }}</p>
              </article>
            }
          </div>
        }
        <aside class="pacing-tip"><span>⏱</span><p><strong>NCE pacing tip</strong>{{ result.pacingTip }}</p></aside>
      </section>
    }

    <section class="danger-zone" aria-labelledby="reset-progress-heading" data-testid="reset-progress-section">
      <div>
        <p class="eyebrow">START FRESH</p>
        <h2 id="reset-progress-heading">Reset learning progress</h2>
        @if (state.isPro()) {
          <p>Clear completed sets, subject free-set usage, and Lab analytics. Your Star balance, Pro access, and profile will stay unchanged. Pro includes unlimited resets.</p>
        } @else if (state.progressResetUsed()) {
          <p data-testid="reset-limit-notice">Your one free progress reset has been used. Upgrade to Pro for unlimited resets. Your Star balance, Pro access, and profile are never affected.</p>
        } @else {
          <p>Clear completed sets, subject free-set usage, and Lab analytics once. Your Star balance, Pro access, and profile will stay unchanged.</p>
        }
      </div>
      @if (!state.isPro() && state.progressResetUsed()) {
        <div class="reset-limit-actions">
          <button class="danger-button" type="button" disabled data-testid="reset-progress">Reset already used</button>
          <button class="primary-button" type="button" data-testid="upgrade-pro-from-reset" (click)="goCredits.emit()">Upgrade to Pro</button>
        </div>
      } @else if (!resetConfirmation()) {
        <button class="danger-button" type="button" data-testid="reset-progress" (click)="resetConfirmation.set(true)">
          {{ state.isPro() ? 'Reset Progress' : 'Use free reset' }}
        </button>
      } @else {
        <div class="danger-confirmation" role="group" aria-label="Confirm progress reset">
          <strong>This will erase your saved practice history.</strong>
          <div>
            <button class="danger-button" type="button" [disabled]="resetBusy()" data-testid="confirm-reset-progress" (click)="resetProgress()">
              {{ resetBusy() ? 'Resetting…' : 'Yes, reset progress' }}
            </button>
            <button class="secondary-button" type="button" [disabled]="resetBusy()" data-testid="cancel-reset-progress" (click)="resetConfirmation.set(false)">
              Keep my progress
            </button>
          </div>
        </div>
      }
    </section>
    @if (resetNotice()) {
      <p class="reset-notice" role="status" data-testid="reset-progress-notice">{{ resetNotice() }}</p>
    }
  `,
})
export class LabComponent {
  @Output() readonly goCredits = new EventEmitter<void>();
  @Output() readonly goStrategies = new EventEmitter<void>();
  readonly state = inject(CoreStateService);
  private readonly api = inject(ApiService);
  readonly subjects = SUBJECTS;
  readonly loading = signal(false);
  readonly analysis = signal<DeepAnalysis | null>(null);
  readonly analysisError = signal('');
  readonly resetConfirmation = signal(false);
  readonly resetBusy = signal(false);
  readonly resetNotice = signal('');
  readonly shareNotices = signal<Partial<Record<Subject, string>>>({});
  readonly shareSubject = signal<Subject | null>(null);
  readonly shareAspect = signal<ShareAspect>('post');
  readonly shareTheme = signal<ShareTheme>('light');
  readonly shareImageUrl = signal('');
  readonly shareImageBusy = signal(false);

  readonly readinessStatus = computed<{ text: string; level: 'not-started' | 'needs-improvement' | 'in-progress' | 'looks-good' }>(() => {
    const score = this.readiness();
    const completedCount = this.state.completedSets().length;
    if (completedCount === 0 || score === 0) {
      return { text: 'Not Started', level: 'not-started' };
    }
    if (score < 50) {
      return { text: 'Needs Improvement', level: 'needs-improvement' };
    }
    if (score < 80) {
      return { text: 'In Progress', level: 'in-progress' };
    }
    return { text: 'Looks Good!', level: 'looks-good' };
  });

  readonly strategiesStatus = computed<'unread' | 'not-finished' | 'completed'>(() => {
    const opened = this.state.hasOpenedStrategies();
    const completed = this.state.completedStrategies();
    if (!opened && completed.length === 0) return 'unread';
    if (completed.length >= 6) return 'completed';
    return 'not-finished';
  });

  completedFor(subject: Subject) {
    return this.state.completedSets().filter((set) => set.subject === subject);
  }

  questionCount(subject: Subject): number {
    return this.completedFor(subject).reduce((count, set) => count + set.answered.filter(Boolean).length, 0);
  }

  correctCount(subject: Subject): number {
    return this.completedFor(subject).reduce((count, set) => count + set.correct.filter(Boolean).length, 0);
  }

  incorrectCount(subject: Subject): number {
    return this.questionCount(subject) - this.correctCount(subject);
  }

  accuracy(subject: Subject): number {
    const sets = this.completedFor(subject);
    const total = sets.reduce((sum, set) => sum + set.answered.filter(Boolean).length, 0);
    const correct = sets.reduce((sum, set) => sum + set.correct.filter(Boolean).length, 0);
    return total ? Math.round((correct / total) * 100) : 0;
  }

  setAccuracy(set: { correct: boolean[] }): number {
    return set.correct.length ? Math.round((set.correct.filter(Boolean).length / set.correct.length) * 100) : 0;
  }

  readiness(): number {
    const practice = Math.min(100, this.state.completedSets().length * 5);
    return Math.round((this.state.accuracy() * 0.7 + practice * 0.3) || 0);
  }

  answeredQuestionCount(): number {
    return this.state.completedSets().reduce(
      (count, set) => count + set.answered.filter(Boolean).length,
      0,
    );
  }

  aboveAverage(): boolean {
    return this.state.accuracy() >= 70;
  }

  allSubjectsCompleted(): boolean {
    return this.subjects.every((subject) => this.completedFor(subject.id).length > 0);
  }

  unfinishedSubjects() {
    return this.subjects.filter((subject) => this.completedFor(subject.id).length === 0);
  }

  unfinishedSubjectNames(): string {
    const subjects = this.unfinishedSubjects();
    if (subjects.length === 1) return subjects[0].title;
    if (subjects.length === 2) return `${subjects[0].title} and ${subjects[1].title}`;
    return subjects.map((subject) => subject.title).join(', ');
  }

  chartLabel(subject: Subject): string {
    return `${this.subjectTitle(subject)}: ${this.accuracy(subject)} percent correct and ${100 - this.accuracy(subject)} percent to review`;
  }

  trendLabel(subject: Subject): string {
    return `${this.subjectTitle(subject)} accuracy across completed practice sets`;
  }

  subjectTitle(subject: Subject): string {
    return SUBJECTS.find((entry) => entry.id === subject)?.title ?? subject;
  }

  facebookUrl(subject: Subject): string {
    const url = encodeURIComponent(this.sharePageUrl());
    const quote = encodeURIComponent(this.shareText(subject));
    return `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${quote}`;
  }

  xUrl(subject: Subject): string {
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(this.shareText(subject))}&url=${encodeURIComponent(this.sharePageUrl())}`;
  }

  whatsAppUrl(subject: Subject): string {
    return `https://wa.me/?text=${encodeURIComponent(`${this.shareText(subject)} ${this.sharePageUrl()}`)}`;
  }

  async shareProgress(subject: Subject): Promise<void> {
    try {
      const file = new File([await this.getCurrentShareImage(subject)], this.imageFileName(subject), { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${this.subjectTitle(subject)} progress`, text: this.shareText(subject) });
        this.setShareNotice(subject, 'Progress card ready to share.');
      } else {
        this.downloadFile(file);
        this.setShareNotice(subject, 'Progress card saved. Attach the image in your social app.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.setShareNotice(subject, error instanceof Error ? error.message : 'Could not create the progress card.');
    }
  }

  async saveForInstagram(subject: Subject): Promise<void> {
    try {
      const file = new File([await this.getCurrentShareImage(subject)], this.imageFileName(subject), { type: 'image/png' });
      this.downloadFile(file);
      this.setShareNotice(subject, 'Card saved. Add the image to your Instagram post or story.');
    } catch (error) {
      this.setShareNotice(subject, error instanceof Error ? error.message : 'Could not save the progress card.');
    }
  }

  async openShareComposer(subject: Subject): Promise<void> {
    this.shareSubject.set(subject);
    this.shareAspect.set('post');
    this.shareTheme.set('light');
    this.setShareNotice(subject, '');
    await this.composeShareImage(subject);
  }

  closeShareComposer(): void {
    this.shareSubject.set(null);
    this.clearShareImage();
  }

  async setShareAspect(aspect: ShareAspect): Promise<void> {
    this.shareAspect.set(aspect);
    const subject = this.shareSubject();
    if (subject) await this.composeShareImage(subject);
  }

  async setShareTheme(theme: ShareTheme): Promise<void> {
    this.shareTheme.set(theme);
    const subject = this.shareSubject();
    if (subject) await this.composeShareImage(subject);
  }

  async shareToSocial(platform: 'facebook' | 'x'): Promise<void> {
    const subject = this.shareSubject();
    if (!subject) return;
    const shareUrl = platform === 'facebook' ? this.facebookUrl(subject) : this.xUrl(subject);
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    this.setShareNotice(subject, 'Share post opened. Save the generated image to attach it to your post.');
  }

  async downloadShareCard(subject: Subject): Promise<void> {
    try {
      const blob = await this.getCurrentShareImage(subject);
      this.downloadFile(new File([blob], this.imageFileName(subject), { type: 'image/png' }));
      this.setShareNotice(subject, 'Progress card image saved.');
    } catch (error) {
      this.setShareNotice(subject, error instanceof Error ? error.message : 'Could not save the progress card.');
    }
  }

  async analyze(): Promise<void> {
    this.loading.set(true);
    this.analysisError.set('');
    try {
      this.analysis.set(await this.api.analyze(this.state.topicScores()));
    } catch (error) {
      this.analysisError.set(error instanceof Error ? error.message : 'Analysis could not be completed.');
    } finally {
      this.loading.set(false);
    }
  }

  async resetProgress(): Promise<void> {
    if (this.resetBusy()) return;
    this.resetBusy.set(true);
    this.resetNotice.set('');
    try {
      await this.state.resetProgress();
      this.analysis.set(null);
      this.analysisError.set('');
      this.resetConfirmation.set(false);
      this.resetNotice.set('Progress reset. Your Stars, Pro access, and profile were kept.');
    } catch (error) {
      this.resetNotice.set(error instanceof Error ? error.message : 'Could not reset learning progress.');
    } finally {
      this.resetBusy.set(false);
    }
  }

  private shareText(subject: Subject): string {
      const completed = this.completedFor(subject).length;
      return `${this.subjectTitle(subject)} progress: ${this.accuracy(subject)}% accuracy across ${completed} completed ${completed === 1 ? 'set' : 'sets'} on PisayQuest Lab.`;
    }

  private sharePageUrl(): string {
      return location.hostname === 'localhost' || location.hostname === '127.0.0.1'
        ? 'https://pisayquestlab.ealegro.com/'
        : location.href;
    }

  private imageFileName(subject: Subject): string {
      return `pisayquest-${subject}-progress.png`;
    }

  private setShareNotice(subject: Subject, message: string): void {
      this.shareNotices.update((notices) => ({ ...notices, [subject]: message }));
    }

  private downloadFile(file: File): void {
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

  private async composeShareImage(subject: Subject): Promise<void> {
      this.shareImageBusy.set(true);
      this.setShareNotice(subject, '');
      this.clearShareImage();
      try {
        const blob = await this.createProgressImage(subject, this.shareAspect(), this.shareTheme());
        this.shareImageUrl.set(URL.createObjectURL(blob));
      } catch (error) {
        this.setShareNotice(subject, error instanceof Error ? error.message : 'Could not create the progress card.');
      } finally {
        this.shareImageBusy.set(false);
      }
  }

  private async getCurrentShareImage(subject: Subject): Promise<Blob> {
      const imageUrl = this.shareImageUrl();
      if (this.shareSubject() === subject && imageUrl) {
        const response = await fetch(imageUrl);
        if (!response.ok) throw new Error('Could not read the generated progress card.');
        return response.blob();
      }
      return this.createProgressImage(subject, this.shareAspect(), this.shareTheme());
  }

  private clearShareImage(): void {
      const currentUrl = this.shareImageUrl();
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      this.shareImageUrl.set('');
  }

  private async createProgressImage(subject: Subject, aspect: ShareAspect, theme: ShareTheme): Promise<Blob> {
      const accuracy = this.accuracy(subject);
      const title = this.escapeXml(this.subjectTitle(subject));
      const completed = this.completedFor(subject).length;
      const answered = this.questionCount(subject);
      const correct = this.correctCount(subject);
      const incorrect = answered - correct;
      const height = aspect === 'story' ? 1920 : 1350;
      const footerRuleY = height - 230;
      const footerIconY = height - 185;
      const footerTextY = height - 140;
      const footerSubTextY = height - 106;
      const backgroundStart = theme === 'light' ? '#fffaf0' : '#0f172a';
      const backgroundEnd = theme === 'light' ? '#f0e5c8' : '#124b62';
      const foreground = theme === 'light' ? '#17213a' : '#ffffff';
      const secondary = theme === 'light' ? '#63708a' : '#d2e4ed';
      const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${backgroundStart}"/><stop offset="1" stop-color="${backgroundEnd}"/></linearGradient>
            <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#06b6d4"/><stop offset="1" stop-color="#10b981"/></linearGradient>
            <radialGradient id="glow"><stop stop-color="#06b6d4" stop-opacity=".38"/><stop offset="1" stop-color="#06b6d4" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="1080" height="${height}" rx="54" fill="url(#bg)"/>
          <circle cx="930" cy="190" r="370" fill="url(#glow)"/>
          <circle cx="120" cy="970" r="320" fill="url(#glow)" opacity=".55"/>
          <g transform="translate(82 78)">
            <rect width="72" height="72" rx="21" fill="url(#accent)"/>
            <g transform="translate(16 15)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 3h22M12 17h16M13 3v14L2 52a4 4 0 0 0 3 6h30a4 4 0 0 0 3-6L27 17V3"/>
              <circle cx="23" cy="42" r="4" fill="#fff"/>
            </g>
          </g>
          <text x="178" y="115" fill="${foreground}" font-family="Arial,sans-serif" font-size="38" font-weight="700">PisayQuest <tspan fill="#0891b2">Lab</tspan></text>
          <text x="180" y="153" fill="${secondary}" font-family="Arial,sans-serif" font-size="18" letter-spacing="2">PSHS NCE PRACTICE LABORATORY</text>
          <text x="82" y="340" fill="#0891b2" font-family="Arial,sans-serif" font-size="24" font-weight="700" letter-spacing="4">SUBJECT PROGRESS</text>
          <text x="82" y="435" fill="${foreground}" font-family="Arial,sans-serif" font-size="68" font-weight="700">${title}</text>
          <text x="82" y="670" fill="${foreground}" font-family="Arial,sans-serif" font-size="210" font-weight="700">${accuracy}<tspan fill="#0891b2" font-size="96">%</tspan></text>
          <text x="90" y="725" fill="${secondary}" font-family="Arial,sans-serif" font-size="29">ACCURACY · ${completed} COMPLETED ${completed === 1 ? 'SET' : 'SETS'}</text>
          <rect x="82" y="800" width="916" height="24" rx="12" fill="#64748b" fill-opacity=".2"/>
          <rect x="82" y="800" width="${Math.round(916 * accuracy / 100)}" height="24" rx="12" fill="url(#accent)"/>
          <g font-family="Arial,sans-serif" fill="${secondary}">
            <text x="82" y="920" font-size="25">QUESTIONS ANSWERED</text><text x="82" y="984" fill="${foreground}" font-size="48" font-weight="700">${answered}</text>
            <text x="405" y="920" font-size="25">CORRECT</text><text x="405" y="984" fill="#087a5a" font-size="48" font-weight="700">${correct}</text>
            <text x="700" y="920" font-size="25">TO REVIEW</text><text x="700" y="984" fill="#b93443" font-size="48" font-weight="700">${incorrect}</text>
          </g>
          <path d="M82 ${footerRuleY}h916" stroke="${foreground}" stroke-opacity=".2"/>
          <g transform="translate(82 ${footerIconY}) scale(.58)">
            <rect width="72" height="72" rx="21" fill="url(#accent)"/>
            <g transform="translate(16 15)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 3h22M12 17h16M13 3v14L2 52a4 4 0 0 0 3 6h30a4 4 0 0 0 3-6L27 17V3"/>
              <circle cx="23" cy="42" r="4" fill="#fff"/>
            </g>
          </g>
          <text x="132" y="${footerTextY}" fill="${foreground}" font-family="Arial,sans-serif" font-size="26" font-weight="700">PisayQuest Lab</text>
          <text x="132" y="${footerSubTextY}" fill="${secondary}" font-family="Arial,sans-serif" font-size="18">Learn. Practice. Grow.</text>
          <text x="998" y="${footerTextY}" fill="${secondary}" text-anchor="end" font-family="Arial,sans-serif" font-size="20">pisayquestlab.ealegro.com</text>
        </svg>`;
      const imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('Could not render the progress card image.'));
          image.src = imageUrl;
        });
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image export is not supported on this device.');
        context.drawImage(image, 0, 0);
        return await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not export the progress card image.')), 'image/png');
        });
      } finally {
        URL.revokeObjectURL(imageUrl);
      }
    }

  private escapeXml(value: string): string {
    return value.replace(/[<>&"']/g, (character) => ({
      '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
    })[character]!);
  }
}
