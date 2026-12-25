import { expect, Page, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pq-e2e-ad-consent', 'true');
  });
  await page.goto('/?e2e=1');
  await expect(page.getByRole('heading', { name: 'Choose your next quest' })).toBeVisible();
  await expect(page.getByTestId('brand-logo')).toBeVisible();
});

test('renders a lightweight atom and DNA background without pointer interaction', async ({ page }) => {
  const canvas = page.getByTestId('background-network');
  await expect(canvas).toHaveAttribute('data-status', 'ready');
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    pointerEvents: getComputedStyle(element).pointerEvents,
    position: getComputedStyle(element).position,
    zIndex: getComputedStyle(element).zIndex,
    hasDrawing: [...element.getContext('2d')!.getImageData(0, 0, element.width, element.height).data]
      .some((value, index) => index % 4 === 3 && value > 0),
  }));
  expect(canvasState.width).toBeGreaterThan(0);
  expect(canvasState.height).toBeGreaterThan(0);
  expect(canvasState.hasDrawing).toBeTruthy();
  expect(canvasState.pointerEvents).toBe('none');
  expect(canvasState.position).toBe('fixed');
  expect(canvasState.zIndex).toBe('0');
  await expect(page.locator('.main-content')).toHaveCSS('z-index', '1');

  await page.mouse.click(24, 115);
  await expect(canvas).not.toHaveAttribute('data-interaction-count');
  await expect(page.getByTestId('start-english')).toBeEnabled();
});

test('unified Cloudflare Worker keeps the homepage and serves the Angular app and API', async ({ request }) => {
  const homepage = await request.get('http://127.0.0.1:8788/');
  expect(homepage.ok()).toBeTruthy();
  expect(await homepage.text()).toContain('PSHS National Competitive Examination Mock Reviewer');

  const appRedirect = await request.get('http://127.0.0.1:8788/app', { maxRedirects: 0 });
  expect(appRedirect.status()).toBe(308);
  expect(appRedirect.headers().location).toMatch(/\/app\/$/);

  const appPage = await request.get('http://127.0.0.1:8788/app/');
  expect(appPage.ok()).toBeTruthy();
  const appHtml = await appPage.text();
  expect(appHtml).toContain('<base href="/app/">');
  const bundlePath = appHtml.match(/src="([^"]+\.js)"/)?.[1];
  expect(bundlePath).toBeTruthy();
  const bundle = await request.get(new URL(bundlePath!, appPage.url()).toString());
  expect(bundle.ok()).toBeTruthy();
  expect(bundle.headers()['content-type']).toContain('javascript');

  const deepLink = await request.get('http://127.0.0.1:8788/app/lab');
  expect(deepLink.ok()).toBeTruthy();
  expect(await deepLink.text()).toContain('<base href="/app/">');

  const analysis = await request.post('http://127.0.0.1:8788/api/lab/deep-analyze', {
    data: { topicScores: [{ subject: 'english', topic: 'Vocabulary', correct: 8, total: 20 }] },
  });
  expect(analysis.ok()).toBeTruthy();
  const analysisBody = (await analysis.json()) as {
    focusAreas: Array<{ subject: string; topic: string; accuracy: number; practiceDrill: string }>;
  };
  expect(analysisBody.focusAreas).toHaveLength(1);
  expect(analysisBody.focusAreas[0].practiceDrill).toContain('Vocabulary');
});

test('keeps the brand clear of system insets and fits narrow phone headers', async ({ page }) => {
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 780 });
    const layout = await page.evaluate(() => {
      const header = document.querySelector('.topbar')!.getBoundingClientRect();
      const brand = document.querySelector('.brand')!.getBoundingClientRect();
      const actions = document.querySelector('.topbar-right')!.getBoundingClientRect();
      const content = document.querySelector('.main-content')!.getBoundingClientRect();
      const card = document.querySelector('.subject-card')!;
      const identity = card.querySelector('.subject-identity')!.getBoundingClientRect();
      const icon = card.querySelector('.subject-icon')!.getBoundingClientRect();
      const heading = card.querySelector('.subject-heading')!.getBoundingClientRect();
      const identityLeft = identity.left;
      const identityRight = identity.right;
      const stats = card.querySelector('.subject-stats')!.getBoundingClientRect();
      const sets = card.querySelector('.subject-stats div:first-child')!.getBoundingClientRect();
      const accuracy = card.querySelector('.subject-stats div:last-child')!.getBoundingClientRect();
      return {
        headerBottom: header.bottom,
        brandLeft: brand.left,
        brandRight: brand.right,
        actionsLeft: actions.left,
        contentTop: content.top,
        viewportWidth: document.documentElement.clientWidth,
        headerPaddingTop: Number.parseFloat(getComputedStyle(document.querySelector('.topbar')!).paddingTop),
        identityTop: identity.top,
        identityBottom: identity.bottom,
        identityLeft,
        identityRight,
        iconRight: icon.right,
        iconTop: icon.top,
        headingTop: heading.top,
        headingLeft: heading.left,
        headingRight: heading.right,
        statsLeft: stats.left,
        statsRight: stats.right,
        setsLeft: sets.left,
        accuracyRight: accuracy.right,
      };
    });
    expect(layout.headerPaddingTop).toBeGreaterThanOrEqual(0);
    expect(layout.brandLeft).toBeGreaterThanOrEqual(0);
    expect(layout.brandRight).toBeLessThan(layout.actionsLeft);
    expect(layout.actionsLeft).toBeLessThan(layout.viewportWidth);
    expect(layout.contentTop).toBeGreaterThanOrEqual(layout.headerBottom);
    expect(layout.iconRight).toBeLessThanOrEqual(layout.headingLeft);
    expect(layout.identityLeft).toBeLessThanOrEqual(layout.headingLeft);
    expect(layout.identityRight).toBeGreaterThanOrEqual(layout.headingRight);
    expect(Math.abs(layout.iconTop - layout.headingTop)).toBeLessThan(10);
    expect(layout.identityTop).toBeLessThan(layout.identityBottom);
    expect(layout.setsLeft).toBeLessThan(layout.accuracyRight);
    expect(layout.accuracyRight).toBeCloseTo(layout.statsRight, 0);
    expect(layout.statsLeft).toBeLessThan(layout.setsLeft + 1);
  }
});

