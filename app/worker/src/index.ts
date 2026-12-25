interface Env {
  DB: D1Database;
  ANDROID_PACKAGE_NAME: string;
  CORS_ORIGINS: string;
  PLAY_SERVICE_ACCOUNT_JSON: string;
  PRO_PROMO_CODE?: string;
}

type Subject = "english" | "math" | "science";

interface QuestionRow {
  id: string;
  subject: Subject;
  topic: string;
  prompt: string;
  options_json: string;
  correct_index: number;
  explanation: string;
  passage_number: number | null;
  passage_start_question: number | null;
  passage_end_question: number | null;
  passage_content: string | null;
}

interface GoogleAccessToken {
  token: string;
  expiresAt: number;
}

let cachedAccessToken: GoogleAccessToken | undefined;

const PRODUCT_IDS = new Set([
  "stars_60", "stars_120", "stars_240", "stars_480", "stars_900",
  "stars_50", "stars_150", "pro_ad_free"
]);
const SUBJECTS = new Set<Subject>(["english", "math", "science"]);
const MAX_EXCLUSION_IDS = 1000;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return corsResponse(request, env, null, 204);
    }

    try {
      let response: Response;
      if (request.method === "GET" && url.pathname === "/health") {
        response = json({ status: "ok" });
      } else if (request.method === "POST" && url.pathname === "/api/questions/generate") {
        response = await generateQuestions(request, env);
      } else if (request.method === "POST" && url.pathname === "/api/purchases/verify") {
        response = await verifyPurchase(request, env);
      } else if (request.method === "POST" && url.pathname === "/api/promos/redeem") {
        response = await redeemProPromo(request, env);
      } else if (request.method === "POST" && url.pathname === "/api/lab/deep-analyze") {
        response = await deepAnalyze(request);
      } else {
        response = json({ error: "Not found." }, 404);
      }
      return corsResponse(request, env, response);
    } catch (error) {
      console.error("Unhandled API request error", error);
      return corsResponse(request, env, json({ error: "The request could not be completed." }, 500));
    }
  },
};

async function generateQuestions(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: "Request body must be valid JSON." }, 400);

  const subject = body.subject;
  const userId = body.userId;
  const seenQuestionIds = body.seenQuestionIds;
  if (typeof subject !== "string" || !SUBJECTS.has(subject as Subject)) {
    return json({ error: "subject must be english, math, or science." }, 400);
  }
  if (typeof userId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return json({ error: "A valid userId is required." }, 400);
  }
  if (
    !Array.isArray(seenQuestionIds) ||
    seenQuestionIds.length > MAX_EXCLUSION_IDS ||
    seenQuestionIds.some((id) => typeof id !== "string" || id.length > 128)
  ) {
    return json({ error: `seenQuestionIds must contain at most ${MAX_EXCLUSION_IDS} string IDs.` }, 400);
  }

  const excludedIds = [...new Set(seenQuestionIds as string[])];
  const query = env.DB.prepare(
    `SELECT q.id, q.subject, q.topic, q.prompt, q.options_json, q.correct_index, q.explanation,
            q.passage_number, q.passage_start_question, q.passage_end_question, q.passage_content
     FROM questions q
     WHERE q.subject = ?
       AND NOT EXISTS (
         SELECT 1 FROM issued_questions i
         WHERE i.user_id = ? AND i.question_id = q.id
       )
       AND q.id NOT IN (SELECT value FROM json_each(?))
     ORDER BY RANDOM()
     LIMIT 20`,
  ).bind(subject, userId, JSON.stringify(excludedIds));
  const { results } = await query.all<QuestionRow>();
  if (results.length < 20) {
    return json(
      { error: "Not enough unseen questions are available.", available: results.length, required: 20 },
      409,
    );
  }

  const selected = results.slice(0, 20);
  const inserts = selected.map((question) =>
    env.DB.prepare(
      "INSERT OR IGNORE INTO issued_questions (user_id, question_id) VALUES (?, ?)",
    ).bind(userId, question.id),
  );
  const insertResults = await env.DB.batch(inserts);
  if (insertResults.some((result) => result.meta.changes !== 1)) {
    return json({ error: "Question set conflicted with another request; retry with refreshed exclusions." }, 409);
  }

  const answerPositions = createBalancedAnswerPositions(selected.length);
  const questions = selected.map((question, index) => {
    const options = parseOptions(question.options_json);
    if (!Number.isInteger(question.correct_index) || question.correct_index < 0 || question.correct_index >= options.length) {
      throw new Error(`Question ${question.id} has an invalid correct answer index.`);
    }
    const correctAnswer = options[question.correct_index];
    const distractors = shuffle(options.filter((_, optionIndex) => optionIndex !== question.correct_index));
    const correctIndex = answerPositions[index];
    if (correctAnswer === undefined || correctIndex === undefined) {
      throw new Error(`Question ${question.id} could not be randomized.`);
    }
    distractors.splice(correctIndex, 0, correctAnswer);
    return {
      id: question.id,
      subject: question.subject,
      topic: question.topic,
      prompt: question.prompt,
      options: distractors,
      correctIndex,
      explanation: question.explanation,
      passageNumber: question.passage_number,
      passageStartQuestion: question.passage_start_question,
      passageEndQuestion: question.passage_end_question,
      passageContent: question.passage_content,
    };
  });
  return json({ setId: crypto.randomUUID(), subject, questions });
}

