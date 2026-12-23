import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CoreStateService } from './core-state.service';
import { FeedbackSoundService } from './feedback-sound.service';
import { PracticeSet, SET_COST, SET_SIZE, SUBJECTS, Subject } from './models';
import { AdMob, NativeAdData } from './native-bridges';

@Component({
  selector: 'pq-quest',
  standalone: true,
  template: `
    <section class="page-head">
      <div>
        <p class="eyebrow">YOUR PREP JOURNEY</p>
        <h1>Choose your next quest</h1>
        <p class="muted">Build confidence one question at a time.</p>
      </div>
      <div class="starter-pill"><span>✦</span> {{ state.remainingStarterSets() }} free subject {{ state.remainingStarterSets() === 1 ? 'test' : 'tests' }} left</div>
    </section>

    @if (state.activeSet(); as set) {
      @if (set.status === 'active') {
        <article class="card quiz-card">
          <div class="quiz-top">
            <button class="text-button" type="button" (click)="leave()">← Subjects</button>
            <span class="pill">{{ subjectTitle(set.subject) }}</span>
          </div>
          <div class="progress-label">
            <span>QUESTION {{ set.currentIndex + 1 }} OF {{ totalQuestions }}</span>
            <span>{{ progressPercent(set) }}%</span>
          </div>
          <div class="progress-track"><span [style.width.%]="progressPercent(set)"></span></div>
          @if (streakMessage()) {
            <p class="streak-celebration" role="status" data-testid="streak-celebration">{{ streakMessage() }}</p>
          }
          @if (question(set); as item) {
            @if (item.passageNumber && item.passageContent) {
              <aside class="question-passage" data-testid="question-passage" aria-label="Reading passage">
                <p class="eyebrow">PASSAGE {{ item.passageNumber }}</p>
                <p>{{ item.passageContent }}</p>
              </aside>
            }
            <p class="topic-tag">{{ item.topic }}</p>
            <h2 class="question-prompt" data-testid="question-prompt">{{ item.prompt }}</h2>
            <div class="answers">
              @for (option of item.options; track $index) {
                <button
                  type="button"
                  class="answer-option"
                  [class.selected]="set.selectedIndex === $index && !set.answered[set.currentIndex]"
                  [class.answer-correct]="set.answered[set.currentIndex] && $index === item.correctIndex"
                  [class.answer-wrong]="set.answered[set.currentIndex] && (set.reviewOnly ? set.selectedAnswers[set.currentIndex] : set.selectedIndex) === $index && !set.correct[set.currentIndex]"
                  [disabled]="set.answered[set.currentIndex]"
                  [attr.data-testid]="'answer-' + $index"
                  (click)="choose($index)"
                >
                  <span class="answer-letter">{{ letter($index) }}</span>
                  <span>{{ option }}</span>
                  @if (set.answered[set.currentIndex] && $index === item.correctIndex) {
                    <span class="answer-mark" aria-label="Correct answer">✓</span>
                  } @else if (set.answered[set.currentIndex] && (set.reviewOnly ? set.selectedAnswers[set.currentIndex] : set.selectedIndex) === $index && !set.correct[set.currentIndex]) {
                    <span class="answer-mark" aria-label="Your answer was incorrect">×</span>
                  }
                </button>
              }
            </div>
            @if (set.answered[set.currentIndex]) {
              <div
                class="feedback"
                [class.feedback-good]="set.correct[set.currentIndex]"
                [class.feedback-miss]="!set.correct[set.currentIndex]"
                role="status"
                data-testid="answer-feedback"
              >
                <strong>{{ set.reviewOnly ? (set.correct[set.currentIndex] ? 'Your answer was correct' : 'Review the correct answer') : (set.correct[set.currentIndex] ? 'Correct! +1 Mastery' : 'Not quite — keep going!') }}</strong>
                <p>{{ item.explanation }}</p>
              </div>
            }
            <div class="quiz-actions">
              <span class="muted small">{{ correctSoFar(set) }} mastered in this set</span>
              @if (set.answered[set.currentIndex]) {
                <button class="primary-button" type="button" data-testid="next-question" (click)="next()">
                  {{ set.currentIndex === totalQuestions - 1 ? 'Finish set' : 'Next question →' }}
                </button>
              } @else {
                <button
                  class="primary-button"
                  type="button"
                  data-testid="submit-answer"
                  [disabled]="set.selectedIndex === null"
                  (click)="submit()"
                >Check answer</button>
              }
            </div>
          }
        </article>
      } @else if (state.isFinished()) {
        <article class="card finish-card" [class.perfect-finish]="isPerfect(set)" data-testid="set-complete">
          @if (isPerfect(set)) {
            <div class="confetti" data-testid="perfect-confetti" aria-hidden="true">
              @for (piece of confettiPieces; track piece) {
                <i
                  class="confetti-piece"
                  [style.left.%]="(piece * 37) % 100"
                  [style.animation-delay.ms]="(piece % 9) * 95"
                  [style.--confetti-color]="confettiColors[piece % confettiColors.length]"
                ></i>
              }
            </div>
            <div class="finish-icon">★</div>
            <p class="eyebrow">PERFECT QUEST</p>
            <h1>Congratulations, {{ state.profile().nickname }}!</h1>
          } @else {
            <div class="finish-icon">✓</div>
            <p class="eyebrow">QUEST COMPLETE</p>
            <h1>Thank you for completing the test!</h1>
          }
          <p class="muted">You answered {{ correctSoFar(set) }} of {{ totalQuestions }} questions correctly.</p>
          <div class="score-number">{{ Math.round((correctSoFar(set) / totalQuestions) * 100) }}<span>%</span></div>
          @if (isPerfect(set)) {
            <button class="share-open-button perfect-share-button" type="button" data-testid="share-perfect-quest" (click)="openPerfectShare(set)">
              ↗ Share your PERFECT QUEST
            </button>
            @if (perfectShareSet(); as shareSet) {
              <div class="share-composer-backdrop" role="presentation" (click)="closePerfectShare()">
                <section
                  class="share-composer"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="perfect-share-title"
                  data-testid="perfect-share-composer"
                  (click)="$event.stopPropagation()"
                >
                  <header class="share-composer-header">
                    <div>
                      <p class="eyebrow">CELEBRATE YOUR ACHIEVEMENT</p>
                      <h2 id="perfect-share-title">PERFECT QUEST · {{ subjectTitle(shareSet.subject) }}</h2>
                    </div>
                    <button class="share-close" type="button" aria-label="Close share composer" data-testid="close-perfect-share" (click)="closePerfectShare()">×</button>
                  </header>
                  <div class="share-composer-controls">
                    <div class="share-choice-group" aria-label="Card layout">
                      <button type="button" [class.selected]="perfectShareAspect() === 'post'" data-testid="perfect-share-layout-post" (click)="setPerfectShareAspect('post')">Social Post (4:5)</button>
                      <button type="button" [class.selected]="perfectShareAspect() === 'story'" data-testid="perfect-share-layout-story" (click)="setPerfectShareAspect('story')">Story / Vertical (9:16)</button>
                    </div>
                  </div>
                  <div class="share-preview-frame" [class.story-preview]="perfectShareAspect() === 'story'">
                    @if (perfectShareImageUrl()) {
                      <img [src]="perfectShareImageUrl()" alt="PisayQuest Lab perfect quest achievement card" data-testid="perfect-share-card-preview" />
                    } @else {
                      <div class="share-preview-loading" role="status">{{ perfectShareBusy() ? 'Creating your achievement card…' : 'Preparing your achievement card…' }}</div>
                    }
                  </div>
                  @if (perfectShareNotice()) {
                    <p class="share-notice" role="status" data-testid="perfect-share-notice">{{ perfectShareNotice() }}</p>
                  }
                  <nav class="share-destinations" aria-label="Share perfect quest card">
                    <button type="button" class="share-destination facebook" data-testid="perfect-share-facebook" (click)="sharePerfectToSocial('facebook', shareSet)"><span>f</span>Facebook</button>
                    <button type="button" class="share-destination x-social" data-testid="perfect-share-x" (click)="sharePerfectToSocial('x', shareSet)"><span>𝕏</span>X</button>
                    <button type="button" class="share-destination more-social" data-testid="perfect-share-more" (click)="sharePerfectImage(shareSet)"><span>↗</span>More apps</button>
                  </nav>
                  <button class="share-download-button" type="button" [disabled]="perfectShareBusy() || !perfectShareImageUrl()" data-testid="download-perfect-share-card" (click)="downloadPerfectShare(shareSet)">
                    {{ perfectShareBusy() ? 'Creating image…' : 'Save image' }}
                  </button>
                </section>
              </div>
            }
          }
          <p class="finish-next-step">Keep your momentum going:</p>
          <div class="finish-actions">
            @for (subject of otherSubjects(set.subject); track subject.id; let index = $index) {
              <button
                [class.primary-button]="index === 0"
                [class.secondary-button]="index !== 0"
                type="button"
                [attr.data-testid]="'another-' + subject.id"
                (click)="startAnother(subject.id)"
              >
                {{ index === 0 ? 'Try next: ' : 'Try ' }}{{ subject.title }}
              </button>
            }
            <button class="secondary-button" type="button" data-testid="another-same-subject" (click)="startAnother(set.subject)">
              Try another {{ subjectTitle(set.subject) }} set
            </button>
            <button class="text-button" type="button" data-testid="completion-lab" (click)="goLab.emit()">View progress in Lab →</button>
          </div>
        </article>
      } @else {
        <article class="card">
          <p>Review this saved set.</p>
          <button class="secondary-button" type="button" (click)="closeReview()">Back to subjects</button>
        </article>
      }
    } @else {
      @if (state.pendingSubject(); as pending) {
        <article class="pending-card" data-testid="pending-test">
          <div class="pending-icon">✦</div>
          <div>
            <p class="eyebrow">QUEST WAITING</p>
            <h2>One more step to your next set</h2>
            <p>
              This {{ subjectTitle(pending) }} quest needs {{ starsNeeded() }} more Stars.
              A full {{ totalQuestions }}-item set costs {{ cost }} Stars.
            </p>
            <div class="pending-actions">
              <button class="primary-button" type="button" (click)="watchAd()">Watch Ad (+5 ★)</button>
              <button class="secondary-button" type="button" (click)="goCredits.emit()">Buy Credits / Go Pro</button>
            </div>
          </div>
        </article>
      }
      <div class="subject-grid">
        @for (subject of subjects; track subject.id) {
          <article class="card subject-card">
            @if (state.openSetForSubject(subject.id); as openSet) {
              <span class="active-quest-bookmark" [attr.aria-label]="subject.title + ' quest is active at question ' + (openSet.currentIndex + 1)" [title]="'Active quest · question ' + (openSet.currentIndex + 1)" [attr.data-testid]="'active-quest-' + subject.id">
                <svg viewBox="0 0 20 24" fill="currentColor" aria-hidden="true"><path d="M3 2h14a1 1 0 0 1 1 1v19l-8-4.8L2 22V3a1 1 0 0 1 1-1z"/></svg>
                <span>ACTIVE</span>
              </span>
            }
            <div class="subject-identity">
              <div class="subject-icon" [attr.data-subject]="subject.id">{{ subject.icon }}</div>
              <div class="subject-heading">
                <h2>{{ subject.title }}</h2>
                <p class="muted">{{ subject.subtitle }}</p>
              </div>
            </div>
            <div class="subject-stats">
              <div><strong>{{ completedCount(subject.id) }}</strong><span>sets done</span></div>
              <div><strong>{{ accuracy(subject.id) }}%</strong><span>accuracy</span></div>
            </div>
            @if (state.openSetForSubject(subject.id); as openSet) {
              <div class="subject-quest-progress" [attr.data-testid]="'subject-progress-' + subject.id">
                <div class="progress-label">
                  <span>QUESTION {{ openSet.currentIndex + 1 }} OF {{ totalQuestions }}</span>
                  <span>{{ progressPercent(openSet) }}%</span>
                </div>
                <div
                  class="progress-track"
                  role="progressbar"
                  [attr.aria-label]="subject.title + ' quest progress'"
                  [attr.aria-valuenow]="progressPercent(openSet)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                ><span [style.width.%]="progressPercent(openSet)"></span></div>
              </div>
            }
            <div class="subject-card-links">
              @if (!state.canStartSubject(subject.id)) {
                <button class="text-button review-link" type="button" [attr.data-testid]="'get-stars-' + subject.id" (click)="goCredits.emit()">Get Stars or Go Pro</button>
              }
              @if (recentCompleted(subject.id); as recent) {
                <button class="text-button review-link" type="button" (click)="review(recent)">Review latest set</button>
              }
            </div>
            <button
              class="primary-button full-button"
              type="button"
              [disabled]="!state.canStartSubject(subject.id)"
              [attr.data-testid]="'start-' + subject.id"
              (click)="start(subject.id)"
            >
              {{
                state.openSetForSubject(subject.id)
                  ? 'Resume active quest · Question ' + ((state.openSetForSubject(subject.id)?.currentIndex ?? 0) + 1)
                  : state.busy()
                  ? 'Preparing quest…'
                  : !state.canStartSubject(subject.id)
                    ? 'Need 20 Stars'
                    : state.starterSubjectsUsed().includes(subject.id) && !state.unlimitedQuests()
                      ? 'Start 20-item quest · 20 ★'
                      : 'Start 20-item quest · Free'
              }}
            </button>
          </article>
        }
      </div>
      @if (!state.isPro() && nativeAd(); as ad) {
        <article class="card native-ad-card" data-testid="native-ad-card">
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
      <section class="starter-note" data-testid="starter-note">
        <span>🎓</span>
        <p><strong>Start free: {{ state.remainingStarterSets() }}/{{ starterLimit }}</strong> full practice sets are included, one for each subject (English, Math and Science). After that, new sets cost {{ cost }} Stars or are unlimited with Pro.</p>
      </section>
      @if (completedCount('english') > 0 && (completedCount('math') === 0 || completedCount('science') === 0)) {
        <section class="next-subject-note" data-testid="remaining-subject-suggestion">
          <strong>English quest complete — try another subject next!</strong>
          <span>Keep going with a subject you have not tried yet.</span>
          <div>
            @for (subject of subjects; track subject.id) {
              @if (subject.id !== 'english' && completedCount(subject.id) === 0) {
                <button class="secondary-button" type="button" [attr.data-testid]="'suggest-' + subject.id" (click)="start(subject.id)">
                  Start {{ subject.title }} test{{ state.starterSubjectsUsed().includes(subject.id) ? ' · 20 ★' : ' · Free' }}
                </button>
              }
            }
          </div>
        </section>
      }
    }
  `,
})
export class QuestComponent implements OnInit {
  readonly state = inject(CoreStateService);
  private readonly sounds = inject(FeedbackSoundService);
  readonly subjects = SUBJECTS;
  readonly totalQuestions = SET_SIZE;
  readonly cost = SET_COST;
  readonly starterLimit = 3;
  readonly Math = Math;
  readonly starsNeeded = computed(() => Math.max(0, SET_COST - this.state.stars()));
  readonly streakMessage = signal('');
  readonly nativeAd = signal<NativeAdData | null>(null);