function installQuestionSetMock(page: Page) {
  let setNumber = 0;
  return page.route('**/api/questions/generate', async (route) => {
    const body = route.request().postDataJSON() as { subject: string; seenQuestionIds: string[] };
    const seen = new Set(body.seenQuestionIds);
    const currentSet = ++setNumber;
    const questions = Array.from({ length: 20 }, (_, index) => {
      const id = `e2e-${body.subject}-${currentSet}-${index}`;
      if (seen.has(id)) throw new Error(`The frontend requested an already-seen question: ${id}`);
      return {
        id,
        subject: body.subject,
        topic: body.subject === 'math' ? 'Algebraic Thinking' : body.subject === 'science' ? 'Scientific Inquiry' : 'Vocabulary and Verbal Reasoning',
        prompt: `Practice question ${index + 1}`,
        options: ['Correct answer', 'Incorrect answer', 'Another answer', 'Last answer'],
        correctIndex: 0,
        explanation: 'The answer key marks option A as correct for this practice item.',
      };
    });
    await route.fulfill({ json: { setId: `e2e-set-${currentSet}`, subject: body.subject, questions } });
  });
}

async function completeSet(page: Page): Promise<void> {
  for (let index = 0; index < 20; index++) {
    await page.getByTestId('answer-0').click();
    await page.getByTestId('submit-answer').click();
    await page.getByTestId('next-question').click();
  }
}

test('analyzes one completed subject, celebrates strengths, and recommends remaining subjects', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('tab-lab').click();
  await expect(page.getByRole('button', { name: 'Analyze my progress' })).toBeDisabled();
  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-english').click();
  await completeSet(page);
  await page.getByTestId('tab-lab').click();
  await expect(page.getByRole('button', { name: 'Analyze my progress' })).toBeEnabled();
  await page.getByRole('button', { name: 'Analyze my progress' }).click();

  await expect(page.getByTestId('analysis-summary')).toContainText('Complete the remaining subject quests for a fuller readiness picture');
  await expect(page.getByTestId('positive-english')).toContainText('English 100%');
  await expect(page.getByTestId('unfinished-quest')).toContainText('Mathematics and Science quests');
  await expect(page.getByTestId('lab-recommendations')).toContainText('NCE pacing tip');
});

