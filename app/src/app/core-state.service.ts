import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { LocalStoreService } from './local-store.service';
import {
  AppSnapshot,
  PracticeSet,
  Profile,
  Question,
  SET_COST,
  SET_SIZE,
  STARTER_SET_LIMIT,
  Subject,
  TopicScore,
  newSnapshot,
} from './models';
import { getBaseId } from './fallback-questions';
import { restoreQuestionPassage } from './passage-content';

@Injectable({ providedIn: 'root' })
export class CoreStateService {
  private readonly storage = inject(LocalStoreService);
  private readonly api = inject(ApiService);
  private snapshot = signal<AppSnapshot>(newSnapshot());
  private writeQueue: Promise<void> = Promise.resolve();

  readonly ready = signal(false);
  readonly error = signal('');
  readonly stars = computed(() => this.snapshot().stars);
  readonly proExpiresAt = computed(() => this.snapshot().proExpiresAt ?? null);
  readonly isPro = computed(() => {
    const snap = this.snapshot();
    if (!snap.isPro) return false;
    if (snap.proExpiresAt) {
      return Date.now() < snap.proExpiresAt;
    }
    return true;
  });
  readonly proDaysRemaining = computed(() => {
    const expiresAt = this.proExpiresAt();
    if (!expiresAt) return null;
    const remainingMs = expiresAt - Date.now();
    return Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
  });
  readonly progressResetUsed = computed(() => this.snapshot().progressResetUsed);
  readonly hasOpenedStrategies = computed(() => this.snapshot().hasOpenedStrategies ?? false);
  readonly completedStrategies = computed(() => this.snapshot().completedStrategies ?? []);
  readonly starterSetsUsed = computed(() => this.snapshot().starterSetsUsed);
  readonly starterSubjectsUsed = computed(() => this.snapshot().starterSubjectsUsed);
  readonly testingUnlimitedQuests = signal(false);
  readonly unlimitedQuests = computed(() => this.isPro() || this.testingUnlimitedQuests());
  readonly remainingStarterSets = computed(() => Math.max(0, STARTER_SET_LIMIT - this.starterSetsUsed()));
  readonly seenQuestionIds = computed(() => this.snapshot().seenQuestionIds);
  readonly sets = computed(() => this.snapshot().sets);
  readonly completedSets = computed(() => this.sets().filter((set) => set.status === 'completed'));
  readonly profile = computed(() => this.snapshot().profile);
  readonly pendingSubject = computed(() => this.snapshot().pendingSubject);
  readonly activeSet = signal<PracticeSet | null>(null);
  readonly busy = signal(false);
  readonly currentQuestion = computed(() => {
    const set = this.activeSet();
    return set?.questions[set.currentIndex] ?? null;
  });
  readonly isFinished = computed(() => {
    const set = this.activeSet();
    return set?.status === 'completed' && set.completedAt !== undefined;
  });
  readonly masteryCount = computed(() =>
    this.completedSets().reduce((count, set) => count + set.correct.filter(Boolean).length, 0),
  );
  readonly accuracy = computed(() => {
    const completed = this.completedSets();
    const total = completed.reduce((sum, set) => sum + set.correct.length, 0);
    const correct = completed.reduce((sum, set) => sum + set.correct.filter(Boolean).length, 0);
    return total ? Math.round((correct / total) * 100) : 0;
  });
  readonly topicScores = computed<TopicScore[]>(() => {
    const scoreMap = new Map<string, TopicScore>();
    for (const set of this.completedSets()) {
      set.questions.forEach((question, index) => {
        if (!set.answered[index]) return;
        const key = `${set.subject}:${question.topic}`;
        const score = scoreMap.get(key) ?? {
          subject: set.subject,
          topic: question.topic,
          correct: 0,
          total: 0,
        };
        score.total++;
        if (set.correct[index]) score.correct++;
        scoreMap.set(key, score);
      });
    }
    return [...scoreMap.values()];
  });