async function verifyPurchase(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: "Request body must be valid JSON." }, 400);
  const productId = body.productId;
  const purchaseToken = body.purchaseToken;
  const userId = body.userId;
  if (typeof productId !== "string" || !PRODUCT_IDS.has(productId)) {
    return json({ error: "Unknown productId." }, 400);
  }
  if (typeof userId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return json({ error: "A valid userId is required." }, 400);
  }
  if (typeof purchaseToken !== "string" || purchaseToken.length < 20 || purchaseToken.length > 4096) {
    return json({ error: "A valid purchaseToken is required." }, 400);
  }
  if (!env.PLAY_SERVICE_ACCOUNT_JSON || !env.ANDROID_PACKAGE_NAME) {
    return json({ error: "Play purchase verification is not configured." }, 503);
  }

  const existing = await env.DB.prepare(
    "SELECT user_id, product_id FROM verified_purchases WHERE purchase_token = ?",
  )
    .bind(purchaseToken)
    .first<{ user_id: string; product_id: string }>();
  if (existing) {
    if (existing.user_id !== userId || existing.product_id !== productId) {
      return json({ error: "This purchase has already been applied to a different account." }, 409);
    }
    return json({
      verified: true,
      productId,
      grantedStars: 0,
      isPro: productId === "pro_ad_free",
      alreadyApplied: true,
    });
  }

  const accessToken = await getGoogleAccessToken(env.PLAY_SERVICE_ACCOUNT_JSON);
  const endpoint = new URL(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${encodeURIComponent(env.ANDROID_PACKAGE_NAME)}/purchases/products/` +
      `${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`,
  );
  const result = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!result.ok) {
    console.warn("Google Play purchase lookup failed", result.status);
    return json({ error: "Google Play could not verify this purchase." }, 422);
  }

  const purchase = (await result.json()) as {
    purchaseState?: number;
    orderId?: string;
    purchaseTimeMillis?: string;
    acknowledgementState?: number;
    consumptionState?: number;
    productId?: string;
  };
  if (purchase.productId && purchase.productId !== productId) {
    return json({ error: "The receipt does not match the requested product." }, 422);
  }
  if (purchase.purchaseState === 2) {
    return json({ verified: false, state: "pending" }, 202);
  }
  if (purchase.purchaseState !== 0) {
    return json({ error: "The purchase is not in a completed state." }, 422);
  }

  const grantedStars =
    productId === "stars_60" ? 60 :
    productId === "stars_120" ? 120 :
    productId === "stars_240" ? 240 :
    productId === "stars_480" ? 480 :
    productId === "stars_900" ? 900 :
    productId === "stars_50" ? 50 :
    productId === "stars_150" ? 150 : 0;
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO user_entitlements (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING",
      ).bind(userId),
      env.DB.prepare(
        `INSERT INTO verified_purchases
          (purchase_token, user_id, product_id, granted_stars)
         VALUES (?, ?, ?, ?)`,
      ).bind(purchaseToken, userId, productId, grantedStars),
      env.DB.prepare(
        `UPDATE user_entitlements
         SET stars = stars + ?, is_pro = CASE WHEN ? = 1 THEN 1 ELSE is_pro END,
             updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
      ).bind(grantedStars, productId === "pro_ad_free" ? 1 : 0, userId),
    ]);
  } catch (error) {
    const winner = await env.DB.prepare(
      "SELECT user_id, product_id FROM verified_purchases WHERE purchase_token = ?",
    )
      .bind(purchaseToken)
      .first<{ user_id: string; product_id: string }>();
    if (!winner) throw error;
    if (winner.user_id !== userId || winner.product_id !== productId) {
      return json({ error: "This purchase has already been applied to a different account." }, 409);
    }
    return json({
      verified: true,
      productId,
      grantedStars: 0,
      isPro: productId === "pro_ad_free",
      alreadyApplied: true,
    });
  }

  return json({
    verified: true,
    productId,
    grantedStars,
    isPro: productId === "pro_ad_free",
    alreadyApplied: false,
    orderId: purchase.orderId ?? null,
    purchaseTimeMillis: purchase.purchaseTimeMillis ?? null,
    acknowledgementState: purchase.acknowledgementState ?? null,
    consumptionState: purchase.consumptionState ?? null,
  });
}