test('averages every completed quest and gives full three-subject feedback', async ({ page }) => {
  const completedSets = [
    { subject: 'english', id: 'set-english-first', correctCount: 18 },
    { subject: 'english', id: 'set-english-additional', correctCount: 10 },
    { subject: 'math', id: 'set-math-first', correctCount: 12 },
    { subject: 'science', id: 'set-science-first', correctCount: 18 },
  ].map(({ subject, id, correctCount }) => ({
    id,
    subject,
    questions: Array.from({ length: 20 }, (_, index) => ({
      id: `${id}-question-${index}`,
      subject,
      topic: subject === 'math' ? 'Algebraic Thinking' : subject === 'science' ? 'Scientific Inquiry' : 'Vocabulary and Verbal Reasoning',
      prompt: `Practice question ${index + 1}`,
      options: ['Correct answer', 'Incorrect answer', 'Another answer', 'Last answer'],
      correctIndex: 0,
      explanation: 'Practice explanation.',
    })),
    createdAt: Date.now(),
    isStarter: id.endsWith('first'),
    status: 'completed',
    currentIndex: 19,
    selectedIndex: null,
    selectedAnswers: Array(20).fill(0),
    answered: Array(20).fill(true),
    correct: Array.from({ length: 20 }, (_, index) => index < correctCount),
    completedAt: Date.now(),
  }));
  const snapshot = {
    userId: 'all-quest-average-e2e',
    stars: 0,
    isPro: false,
    progressResetUsed: false,
    starterSetsUsed: 3,
    starterSubjectsUsed: ['english', 'math', 'science'],
    pendingSubject: null,
    seenQuestionIds: completedSets.flatMap((set) => set.questions.map((question) => question.id)),
    sets: completedSets,
    profile: { nickname: 'Future Scientist', campus: '' },
  };
  await page.evaluate(async (savedSnapshot) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pisayquest-lab', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('snapshots', 'readwrite');
      transaction.objectStore('snapshots').put(savedSnapshot, 'primary');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }, snapshot);
  await page.reload();
  await page.getByTestId('tab-lab').click();
  await page.getByRole('button', { name: 'Analyze my progress' }).click();

  await expect(page.getByTestId('analysis-summary')).toContainText('average accuracy is 73%');
  await expect(page.getByTestId('analysis-summary')).toContainText('ready to take on the PSHS NCE ahead');
  await expect(page.getByTestId('analysis-coverage')).toContainText('4 completed quests');
  await expect(page.getByTestId('analysis-coverage')).toContainText('including additional quests');
  await expect(page.getByTestId('analysis-subject-english')).toContainText('28 correct out of 40 answers');
  await expect(page.getByTestId('analysis-subject-math')).toContainText('12 correct out of 20 answers');
  await expect(page.getByTestId('analysis-subject-science')).toContainText('18 correct out of 20 answers');
  await expect(page.getByTestId('growth-math')).toContainText('Mathematics 60%');
});

test('grants one free set per subject and locks used subjects without 20 Stars', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('60');
  await page.getByTestId('tab-quest').click();

  await expect(page.getByTestId('starter-note')).toContainText('Start free: 3/3');
  await expect(page.getByTestId('start-english')).toBeEnabled();
  await page.getByTestId('start-english').click();
  await completeSet(page);
  await page.getByTestId('another-math').click();
  await completeSet(page);
  await page.getByTestId('another-science').click();
  await completeSet(page);
  await page.getByTestId('another-same-subject').click();
  await expect(page.getByTestId('starter-note')).toContainText('Start free: 0/3');
  for (const subject of ['english', 'math', 'science']) {
    await expect(page.getByTestId(`start-${subject}`)).toBeDisabled();
    await expect(page.getByTestId(`get-stars-${subject}`)).toBeVisible();
  }
  await expect(page.getByTestId('starter-note')).toContainText('Start free: 0/3');
});

test('keeps an unanswered subject quest active without using its free set', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('answer-0')).toBeVisible();
  const firstQuestion = await page.getByTestId('question-prompt').textContent();
  await page.getByRole('button', { name: '← Subjects' }).click();

  await expect(page.getByTestId('starter-note')).toContainText('Start free: 2/3');
  await expect(page.getByTestId('active-quest-english')).toBeVisible();
  await expect(page.getByTestId('start-english')).toContainText('Resume active quest · Question 1');
  await expect(page.getByTestId('start-english')).toBeEnabled();
  await expect(page.getByTestId('subject-graph-english')).toHaveCount(0);
  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('question-prompt')).toHaveText(firstQuestion ?? '');

  await page.getByTestId('answer-0').click();
  await page.getByTestId('submit-answer').click();
  await page.getByRole('button', { name: '← Subjects' }).click();
  await expect(page.getByTestId('starter-note')).toContainText('Start free: 2/3');
  await expect(page.getByTestId('active-quest-english')).toBeVisible();
});

test('allows another subject quest while preserving each active quest for resume', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await page.getByRole('button', { name: '← Subjects' }).click();

  await expect(page.getByTestId('active-quest-english')).toBeVisible();
  await expect(page.getByTestId('start-math')).toBeEnabled();
  await page.getByTestId('start-math').click();
  await expect(page.getByTestId('question-prompt')).toHaveText('Practice question 1');
  await page.getByTestId('answer-0').click();
  await page.getByTestId('submit-answer').click();
  await page.getByRole('button', { name: '← Subjects' }).click();

  await expect(page.getByTestId('active-quest-english')).toBeVisible();
  await expect(page.getByTestId('active-quest-math')).toBeVisible();
  await expect(page.getByTestId('starter-note')).toContainText('Start free: 2/3');
  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('question-prompt')).toHaveText('Practice question 1');
  await expect(page.getByTestId('answer-feedback')).toHaveCount(0);
  await page.getByRole('button', { name: '← Subjects' }).click();
  await page.getByTestId('start-math').click();
});wait expect(page.getByTestId('answer-feedback')).toBeVisible();
});