  async ngOnInit(): Promise<void> {
    if (Capacitor.isNativePlatform() && !this.state.isPro()) {
      try {
        const ad = await AdMob.loadNativeAd();
        if (ad && ad.loaded) {
          this.nativeAd.set(ad);
        }
      } catch {
        // Native ad load fallback
      }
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
  readonly confettiPieces = Array.from({ length: 30 }, (_, index) => index);
  readonly confettiColors = ['#06b6d4', '#10b981', '#f59e0b', '#8b5cf6', '#ef6b78'];
  readonly perfectShareSet = signal<PracticeSet | null>(null);
  readonly perfectShareAspect = signal<'post' | 'story'>('post');
  readonly perfectShareImageUrl = signal('');
  readonly perfectShareBusy = signal(false);
  readonly perfectShareNotice = signal('');

  readonly goCredits = output<void>();
  readonly goLab = output<void>();

  subjectTitle(subject: Subject): string {
    return SUBJECTS.find((entry) => entry.id === subject)?.title ?? subject;
  }

  completedCount(subject: Subject): number {
    return this.state.completedSets().filter((set) => set.subject === subject).length;
  }

  accuracy(subject: Subject): number {
    const questions = this.state.completedSets().filter((set) => set.subject === subject);
    const attempted = questions.reduce((count, set) => count + set.correct.length, 0);
    const correct = questions.reduce((count, set) => count + set.correct.filter(Boolean).length, 0);
    return attempted ? Math.round((correct / attempted) * 100) : 0;
  }

  recentCompleted(subject: Subject): PracticeSet | undefined {
    return this.state.completedSets().filter((set) => set.subject === subject).at(-1);
  }

  question(set: PracticeSet) {
    return set.questions[set.currentIndex];
  }

  progressPercent(set: PracticeSet): number {
    return Math.round(((set.currentIndex + 1) / SET_SIZE) * 100);
  }

  correctSoFar(set: PracticeSet): number {
    return set.correct.filter(Boolean).length;
  }

  letter(index: number): string {
    return 'ABCD'[index];
  }

  async start(subject: Subject): Promise<void> {
    await this.state.startSet(subject);
  }

  choose(index: number): void {
    this.state.chooseAnswer(index);
  }

  async submit(): Promise<void> {
    this.streakMessage.set('');
    await this.state.submitAnswer();
    const set = this.state.activeSet();
    if (!set || set.reviewOnly) return;

    const isCorrect = set.correct[set.currentIndex];
    if (!isCorrect) {
      this.sounds.play('wrong');
      return;
    }

    let streak = 0;
    for (let index = set.currentIndex; index >= 0 && set.correct[index]; index--) streak++;
    const milestone = [5, 10, 15, 20].find((threshold) => threshold === streak);
    if (milestone) {
      this.streakMessage.set(
        milestone === 20
          ? 'Amazing! 20 correct answers in a row — a perfect set!'
          : `Fantastic! ${milestone} correct answers in a row!`,
      );
    }
    this.sounds.play(milestone ? 'streak' : 'correct');
  }

  async next(): Promise<void> {
    await this.state.nextQuestion();
    if (this.state.isFinished()) {
      const set = this.state.activeSet();
      if (set) this.sounds.play(this.isPerfect(set) ? 'perfect' : 'success');
    }
  }

  async leave(): Promise<void> {
    await this.state.leaveSet();
  }

  async closeReview(): Promise<void> {
    await this.state.leaveSet();
  }

  isPerfect(set: PracticeSet): boolean {
    return set.correct.length === SET_SIZE && set.correct.every(Boolean);
  }

  async openPerfectShare(set: PracticeSet): Promise<void> {
    if (!this.isPerfect(set)) return;
    this.perfectShareSet.set(set);
    this.perfectShareAspect.set('post');
    this.perfectShareNotice.set('');
    await this.composePerfectImage(set);
  }

  async setPerfectShareAspect(aspect: 'post' | 'story'): Promise<void> {
    this.perfectShareAspect.set(aspect);
    const set = this.perfectShareSet();
    if (set) await this.composePerfectImage(set);
  }

  closePerfectShare(): void {
    this.perfectShareSet.set(null);
    this.clearPerfectImage();
    this.perfectShareNotice.set('');
  }

  async downloadPerfectShare(set: PracticeSet): Promise<void> {
    try {
      const blob = await this.currentPerfectImage();
      this.downloadImage(blob, this.perfectShareFileName(set));
      this.perfectShareNotice.set('Perfect quest card image saved.');
    } catch (error) {
      this.perfectShareNotice.set(error instanceof Error ? error.message : 'Could not save your perfect quest card.');
    }
  }

  async sharePerfectImage(set: PracticeSet): Promise<void> {
    try {
      const file = new File([await this.currentPerfectImage()], this.perfectShareFileName(set), { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'PERFECT QUEST!',
          text: this.perfectShareText(set),
        });
        this.perfectShareNotice.set('Your perfect quest card is ready to share.');
      } else {
        this.downloadImage(file, file.name);
        this.perfectShareNotice.set('Card saved. Attach the image in your social app.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.perfectShareNotice.set(error instanceof Error ? error.message : 'Could not share your perfect quest card.');
    }
  }

  sharePerfectToSocial(platform: 'facebook' | 'x', set: PracticeSet): void {
    const text = encodeURIComponent(this.perfectShareText(set));
    const url = encodeURIComponent(this.perfectSharePageUrl());
    const shareUrl = platform === 'facebook'
      ? `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${text}`
      : `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    this.perfectShareNotice.set('Share post opened. Save the generated card to attach it to your post.');
  }

  private perfectShareText(set: PracticeSet): string {
    return `${this.state.profile().nickname} earned a PERFECT QUEST — 20/20 in ${this.subjectTitle(set.subject)} on PisayQuest Lab!`;
  }

  private perfectSharePageUrl(): string {
    return location.hostname === 'localhost' || location.hostname === '127.0.0.1'
      ? 'https://pisayquestlab.ealegro.com/'
      : location.href;
  }

  private perfectShareFileName(set: PracticeSet): string {
    return `pisayquest-perfect-${set.subject}.png`;
  }

  private async composePerfectImage(set: PracticeSet): Promise<void> {
    this.perfectShareBusy.set(true);
    this.perfectShareNotice.set('');
    this.clearPerfectImage();
    try {
      const blob = await this.createPerfectImage(set, this.perfectShareAspect());
      this.perfectShareImageUrl.set(URL.createObjectURL(blob));
    } catch (error) {
      this.perfectShareNotice.set(error instanceof Error ? error.message : 'Could not create your perfect quest card.');
    } finally {
      this.perfectShareBusy.set(false);
    }
  }

  private async currentPerfectImage(): Promise<Blob> {
    const imageUrl = this.perfectShareImageUrl();
    if (imageUrl) {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error('Could not read the generated perfect quest card.');
      return response.blob();
    }
    const set = this.perfectShareSet();
    if (!set) throw new Error('Open the perfect quest share card first.');
    return this.createPerfectImage(set, this.perfectShareAspect());
  }

  private clearPerfectImage(): void {
    const imageUrl = this.perfectShareImageUrl();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    this.perfectShareImageUrl.set('');
  }

  private async createPerfectImage(set: PracticeSet, aspect: 'post' | 'story'): Promise<Blob> {
    const height = aspect === 'story' ? 1920 : 1350;
    const nickname = this.escapeXml(this.state.profile().nickname);
    const subject = this.escapeXml(this.subjectTitle(set.subject));
    const celebrationY = aspect === 'story' ? 650 : 390;
    const scoreY = aspect === 'story' ? 1070 : 805;
    const detailY = aspect === 'story' ? 1180 : 925;
    const footerRuleY = height - 220;
    const footerBrandY = height - 142;
    const footerNoteY = height - 105;
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#134e5e"/></linearGradient>
          <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#06b6d4"/><stop offset="1" stop-color="#10b981"/></linearGradient>
          <radialGradient id="glow"><stop stop-color="#fbbf24" stop-opacity=".36"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></radialGradient>
        </defs>
        <rect width="1080" height="${height}" rx="54" fill="url(#bg)"/>
        <circle cx="920" cy="210" r="360" fill="url(#glow)"/>
        <circle cx="140" cy="${height - 390}" r="330" fill="url(#glow)" opacity=".55"/>
        <g fill="#fbbf24" font-family="Arial,sans-serif" font-size="54">
          <text x="146" y="350">★</text><text x="850" y="410">✦</text><text x="890" y="${height - 430}">★</text>
        </g>
        <g transform="translate(82 78)">
          <rect width="72" height="72" rx="21" fill="url(#accent)"/>
          <g transform="translate(16 15)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 3h22M12 17h16M13 3v14L2 52a4 4 0 0 0 3 6h30a4 4 0 0 0 3-6L27 17V3"/>
            <circle cx="23" cy="42" r="4" fill="#fff"/>
          </g>
        </g>
        <text x="178" y="115" fill="#fff" font-family="Arial,sans-serif" font-size="38" font-weight="700">PisayQuest <tspan fill="#67e8f9">Lab</tspan></text>
        <text x="180" y="153" fill="#cbd5e1" font-family="Arial,sans-serif" font-size="18" letter-spacing="2">PSHS NCE PRACTICE LABORATORY</text>
        <text x="540" y="${celebrationY}" text-anchor="middle" fill="#fcd34d" font-family="Arial,sans-serif" font-size="42" font-weight="700" letter-spacing="5">PERFECT QUEST</text>
        <text x="540" y="${celebrationY + 92}" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="53" font-weight="700">Congratulations,</text>
        <text x="540" y="${celebrationY + 162}" text-anchor="middle" fill="#a5f3fc" font-family="Arial,sans-serif" font-size="48" font-weight="700">${nickname}!</text>
        <text x="540" y="${scoreY}" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="174" font-weight="800">20/20</text>
        <text x="540" y="${scoreY + 64}" text-anchor="middle" fill="#d1fae5" font-family="Arial,sans-serif" font-size="31" font-weight="700">A PERFECT SCORE IN ${subject.toUpperCase()}</text>
        <rect x="190" y="${detailY}" width="700" height="90" rx="24" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".22"/>
        <text x="540" y="${detailY + 57}" text-anchor="middle" fill="#e2e8f0" font-family="Arial,sans-serif" font-size="27">Hard work, focus, and one bright future.</text>
        <path d="M82 ${footerRuleY}h916" stroke="#fff" stroke-opacity=".24"/>
        <g transform="translate(82 ${footerBrandY}) scale(.58)">
          <rect width="72" height="72" rx="21" fill="url(#accent)"/>
          <g transform="translate(16 15)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 3h22M12 17h16M13 3v14L2 52a4 4 0 0 0 3 6h30a4 4 0 0 0 3-6L27 17V3"/>
            <circle cx="23" cy="42" r="4" fill="#fff"/>
          </g>
        </g>
        <text x="132" y="${footerBrandY + 34}" fill="#fff" font-family="Arial,sans-serif" font-size="26" font-weight="700">PisayQuest Lab</text>
        <text x="132" y="${footerNoteY}" fill="#cbd5e1" font-family="Arial,sans-serif" font-size="18">Learn. Practice. Grow.</text>
        <text x="998" y="${footerBrandY + 34}" fill="#cbd5e1" text-anchor="end" font-family="Arial,sans-serif" font-size="20">pisayquestlab.ealegro.com</text>
      </svg>`;
    const imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Could not render the perfect quest card image.'));
        image.src = imageUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image export is not supported on this device.');
      context.drawImage(image, 0, 0);
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => blob ? resolve(blob) : reject(new Error('Could not export the perfect quest card.')),
          'image/png',
        );
      });
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }

  private downloadImage(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private escapeXml(value: string): string {
    return value.replace(/[<>&"']/g, (character) => ({
      '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
    })[character]!);
  }

  otherSubjects(subject: Subject) {
    const untriedSubjects = SUBJECTS.filter((entry) => entry.id !== subject && this.completedCount(entry.id) === 0);
    const practicedSubjects = SUBJECTS.filter((entry) => entry.id !== subject && this.completedCount(entry.id) > 0);
    return [...untriedSubjects, ...practicedSubjects];
  }

  async startAnother(subject: Subject): Promise<void> {
    await this.state.leaveSet();
    await this.state.startSet(subject);
  }

  async review(set: PracticeSet): Promise<void> {
    await this.state.startSet(set.subject, set);
  }

  async watchAd(): Promise<void> {
    this.goCredits.emit();
  }
}
