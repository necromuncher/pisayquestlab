export type Subject = 'english' | 'math' | 'science';
export type Tab = 'quest' | 'lab' | 'credits' | 'strategies';
export type SetStatus = 'pending' | 'active' | 'completed';

export interface Question {
  id: string;
  subject: Subject;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  passageNumber?: number | null;
  passageStartQuestion?: number | null;
  passageEndQuestion?: number | null;
  passageContent?: string | null;
}

export interface PracticeSet {
  id: string;
  subject: Subject;
  questions: Question[];
  createdAt: number;
  isStarter: boolean;
  requiresPayment?: boolean;
  status: SetStatus;
  currentIndex: number;
  selectedIndex: number | null;
  selectedAnswers: number[];
  answered: boolean[];
  correct: boolean[];
  reviewOnly?: boolean;
  completedAt?: number;
}

export interface Profile {
  nickname: string;
  campus: string;
}

export interface TopicScore {
  subject: Subject;
  topic: string;
  correct: number;
  total: number;
}

export interface FocusArea {
  subject: Subject;
  topic: string;
  accuracy: number;
  practiceDrill: string;
}

export interface AppSnapshot {
  userId: string;
  stars: number;
  isPro: boolean;
  proExpiresAt?: number | null;
  progressResetUsed: boolean;
  starterSetsUsed: number;
  starterSubjectsUsed: Subject[];
  pendingSubject: Subject | null;
  seenQuestionIds: string[];
  sets: PracticeSet[];
  profile: Profile;
  hasOpenedStrategies?: boolean;
  completedStrategies?: number[];
}

export const SUBJECTS: ReadonlyArray<{ id: Subject; title: string; subtitle: string; icon: string }> = [
  { id: 'english', title: 'English', subtitle: 'Verbal aptitude', icon: 'Aa' },
  { id: 'math', title: 'Mathematics', subtitle: 'Quantitative ability', icon: '∑' },
  { id: 'science', title: 'Science', subtitle: 'Scientific ability', icon: '⚛' },
];

export const STARTER_SET_LIMIT = SUBJECTS.length;
export const INITIAL_STARS = 60;
export const SET_SIZE = 20;
export const SET_COST = 20;
export const REWARDED_STARS = 5;

export function newSnapshot(): AppSnapshot {
  return {
    userId: crypto.randomUUID().replaceAll('-', ''),
    stars: INITIAL_STARS,
    isPro: false,
    progressResetUsed: false,
    starterSetsUsed: 0,
    starterSubjectsUsed: [],
    pendingSubject: null,
    seenQuestionIds: [],
    sets: [],
    profile: { nickname: 'Future Scientist', campus: '' },
    hasOpenedStrategies: false,
    completedStrategies: [],
  };
}