test('shows active quest progress on the subject card and Quest navigation returns to subjects', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await page.getByTestId('answer-0').click();
  await page.getByTestId('submit-answer').click();
  await page.getByTestId('next-question').click();
  await expect(page.getByTestId('question-prompt')).toHaveText('Practice question 2');

  await page.getByTestId('tab-quest').click();
  const progress = page.getByTestId('subject-progress-english');
  await expect(progress).toContainText('QUESTION 2 OF 20');
  await expect(progress).toContainText('10%');
  await expect(progress.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10');
  await expect(page.getByTestId('active-quest-english')).toBeVisible();

  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('question-prompt')).toHaveText('Practice question 2');
});

test('keeps subject quest buttons aligned below card links', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await completeSet(page);
  await page.getByTestId('another-math').click();
  await page.getByRole('button', { name: '← Subjects' }).click();

  const englishCard = page.getByTestId('start-english').locator('..');
  await expect(englishCard.getByRole('button', { name: 'Review latest set' })).toBeVisible();
  await expect(englishCard.locator('button').last()).toHaveAttribute('data-testid', 'start-english');

  const buttonBottoms = await Promise.all(
    ['english', 'math', 'science'].map(async (subject) => {
      const box = await page.getByTestId(`start-${subject}`).boundingBox();
      return box ? box.y + box.height : NaN;
    }),
  );
  expect(buttonBottoms.every(Number.isFinite)).toBe(true);
  expect(Math.max(...buttonBottoms) - Math.min(...buttonBottoms)).toBeLessThan(1);
});

test('deducts 20 Stars only when an already-free subject starts a paid set', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('answer-0')).toBeVisible();
  await completeSet(page);

  await page.getByTestId('tab-credits').click();
  for (let ad = 0; ad < 4; ad++) await page.getByTestId('watch-ad').click();
  await expect(page.getByTestId('star-balance')).toContainText('20');
  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('answer-0')).toBeVisible();
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('20');
  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-english').click();
  await page.getByTestId('answer-0').click();
  await page.getByTestId('submit-answer').click();

  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('0');
});

test('development controls allow unlimited quest starts and resetting local quest progress', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('development-tools')).toBeVisible();
  await page.getByTestId('dev-unlimited-toggle').check();
  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-english').click();
  await page.getByRole('button', { name: '← Subjects' }).click();
  await expect(page.getByTestId('start-english')).toBeEnabled();

  await page.getByTestId('tab-credits').click();
  await page.getByTestId('dev-reset-progress').click();
  await page.getByTestId('tab-quest').click();
  await expect(page.getByTestId('starter-note')).toContainText('Start free: 3/3');
  await expect(page.getByTestId('start-english')).toBeEnabled();
});

test('redeems a valid Pro promo through the Worker API', async ({ page }) => {
  await page.route('**/api/promos/redeem', async (route) => {
    const body = route.request().postDataJSON() as { userId: string; promoCode: string };
    expect(body.userId).toBeTruthy();
    expect(body.promoCode).toBe('PQ-DEV-PRO-2027');
    await route.fulfill({ json: { redeemed: true, isPro: true } });
  });
  await page.getByTestId('tab-credits').click();
  await page.getByTestId('promo-code-input').fill('PQ-DEV-PRO-2027');
  await page.getByTestId('redeem-promo').click();
  await expect(page.getByTestId('credits-notice')).toContainText('Promo redeemed');
  await expect(page.locator('.pro-badge')).toContainText('PRO MEMBER');
});

test('resets Lab progress with confirmation while preserving the Star balance', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('tab-credits').click();
  await page.getByTestId('watch-ad').click();
  await expect(page.getByTestId('star-balance')).toContainText('5');

  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-english').click();
  for (let index = 0; index < 20; index++) {
    await page.getByTestId('answer-0').click();
    await page.getByTestId('submit-answer').click();
    await page.getByTestId('next-question').click();
  }
  await page.getByTestId('tab-lab').click();
  await expect(page.getByTestId('subject-graph-english')).toContainText('20 answered');
  await expect(page.getByTestId('reset-progress-section')).toContainText('Star balance, Pro access, and profile will stay unchanged');

  await page.getByTestId('reset-progress').click();
  await page.getByTestId('cancel-reset-progress').click();
  await expect(page.getByTestId('subject-graph-english')).toContainText('20 answered');

  await page.getByTestId('reset-progress').click();
  await page.getByTestId('confirm-reset-progress').click();
  await expect(page.getByTestId('reset-progress-notice')).toContainText('Your Stars, Pro access, and profile were kept');
  await expect(page.getByTestId('subject-graph-english')).toContainText('0 answered');
  await expect(page.locator('.summary-stat').nth(2)).toContainText('0');
  await page.reload();
  await page.getByTestId('tab-lab').click();
  await expect(page.getByTestId('reset-progress')).toBeDisabled();
  await expect(page.getByTestId('reset-limit-notice')).toContainText('Upgrade to Pro for unlimited resets');
  await expect(page.getByTestId('upgrade-pro-from-reset')).toBeVisible();
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('5');

  await page.route('**/api/promos/redeem', async (route) => {
    await route.fulfill({ json: { redeemed: true, isPro: true } });
  });
  await page.getByTestId('tab-lab').click();
  await page.getByTestId('upgrade-pro-from-reset').click();
  await page.getByTestId('promo-code-input').fill('PRO-TEST');
  await page.getByTestId('redeem-promo').click();
  await expect(page.locator('.pro-badge')).toContainText('PRO MEMBER');
  await page.getByTestId('tab-lab').click();
  await expect(page.getByTestId('reset-progress')).toBeEnabled();
  await page.getByTestId('reset-progress').click();
  await page.getByTestId('confirm-reset-progress').click();
  await expect(page.getByTestId('reset-progress')).toBeEnabled();
  await page.getByTestId('reset-progress').click();
  await page.getByTestId('confirm-reset-progress').click();
  await expect(page.getByTestId('reset-progress')).toBeEnabled();
});

