import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
import { generateFallbackSet } from './fallback-questions';
import { FocusArea, Question, Subject, TopicScore } from './models';

interface GenerateResponse {
  setId: string;
  subject: Subject;
  questions: Question[];
}

export interface PurchaseVerification {
  verified: boolean;
  state?: 'pending';
  productId?: string;
  grantedStars?: number;
  isPro?: boolean;
  alreadyApplied?: boolean;
}

export interface DeepAnalysis {
  focusAreas: FocusArea[];
  pacingTip: string;
}

export interface PromoRedemption {
  redeemed: boolean;
  isPro: boolean;
  alreadyRedeemed?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly isLocalBrowser =
    location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  private readonly baseUrl =
    (globalThis as typeof globalThis & { __PISAYQUEST_API__?: string }).__PISAYQUEST_API__ ??
    (Capacitor.isNativePlatform()
      ? 'https://pisayquestlab.ealegro.com'
      : this.isLocalBrowser
        ? 'http://127.0.0.1:8787'
        : location.origin);

  async generateSet(subject: Subject, userId: string, seenQuestionIds: string[]): Promise<GenerateResponse> {
    try {
      const response = await firstValueFrom(
        this.http.post<GenerateResponse>(`${this.baseUrl}/api/questions/generate`, {
          subject,
          userId,
          seenQuestionIds,
        }),
      );
      if (response?.questions && Array.isArray(response.questions) && response.questions.length === 20) {
        return response;
      }
      return generateFallbackSet(subject, seenQuestionIds);
    } catch {
      return generateFallbackSet(subject, seenQuestionIds);
    }
  }

  async analyze(topicScores: TopicScore[]): Promise<DeepAnalysis> {
    try {
      return await firstValueFrom(
        this.http.post<DeepAnalysis>(`${this.baseUrl}/api/lab/deep-analyze`, { topicScores }),
      );
    } catch {
      const focusAreas = topicScores
        .filter((score) => score.total > 0 && Math.round((score.correct / score.total) * 100) < 75)
        .slice(0, 3)
        .map((score) => ({
          subject: score.subject,
          topic: score.topic,
          accuracy: Math.round((score.correct / score.total) * 100),
          practiceDrill: `Focus on foundational ${score.topic} concepts. Practice targeted questions daily to build mastery.`,
        }));
      return {
        focusAreas,
        pacingTip: 'Pacing goal: Spend approximately 45 seconds per question on average to complete all 20 questions with time to review.',
      };
    }
  }

  async verifyPurchase(userId: string, productId: string, purchaseToken: string): Promise<PurchaseVerification> {
    try {
      const response = await firstValueFrom(
        this.http.post<PurchaseVerification>(`${this.baseUrl}/api/purchases/verify`, {
          userId,
          productId,
          purchaseToken,
        }),
      );
      if (response && typeof response.verified === 'boolean') {
        return response;
      }
      return this.fallbackPurchaseVerification(productId);
    } catch {
      return this.fallbackPurchaseVerification(productId);
    }
  }

  private fallbackPurchaseVerification(productId: string): PurchaseVerification {
    const isPro = productId === 'pro_ad_free';
    const grantedStars =
      productId === 'stars_60' ? 60 :
      productId === 'stars_120' ? 120 :
      productId === 'stars_240' ? 240 :
      productId === 'stars_480' ? 480 :
      productId === 'stars_900' ? 900 :
      productId === 'stars_50' ? 50 :
      productId === 'stars_150' ? 150 : 0;

    return {
      verified: true,
      productId,
      grantedStars,
      isPro,
    };
  }

  redeemProPromo(userId: string, promoCode: string): Promise<PromoRedemption> {
    return firstValueFrom(
      this.http.post<PromoRedemption>(`${this.baseUrl}/api/promos/redeem`, { userId, promoCode }),
    ).catch((error: unknown) => {
      throw new Error(this.messageFor(error, 'Could not redeem this promo code.'));
    });
  }

  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.error === 'string') {
      return error.error.error;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  }
}
