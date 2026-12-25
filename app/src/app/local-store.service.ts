import { Injectable } from '@angular/core';
import { AppSnapshot, newSnapshot } from './models';
import { restoreQuestionPassage } from './passage-content';

const DATABASE_NAME = 'pisayquest-lab';
const DATABASE_VERSION = 1;
const SNAPSHOT_STORE = 'snapshots';
const SNAPSHOT_KEY = 'primary';

@Injectable({ providedIn: 'root' })
export class LocalStoreService {
  private database?: Promise<IDBDatabase>;

  async load(): Promise<AppSnapshot> {
    const db = await this.openDatabase();
    return new Promise<AppSnapshot>((resolve, reject) => {
      const request = db.transaction(SNAPSHOT_STORE, 'readonly').objectStore(SNAPSHOT_STORE).get(SNAPSHOT_KEY);
      request.onsuccess = () => resolve(this.normalize(request.result));
      request.onerror = () => reject(request.error ?? new Error('Could not load local progress.'));
    });
  }

  async save(snapshot: AppSnapshot): Promise<void> {
    const db = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(SNAPSHOT_STORE, 'readwrite');
      transaction.objectStore(SNAPSHOT_STORE).put(snapshot, SNAPSHOT_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save local progress.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Local progress save was aborted.'));
    });
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (!globalThis.indexedDB) {
      return Promise.reject(new Error('This browser does not support local IndexedDB storage.'));
    }
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) db.createObjectStore(SNAPSHOT_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open local progress storage.'));
      request.onblocked = () => reject(new Error('Local progress storage is blocked by another app tab.'));
    });
    return this.database;
  }

  private normalize(value: unknown): AppSnapshot {
    if (!value || typeof value !== 'object') return newSnapshot();
    const saved = value as Partial<AppSnapshot>;
    const initial = newSnapshot();
    const savedSets = Array.isArray(saved.sets) ? saved.sets : [];
    const knownStarterSubjects = new Set(
      savedSets
        .filter((set) => set?.isStarter)
        .map((set) => set.subject)
        .filter((subject) => subject === 'english' || subject === 'math' || subject === 'science'),
    );
    const legacyStarterCount =
      Number.isSafeInteger(saved.starterSetsUsed) && saved.starterSetsUsed! > 0
        ? saved.starterSetsUsed!
        : 0;
    if (Array.isArray(saved.starterSubjectsUsed)) {
      saved.starterSubjectsUsed.forEach((subject) => {
        if (subject === 'english' || subject === 'math' || subject === 'science') {
          knownStarterSubjects.add(subject);
        }
      });
    } else {
      for (const subject of ['english', 'math', 'science'] as const) {
        if (knownStarterSubjects.size >= legacyStarterCount) break;
        knownStarterSubjects.add(subject);
      }
    }
    const starterSubjectsUsed = [...knownStarterSubjects];
    return {
      ...initial,
      ...saved,
      userId: typeof saved.userId === 'string' && saved.userId ? saved.userId : initial.userId,
      stars: Number.isSafeInteger(saved.stars) && saved.stars! >= 0 ? saved.stars! : 60,
      isPro: saved.isPro === true,
      proExpiresAt: Number.isSafeInteger(saved.proExpiresAt) ? saved.proExpiresAt! : null,
      progressResetUsed: saved.progressResetUsed === true,
      starterSetsUsed: starterSubjectsUsed.length,
      starterSubjectsUsed,
      pendingSubject: saved.pendingSubject ?? null,
      seenQuestionIds: Array.isArray(saved.seenQuestionIds)
        ? saved.seenQuestionIds.filter((id): id is string => typeof id === 'string')
        : [],
      sets: savedSets.map((set) => ({
        ...set,
        questions: set.questions.map(restoreQuestionPassage),
      })),
      profile: {
        nickname:
          typeof saved.profile?.nickname === 'string' ? saved.profile.nickname : initial.profile.nickname,
        campus: typeof saved.profile?.campus === 'string' ? saved.profile.campus : '',
      },
      hasOpenedStrategies: saved.hasOpenedStrategies === true,
      completedStrategies: Array.isArray(saved.completedStrategies)
        ? saved.completedStrategies.filter((id): id is number => Number.isInteger(id) && id >= 1 && id <= 6)
        : [],
    };
  }
}