async function redeemProPromo(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: "Request body must be valid JSON." }, 400);
  const userId = body.userId;
  const promoCode = body.promoCode;
  if (typeof userId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return json({ error: "A valid userId is required." }, 400);
  }
  if (typeof promoCode !== "string" || promoCode.trim().length < 4 || promoCode.length > 80) {
    return json({ error: "Enter a valid promo code." }, 400);
  }
  if (!env.PRO_PROMO_CODE) {
    return json({ error: "Promo redemption is not configured." }, 503);
  }
  if (!constantTimeEqual(promoCode.trim().toUpperCase(), env.PRO_PROMO_CODE.trim().toUpperCase())) {
    return json({ error: "That promo code is invalid or expired." }, 404);
  }

  const existing = await env.DB.prepare(
    "SELECT is_pro FROM user_entitlements WHERE user_id = ?",
  ).bind(userId).first<{ is_pro: number }>();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO user_entitlements (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING",
    ).bind(userId),
    env.DB.prepare(
      "UPDATE user_entitlements SET is_pro = 1, pro_expires_at = datetime('now', '+30 days'), updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
    ).bind(userId),
  ]);
  return json({ redeemed: true, isPro: true, alreadyRedeemed: existing?.is_pro === 1 });
}

function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  let difference = leftBytes.length ^ rightBytes.length;
  const length = Math.max(leftBytes.length, rightBytes.length);
  for (let index = 0; index < length; index++) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }
  return difference === 0;
}

async function deepAnalyze(request: Request): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: "Request body must be valid JSON." }, 400);
  if (!Array.isArray(body.topicScores) || body.topicScores.length > 100) {
    return json({ error: "topicScores must be an array of at most 100 results." }, 400);
  }

  const scores = body.topicScores as unknown[];
  const validated: Array<{ subject: Subject; topic: string; correct: number; total: number }> = [];
  for (const value of scores) {
    if (!isRecord(value)) return json({ error: "Each topic score must be an object." }, 400);
    const { subject, topic, correct, total } = value;
    if (
      typeof subject !== "string" ||
      !SUBJECTS.has(subject as Subject) ||
      typeof topic !== "string" ||
      topic.trim().length === 0 ||
      topic.length > 100 ||
      !Number.isInteger(correct) ||
      !Number.isInteger(total) ||
      (correct as number) < 0 ||
      (total as number) < 1 ||
      (correct as number) > (total as number)
    ) {
      return json({ error: "A topic score has invalid subject, topic, correct, or total values." }, 400);
    }
    validated.push({ subject: subject as Subject, topic: topic.trim(), correct: correct as number, total: total as number });
  }

  const focusAreas = validated
    .map((score) => ({
      subject: score.subject,
      topic: score.topic,
      accuracy: Math.round((score.correct / score.total) * 100),
      practiceDrill: drillFor(score.subject, score.topic),
    }))
    .filter((score) => score.accuracy < 70)
    .sort((left, right) => left.accuracy - right.accuracy);

  return json({
    focusAreas,
    pacingTip:
      "Use timed 20-item practice sets. Keep a steady pace, flag difficult items, and return to them after answering the easier questions.",
  });
}