test('suggests remaining subjects after completing the English test', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  await completeSet(page);
  await page.getByTestId('another-math').click();
  await expect(page.getByTestId('answer-0')).toBeVisible();
  await page.getByRole('button', { name: '← Subjects' }).click();
  await expect(page.getByTestId('remaining-subject-suggestion')).toContainText('English quest complete');
  await expect(page.getByTestId('suggest-science')).toContainText('Start Science test · Free');
});

test('awards five Stars per completed rewarded video and saves the wallet locally', async ({ page }) => {
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('60');
  await page.getByTestId('watch-ad').click();
  await expect(page.getByTestId('star-balance')).toContainText('65');
  await page.reload();
  await page.getByTestId('tab-credits').click();
  await expect(page.getByTestId('star-balance')).toContainText('65');
});

test('shows a referenced passage with its questions before the question prompt', async ({ page }) => {
  const passage =
    'Bioluminescence is the natural production and emission of light by a living organism. Commonly observed in deep-sea creatures such as anglerfish, jellyfish, and certain species of squid, as well as terrestrial fireflies, this phenomenon results from a chemical reaction involving a light-emitting molecule called luciferin and an enzyme known as luciferase.';
  await page.route('**/api/questions/generate', async (route) => {
    const body = route.request().postDataJSON() as { subject: string };
    const questions = Array.from({ length: 20 }, (_, index) => ({
      id: `passage-e2e-${index}`,
      subject: body.subject,
      topic: 'Reading Comprehension',
      prompt: index === 0 ? 'What is the primary subject of Passage 1?' : `Question ${index + 1}`,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanation: 'Practice explanation.',
      ...(index === 0
        ? {
            passageNumber: 1,
            passageStartQuestion: 51,
            passageEndQuestion: 56,
            passageContent: passage,
          }
        : {}),
    }));
    await route.fulfill({ json: { setId: 'passage-e2e-set', subject: body.subject, questions } });
  });

  await page.getByTestId('start-english').click();
  await expect(page.getByTestId('question-passage')).toContainText('PASSAGE 1');
  await expect(page.getByTestId('question-passage')).toContainText(passage);
  await expect(page.getByTestId('question-prompt')).toContainText('What is the primary subject of Passage 1?');
  const passagePrecedesPrompt = await page.getByTestId('question-passage').evaluate((passageElement) => {
    const prompt = document.querySelector('[data-testid="question-prompt"]');
    return Boolean(prompt && (passageElement.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(passagePrecedesPrompt).toBe(true);
});

test('restores a missing passage on a previously saved active question', async ({ page }) => {
  const questions = Array.from({ length: 20 }, (_, index) => ({
    id: `set-f-english-${String(index + 54).padStart(3, '0')}`,
    subject: 'english',
    topic: index === 7 ? 'Reading Comp (Passage F2)' : 'Sentence Structure',
    prompt: index === 7
      ? 'The relationship between analog and digital clocks in Passage F2 is presented as:'
      : `Question ${index + 1}`,
    options: ['Bitter rivals', 'Complementary skills useful in everyday and exam situations', 'Identical mechanisms', 'Obsolete inventions'],
    correctIndex: 1,
    explanation: 'Practice explanation.',
  }));
  const snapshot = {
    userId: 'legacy-active-set-user',
    stars: 0,
    isPro: false,
    progressResetUsed: false,
    starterSetsUsed: 1,
    starterSubjectsUsed: ['english'],
    pendingSubject: null,
    seenQuestionIds: questions.map((question) => question.id),
    sets: [{
      id: 'legacy-active-english-set',
      subject: 'english',
      questions,
      createdAt: Date.now(),
      isStarter: true,
      status: 'active',
      currentIndex: 7,
      selectedIndex: null,
      selectedAnswers: Array(20).fill(-1),
      answered: Array(20).fill(false),
      correct: Array(20).fill(false),
    }],
    profile: { nickname: 'Future Scientist', campus: '' },
  };
  await page.evaluate(async (savedSnapshot) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pisayquest-lab', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('snapshots', 'readwrite');
      transaction.objectStore('snapshots').put(savedSnapshot, 'primary');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }, snapshot);
  await page.reload();

  await expect(page.getByTestId('question-prompt')).toContainText(
    'The relationship between analog and digital clocks in Passage F2 is presented as:',
  );
  await expect(page.getByTestId('question-passage')).toContainText(
    'Analog clocks use rotating hands to show time continuously around a dial',
  );
  await expect(page.getByTestId('question-passage')).toContainText(
    'from classrooms to exam halls.',
  );
});

test('shows immediate green and red answer feedback and renders the Lab graphs', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('tab-lab').click();
  await expect(page.getByRole('button', { name: 'Analyze my progress' })).toBeDisabled();
  await expect(page.getByTestId('analysis-unavailable')).toContainText('any one 20-item subject quest');
  await page.getByTestId('tab-quest').click();
  await page.getByTestId('start-science').click();
  await page.getByTestId('answer-1').click();
  await page.getByTestId('submit-answer').click();
  await expect(page.getByTestId('answer-feedback')).toContainText('Not quite');
  await expect(page.getByTestId('answer-0')).toHaveClass(/answer-correct/);
  await expect(page.getByTestId('answer-1')).toHaveClass(/answer-wrong/);

  await page.getByTestId('next-question').click();
  for (let index = 1; index < 20; index++) {
    await page.getByTestId('answer-0').click();
    await page.getByTestId('submit-answer').click();
    await expect(page.getByTestId('answer-feedback')).toContainText('Correct');
    await page.getByTestId('next-question').click();
  }
  await expect(page.getByTestId('set-complete')).toContainText('95%');
  await expect(page.getByTestId('set-complete')).toContainText('Thank you for completing the test');
  await expect(page.getByTestId('another-same-subject')).toBeVisible();
  await expect(page.getByTestId('another-math')).toBeVisible();
  await expect(page.getByTestId('another-english')).toBeVisible();
  await page.getByTestId('completion-lab').click();
  await expect(page.getByTestId('subject-graph-science')).toContainText('95%');
  await expect(page.getByTestId('share-card-preview')).toHaveCount(0);
  await page.getByTestId('share-progress-science').click();
  await expect(page.getByTestId('share-composer')).toBeVisible();
  await expect(page.getByTestId('share-card-preview')).toBeVisible();
  await expect(page.getByTestId('share-layout-post')).toHaveClass(/selected/);
  expect(await page.getByTestId('share-card-preview').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1080, 1350]);
  await page.getByTestId('share-layout-story').click();
  await expect.poll(() => page.getByTestId('share-card-preview').evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1920);
  await page.getByTestId('share-theme-dark').click();
  await expect(page.getByTestId('share-theme-dark')).toHaveClass(/selected/);
  await expect(page.getByTestId('share-facebook')).toBeVisible();
  await expect(page.getByTestId('share-x')).toBeVisible();
  await expect(page.getByTestId('share-instagram')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('download-share-card').click();
  const progressCard = await downloadPromise;
  expect(progressCard.suggestedFilename()).toBe('pisayquest-science-progress.png');
  await expect(page.getByTestId('share-notice')).toContainText('Progress card image saved');
  await page.getByTestId('close-share-composer').click();
  await expect(page.getByTestId('share-card-preview')).toHaveCount(0);
  await page.getByRole('button', { name: 'Analyze my progress' }).click();
  await expect(page.getByTestId('lab-recommendations')).toContainText('NCE pacing tip');
  await expect(page.getByTestId('analysis-summary')).toContainText('Complete the remaining subject quests');
  await expect(page.getByTestId('positive-science')).toContainText('Science 95%');
  await expect(page.getByTestId('unfinished-quest')).toContainText('English and Mathematics quests');
});

test('announces five-answer streak milestones and celebrates a perfect set', async ({ page }) => {
  await installQuestionSetMock(page);
  await page.getByTestId('start-english').click();
  for (let index = 0; index < 20; index++) {
    await page.getByTestId('answer-0').click();
    await page.getByTestId('submit-answer').click();
    if ([4, 9, 14, 19].includes(index)) {
      const expected = index === 19
        ? '20 correct answers in a row'
        : `${index + 1} correct answers in a row`;
      await expect(page.getByTestId('streak-celebration')).toContainText(expected);
    }
    await page.getByTestId('next-question').click();
  }
  await expect(page.getByTestId('set-complete')).toContainText('Congratulations');
  await expect(page.getByTestId('set-complete')).toContainText('100%');
  await expect(page.getByTestId('perfect-confetti')).toBeVisible();
  await expect(page.getByTestId('perfect-share-card-preview')).toHaveCount(0);
  await page.getByTestId('share-perfect-quest').click();
  const shareComposer = page.getByTestId('perfect-share-composer');
  await expect(shareComposer).toBeVisible();
  expect(await shareComposer.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(248, 250, 252)');
  expect(await shareComposer.evaluate((element) => getComputedStyle(element).borderTopColor)).toBe('rgb(219, 228, 236)');
  await expect(page.getByTestId('perfect-share-card-preview')).toBeVisible();
  await expect(page.getByTestId('perfect-share-card-preview')).toHaveAttribute('alt', 'PisayQuest Lab perfect quest achievement card');
  expect(
    await page.getByTestId('perfect-share-card-preview').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]),
  ).toEqual([1080, 1350]);
  expect(await page.getByTestId('perfect-share-layout-post').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(207, 250, 254)');
  expect(await page.getByTestId('download-perfect-share-card').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(14, 116, 144)');
  await page.getByTestId('perfect-share-layout-story').click();
  await expect.poll(() =>
    page.getByTestId('perfect-share-card-preview').evaluate((image: HTMLImageElement) => image.naturalHeight),
  ).toBe(1920);
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('download-perfect-share-card').click();
  const perfectCard = await downloadPromise;
  expect(perfectCard.suggestedFilename()).toBe('pisayquest-perfect-english.png');
  await expect(page.getByTestId('perfect-share-notice')).toContainText('card image saved');
  await page.getByTestId('close-perfect-share').click();
  await expect(page.getByTestId('perfect-share-card-preview')).toHaveCount(0);
  await expect(page.getByTestId('another-same-subject')).toBeVisible();
  await expect(page.getByTestId('another-math')).toBeVisible();
  await expect(page.getByTestId('another-science')).toBeVisible();
  await expect(page.getByTestId('completion-lab')).toBeVisible();
});

test('Worker issues exactly 20 unique questions on each request', async ({ request }) => {
  const userId = `pw-${randomUUID().replaceAll('-', '')}`;
  const firstResponse = await request.post('http://127.0.0.1:8787/api/questions/generate', {
    data: { userId, subject: 'science', seenQuestionIds: [] },
  });
  expect(firstResponse.ok()).toBeTruthy();
  const first = (await firstResponse.json()) as {
    questions: Array<{ id: string; options: string[]; correctIndex: number }>;
  };
  expect(first.questions).toHaveLength(20);
  expect(new Set(first.questions.map((question) => question.id)).size).toBe(20);
  expect(first.questions.every((question) => question.options.length === 4)).toBeTruthy();
  const answerCounts = [0, 0, 0, 0];
  let answerRun = 1;
  for (let index = 0; index < first.questions.length; index++) {
    const question = first.questions[index];
    expect(question.correctIndex).toBeGreaterThanOrEqual(0);
    expect(question.correctIndex).toBeLessThan(4);
    expect(new Set(question.options).size).toBe(4);
    answerCounts[question.correctIndex]++;
    if (index > 0) {
      answerRun = question.correctIndex === first.questions[index - 1].correctIndex ? answerRun + 1 : 1;
      expect(answerRun).toBeLessThanOrEqual(2);
    }
  }
  expect(answerCounts).toEqual([5, 5, 5, 5]);

  const secondResponse = await request.post('http://127.0.0.1:8787/api/questions/generate', {
    data: {
      userId,
      subject: 'science',
      seenQuestionIds: first.questions.map((question) => question.id),
    },
  });
  expect(secondResponse.ok()).toBeTruthy();
  const second = (await secondResponse.json()) as { questions: Array<{ id: string }> };
  expect(second.questions).toHaveLength(20);
  expect(second.questions.some((question) => first.questions.some((previous) => previous.id === question.id))).toBeFalsy();
});

test('Worker serves the newly seeded D, E, and F question sets', async ({ request }) => {
  for (const targetSet of ['d', 'e', 'f']) {
    const seenQuestionIds = ['a', 'b', 'c', 'd', 'e', 'f']
      .filter((set) => set !== targetSet)
      .flatMap((set) =>
        Array.from({ length: 100 }, (_, index) =>
          `set-${set}-science-${String(index + 1).padStart(3, '0')}`,
        ),
      );
    const response = await request.post('http://127.0.0.1:8787/api/questions/generate', {
      data: {
        userId: `seed-${targetSet}-${randomUUID().replaceAll('-', '')}`,
        subject: 'science',
        seenQuestionIds,
      },
    });
    expect(response.ok()).toBeTruthy();
    const result = (await response.json()) as { questions: Array<{ id: string }> };
    expect(result.questions).toHaveLength(20);
    expect(result.questions.every((question) => question.id.startsWith(`set-${targetSet}-science-`))).toBeTruthy();
  }
});

test('Worker attaches seeded passage content to every question in its range', async ({ request }) => {
  const allowedIds = new Set([
    ...Array.from({ length: 14 }, (_, index) => `set-a-english-${String(index + 1).padStart(3, '0')}`),
    ...Array.from({ length: 6 }, (_, index) => `set-a-english-${String(index + 51).padStart(3, '0')}`),
  ]);
  const excludedIds = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((set) =>
    Array.from({ length: 100 }, (_, index) => `set-${set}-english-${String(index + 1).padStart(3, '0')}`)
      .filter((id) => !allowedIds.has(id)),
  );
  const response = await request.post('http://127.0.0.1:8787/api/questions/generate', {
    data: {
      userId: `passage-${randomUUID().replaceAll('-', '')}`,
      subject: 'english',
      seenQuestionIds: excludedIds,
    },
  });
  expect(response.ok()).toBeTruthy();
  const result = (await response.json()) as {
    questions: Array<{
      id: string;
      passageNumber: number | null;
      passageStartQuestion: number | null;
      passageEndQuestion: number | null;
      passageContent: string | null;
    }>;
  };
  expect(result.questions).toHaveLength(20);
  const passageQuestions = result.questions.filter((question) => question.passageNumber === 1);
  expect(passageQuestions).toHaveLength(6);
  expect(passageQuestions.every((question) =>
    question.passageStartQuestion === 51 &&
    question.passageEndQuestion === 56 &&
    question.passageContent?.includes('almost zero thermal waste'),
  )).toBeTruthy();
});

test('Worker attaches the complete text-bank passage to every question in its range', async ({ request }) => {
  const allowedIds = new Set([
    ...Array.from({ length: 14 }, (_, index) => `set-f-english-${String(index + 1).padStart(3, '0')}`),
    ...Array.from({ length: 6 }, (_, index) => `set-f-english-${String(index + 57).padStart(3, '0')}`),
  ]);
  const excludedIds = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((set) =>
    Array.from({ length: 100 }, (_, index) => `set-${set}-english-${String(index + 1).padStart(3, '0')}`)
      .filter((id) => !allowedIds.has(id)),
  );
  const response = await request.post('http://127.0.0.1:8787/api/questions/generate', {
    data: {
      userId: `passage-f2-${randomUUID().replaceAll('-', '')}`,
      subject: 'english',
      seenQuestionIds: excludedIds,
    },
  });
  expect(response.ok()).toBeTruthy();
  const result = (await response.json()) as {
    questions: Array<{
      id: string;
      passageNumber: number | null;
      passageStartQuestion: number | null;
      passageEndQuestion: number | null;
      passageContent: string | null;
    }>;
  };
  expect(result.questions).toHaveLength(20);
  const passageQuestions = result.questions.filter((question) => question.passageNumber === 2);
  expect(passageQuestions).toHaveLength(6);
  expect(passageQuestions.every((question) =>
    question.id >= 'set-f-english-057' &&
    question.id <= 'set-f-english-062' &&
    question.passageStartQuestion === 57 &&
    question.passageEndQuestion === 62 &&
    question.passageContent?.includes('Analog clocks use rotating hands') &&
    question.passageContent?.includes('exam halls'),
  )).toBeTruthy();
});

test('Worker validates promo redemption and handles an unconfigured service', async ({ request }) => {
  const invalidRequest = await request.post('http://127.0.0.1:8787/api/promos/redeem', {
    data: { userId: 'valid-user', promoCode: 'x' },
  });
  expect(invalidRequest.status()).toBe(400);

  const unconfiguredRequest = await request.post('http://127.0.0.1:8787/api/promos/redeem', {
    data: { userId: `promo-${randomUUID().replaceAll('-', '')}`, promoCode: 'NOT-A-REAL-CODE' },
  });
  expect([404, 503]).toContain(unconfiguredRequest.status());

  const localPromoUser = `local-promo-${randomUUID().replaceAll('-', '')}`;
  const validPromoRequest = await request.post('http://127.0.0.1:8787/api/promos/redeem', {
    data: { userId: localPromoUser, promoCode: 'PQ-DEV-PRO-2027' },
  });
  if (validPromoRequest.ok()) {
    expect(await validPromoRequest.json()).toMatchObject({ redeemed: true, isPro: true, alreadyRedeemed: false });
    const repeatedRedemption = await request.post('http://127.0.0.1:8787/api/promos/redeem', {
      data: { userId: localPromoUser, promoCode: 'PQ-DEV-PRO-2027' },
    });
    expect(await repeatedRedemption.json()).toMatchObject({ redeemed: true, isPro: true, alreadyRedeemed: true });
  } else {
    expect([404, 503]).toContain(validPromoRequest.status());
  }
});

test('displays Test-Taking Skills Strategies card in Lab with indicators and opens interactive strategy page', async ({ page }) => {
  await page.getByTestId('tab-lab').click();
  await expect(page.getByTestId('readiness-card')).toBeVisible();
  await expect(page.getByTestId('readiness-tag')).toContainText('Not Started');

  await expect(page.getByTestId('strategies-card')).toBeVisible();
  await expect(page.getByTestId('strategies-tag')).toContainText('Unread');

  await page.getByTestId('strategies-card').click();
  await expect(page.getByTestId('flask-hero')).toBeVisible();
  await expect(page.getByTestId('checklist-slider')).toBeVisible();
  await expect(page.getByTestId('checklist-toggle-1')).toBeVisible();

  await page.getByTestId('checklist-toggle-1').click();
  await page.getByTestId('back-to-lab').click();

  await expect(page.getByTestId('strategies-tag')).toContainText('Not Finished');
});