  async initialize(): Promise<void> {
    const timeoutFallback = new Promise<AppSnapshot>((resolve) => {
      setTimeout(() => resolve(newSnapshot()), 2500);
    });
    try {
      const saved = await Promise.race([this.storage.load(), timeoutFallback]);
      this.snapshot.set(saved);
      this.activeSet.set(
        saved.sets.find((set) => set.status === 'active') ??
          saved.sets.find((set) => set.status === 'completed' && set.completedAt === undefined) ??
          null,
      );
      void this.persist().catch(() => {});
      this.error.set('');
    } catch {
      this.snapshot.set(newSnapshot());
      this.error.set('');
    } finally {
      this.ready.set(true);
    }
  }

  async startSet(subject: Subject, reviewSet?: PracticeSet): Promise<boolean> {
    if (this.busy()) return false;
    if (reviewSet) {
      this.activeSet.set({
        ...reviewSet,
        status: 'active',
        currentIndex: 0,
        selectedIndex: null,
        reviewOnly: true,
      });
      return true;
    }
    const openSet = this.openSetForSubject(subject);
    if (openSet) {
      this.activeSet.set(openSet);
      this.error.set('');
      return true;
    }

    const unlimited = this.unlimitedQuests();
    const isStarter = !unlimited && !this.starterSubjectsUsed().includes(subject);
    if (!isStarter && !unlimited && this.stars() < SET_COST) {
      this.snapshot.update((state) => ({ ...state, pendingSubject: subject }));
      await this.persist();
      this.error.set('');
      return false;
    }

    this.busy.set(true);
    this.error.set('');
    try {
      const uniqueSeen = [...new Set(this.snapshot().seenQuestionIds.map(getBaseId))];
      const response = await this.api.generateSet(subject, this.snapshot().userId, uniqueSeen);
      this.validateGeneratedSet(response.questions, subject);

      const set: PracticeSet = {
        id: response.setId,
        subject,
        questions: response.questions.map(restoreQuestionPassage),
        createdAt: Date.now(),
        isStarter,
        requiresPayment: !isStarter && !unlimited,
        status: 'active',
        currentIndex: 0,
        selectedIndex: null,
        selectedAnswers: Array(SET_SIZE).fill(-1) as number[],
        answered: Array(SET_SIZE).fill(false) as boolean[],
        correct: Array(SET_SIZE).fill(false) as boolean[],
      };
      const questionIds = response.questions.map((question) => getBaseId(question.id));
      const current = this.snapshot();
      const starterSubjectsUsed =
        isStarter && !unlimited
          ? [...new Set([...current.starterSubjectsUsed, subject])]
          : current.starterSubjectsUsed;
      this.snapshot.set({
        ...current,
        pendingSubject: null,
        starterSetsUsed: starterSubjectsUsed.length,
        starterSubjectsUsed,
        seenQuestionIds: [...new Set([...current.seenQuestionIds.map(getBaseId), ...questionIds])],
        sets: [...current.sets, set],
      });
      this.activeSet.set(set);
      await this.persist();
      return true;
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not start practice set.');
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  chooseAnswer(index: number): void {
    const set = this.activeSet();
    if (!set || set.status !== 'active' || set.reviewOnly || set.answered[set.currentIndex]) return;
    if (!Number.isInteger(index) || index < 0 || index > 3) return;
    this.updateActiveSet({ ...set, selectedIndex: index });
  }

  async submitAnswer(): Promise<void> {
    const set = this.activeSet();
    if (
      !set ||
      set.status !== 'active' ||
      set.reviewOnly ||
      set.selectedIndex === null ||
      set.answered[set.currentIndex]
    ) {
      return;
    }
    const index = set.currentIndex;
    const hasStarted = set.answered.some(Boolean);
    if (!hasStarted) {
      const needsPayment = set.requiresPayment === true && !this.unlimitedQuests();
      if (needsPayment && this.stars() < SET_COST) {
        this.error.set('This set needs 20 Stars before you can answer. Add Stars or upgrade to Pro.');
        return;
      }
      const current = this.snapshot();
      const starterSubjectsUsed =
        set.isStarter && !this.unlimitedQuests()
          ? [...new Set([...current.starterSubjectsUsed, set.subject])]
          : current.starterSubjectsUsed;
      const updatedSet = { ...set, requiresPayment: needsPayment };
      this.snapshot.set({
        ...current,
        stars: needsPayment ? current.stars - SET_COST : current.stars,
        starterSetsUsed: starterSubjectsUsed.length,
        starterSubjectsUsed,
        sets: current.sets.map((entry) => (entry.id === set.id ? updatedSet : entry)),
      });
      this.activeSet.set(updatedSet);
    }
    const isCorrect = set.questions[index].correctIndex === set.selectedIndex;
    const answered = [...set.answered];
    const correct = [...set.correct];
    const selectedAnswers = [...set.selectedAnswers];
    answered[index] = true;
    correct[index] = isCorrect;
    selectedAnswers[index] = set.selectedIndex;
    this.updateActiveSet({ ...set, answered, correct, selectedAnswers });
    await this.persist();
  }

  async nextQuestion(): Promise<void> {
    const set = this.activeSet();
    if (!set || set.status !== 'active' || !set.answered[set.currentIndex]) return;
    if (set.reviewOnly) {
      if (set.currentIndex === SET_SIZE - 1) {
        this.activeSet.set({ ...set, status: 'completed' });
      } else {
        this.activeSet.set({ ...set, currentIndex: set.currentIndex + 1 });
      }
      return;
    }
    if (set.currentIndex === SET_SIZE - 1) {
      const completed: PracticeSet = { ...set, status: 'completed', completedAt: Date.now() };
      this.updateActiveSet(completed);
      await this.persist();
      return;
    }
    this.updateActiveSet({ ...set, currentIndex: set.currentIndex + 1, selectedIndex: null });
    await this.persist();
  }

  async leaveSet(): Promise<void> {
    const set = this.activeSet();
    if (set?.reviewOnly) {
      this.activeSet.set(null);
      return;
    }
    if (!set || set.status === 'completed') {
      this.activeSet.set(null);
      return;
    }
    this.activeSet.set(null);
    await this.persist();
  }

  async grantRewardedStars(amount: number): Promise<void> {
    if (amount !== 5) throw new Error('A completed rewarded ad grants exactly 5 Stars.');
    this.snapshot.update((state) => ({ ...state, stars: state.stars + amount }));
    await this.persist();
  }

  async updateProfile(profile: Profile): Promise<void> {
    const nickname = profile.nickname.trim().slice(0, 30) || 'Future Scientist';
    const campus = profile.campus.trim().slice(0, 80);
    this.snapshot.update((state) => ({ ...state, profile: { nickname, campus } }));
    await this.persist();
  }

  async applyVerifiedPurchase(productId: string, grantedStars: number, pro: boolean): Promise<void> {
    if (!Number.isSafeInteger(grantedStars) || grantedStars < 0) {
      throw new Error('Verified purchase returned an invalid Stars amount.');
    }
    this.snapshot.update((state) => ({
      ...state,
      stars: state.stars + grantedStars,
      isPro: state.isPro || pro,
    }));
    await this.persist();
  }

  canStartSubject(subject: Subject): boolean {
    return (
      !this.busy() &&
      (!!this.openSetForSubject(subject) ||
        this.unlimitedQuests() ||
        !this.starterSubjectsUsed().includes(subject) ||
        this.stars() >= SET_COST)
    );
  }

  openSetForSubject(subject: Subject): PracticeSet | undefined {
    return this.snapshot().sets.find((set) => set.status === 'active' && set.subject === subject);
  }

  hasOpenSet(): boolean {
    return this.snapshot().sets.some((set) => set.status === 'active');
  }

  setTestingUnlimitedQuests(enabled: boolean): void {
    this.testingUnlimitedQuests.set(enabled);
  }

  async resetTestingProgress(): Promise<void> {
    if (!this.testingUnlimitedQuests()) {
      throw new Error('Quest progress reset is only available while development unlimited mode is enabled.');
    }
    await this.resetQuestProgress();
  }

  async resetProgress(): Promise<void> {
    const current = this.snapshot();
    if (!current.isPro && current.progressResetUsed) {
      throw new Error('Your free progress reset has already been used. Upgrade to Pro for unlimited resets.');
    }
    this.snapshot.update((state) => ({
      ...state,
      progressResetUsed: state.progressResetUsed || !state.isPro,
      starterSetsUsed: 0,
      starterSubjectsUsed: [],
      pendingSubject: null,
      seenQuestionIds: [],
      sets: [],
    }));
    this.activeSet.set(null);
    await this.persist();
  }

  private async resetQuestProgress(): Promise<void> {
    this.snapshot.update((state) => ({
      ...state,
      starterSetsUsed: 0,
      starterSubjectsUsed: [],
      pendingSubject: null,
      seenQuestionIds: [],
      sets: [],
    }));
    this.activeSet.set(null);
    await this.persist();
  }

  async activatePromoPro(durationDays = 30): Promise<void> {
    const expiresAt = Date.now() + durationDays * 24 * 60 * 60 * 1000;
    this.snapshot.update((state) => ({
      ...state,
      isPro: true,
      proExpiresAt: expiresAt,
      stars: Math.max(state.stars, 999),
    }));
    this.testingUnlimitedQuests.set(true);
    await this.persist();
  }

  async markStrategiesOpened(): Promise<void> {
    if (this.snapshot().hasOpenedStrategies) return;
    this.snapshot.update((state) => ({ ...state, hasOpenedStrategies: true }));
    await this.persist();
  }

  async toggleStrategyCompleted(strategyId: number): Promise<void> {
    const current = this.snapshot().completedStrategies ?? [];
    const exists = current.includes(strategyId);
    const updated = exists
      ? current.filter((id) => id !== strategyId)
      : [...current, strategyId];
    this.snapshot.update((state) => ({
      ...state,
      hasOpenedStrategies: true,
      completedStrategies: updated,
    }));
    await this.persist();
  }

  async pendingEntitlement(): Promise<boolean> {
    return this.pendingSubject() !== null;
  }

  async clearError(): Promise<void> {
    this.error.set('');
  }

  getUserId(): string {
    return this.snapshot().userId;
  }

  private validateGeneratedSet(questions: Question[], subject: Subject): void {
    if (!Array.isArray(questions) || questions.length !== SET_SIZE) {
      throw new Error(`The question service must return exactly ${SET_SIZE} questions.`);
    }
    const generated = new Set<string>();
    for (const question of questions) {
      const baseId = getBaseId(question.id);
      if (
        !question ||
        typeof question.id !== 'string' ||
        !question.id ||
        question.subject !== subject ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        question.options.some((option) => typeof option !== 'string') ||
        !Number.isInteger(question.correctIndex) ||
        question.correctIndex < 0 ||
        question.correctIndex > 3 ||
        typeof question.prompt !== 'string' ||
        typeof question.explanation !== 'string'
      ) {
        throw new Error('The question service returned an invalid question.');
      }
      if (generated.has(baseId)) {
        throw new Error('The question service returned a repeated question in this set.');
      }
      generated.add(baseId);
    }
  }

  private updateActiveSet(set: PracticeSet): void {
    this.activeSet.set(set);
    this.snapshot.update((state) => ({
      ...state,
      sets: state.sets.map((entry) => (entry.id === set.id ? set : entry)),
    }));
  }

  private persist(): Promise<void> {
    const value = structuredClone(this.snapshot());
    this.writeQueue = this.writeQueue.then(() => this.storage.save(value));
    return this.writeQueue.catch((error: unknown) => {
      this.error.set(error instanceof Error ? error.message : 'Could not save local progress.');
      throw error;
    });
  }
}