function drillFor(subject: Subject, topic: string): string {
  const drills: Record<Subject, string> = {
    english: `Review one ${topic} concept, then answer 10 short verbal-aptitude questions and explain each choice.`,
    math: `Work 5 untimed ${topic} examples step by step, then solve 10 similar questions against a time limit.`,
    science: `Summarize the key idea in ${topic}, then complete 10 application questions and explain the evidence.`,
  };
  return drills[subject];
}

async function getGoogleAccessToken(serviceAccountJson: string): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const account = JSON.parse(serviceAccountJson) as {
    client_email?: string;
    private_key?: string;
    token_uri?: string;
  };
  if (!account.client_email || !account.private_key) {
    throw new Error("PLAY_SERVICE_ACCOUNT_JSON is missing client_email or private_key.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: account.token_uri ?? "https://oauth2.googleapis.com/token",
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const unsignedToken = `${header}.${claim}`;
  const privateKey = await importPrivateKey(account.private_key);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken),
  );
  const assertion = `${unsignedToken}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
  const tokenUrl = account.token_uri ?? "https://oauth2.googleapis.com/token";
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) {
    throw new Error(`Google OAuth token request failed with status ${response.status}.`);
  }
  const payload = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) throw new Error("Google OAuth response did not contain an access token.");

  cachedAccessToken = {
    token: payload.access_token,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
  };
  return cachedAccessToken.token;
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const base64 = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const binary = atob(base64);
  const der = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

function base64UrlEncode(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function base64UrlEncodeBytes(value: Uint8Array): string {
  let binary = "";
  value.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function createBalancedAnswerPositions(size: number): number[] {
  const positions = Array.from({ length: size }, (_, index) => index % 4);
  for (let attempt = 0; attempt < 512; attempt++) {
    const shuffled = shuffle(positions);
    let longestRun = 1;
    let currentRun = 1;
    for (let index = 1; index < shuffled.length; index++) {
      currentRun = shuffled[index] === shuffled[index - 1] ? currentRun + 1 : 1;
      longestRun = Math.max(longestRun, currentRun);
    }
    if (longestRun <= 2) return shuffled;
  }

  throw new Error("Could not create a balanced answer-key sequence.");
}

function shuffle<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const randomValue = new Uint32Array(1);
    crypto.getRandomValues(randomValue);
    const swapIndex = randomValue[0]! % (index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function parseOptions(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 4 ||
    parsed.some((option) => typeof option !== "string")
  ) {
    throw new Error("Question options_json must contain exactly four strings.");
  }
  return parsed;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function corsResponse(
  request: Request,
  env: Env,
  response: Response | null,
  status?: number,
): Response {
  const headers = new Headers(response?.headers);
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  headers.set("access-control-allow-headers", "authorization, content-type");
  headers.set("vary", "Origin");
  const origin = request.headers.get("Origin");
  const allowedOrigins = env.CORS_ORIGINS.split(",").map((item) => item.trim());
  if (origin && allowedOrigins.includes(origin)) {
    headers.set("access-control-allow-origin", origin);
  }
  return new Response(response?.body ?? null, {
    status: status ?? response?.status ?? 204,
    headers,
  });
}
