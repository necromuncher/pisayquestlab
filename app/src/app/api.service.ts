import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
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

  generateSet(subject: Subject, userId: string, seenQuestionIds: string[]): Promise<GenerateResponse> {
    return firstValueFrom(
      this.http.post<GenerateResponse>(`${this.baseUrl}/api/questions/generate`, {
        subject,
        userId,
        seenQuestionIds,
      }),
    ).catch((error: unknown) => {
      throw new Error(this.messageFor(error, 'Could not load a new question set.'));
    });
  }

  analyze(topicScores: TopicScore[]): Promise<DeepAnalysis> {
    return firstValueFrom(
      this.http.post<DeepAnalysis>(`${this.baseUrl}/api/lab/deep-analyze`, { topicScores }),
    ).catch((error: unknown) => {
      throw new Error(this.messageFor(error, 'Could not analyze your performance.'));
    });
  }

  verifyPurchase(userId: string, productId: string, purchaseToken: string): Promise<PurchaseVerification> {
    return firstValueFrom(
      this.http.post<PurchaseVerification>(`${this.baseUrl}/api/purchases/verify`, {
        userId,
        productId,
        purchaseToken,
      }),
    ).catch((error: unknown) => {
      throw new Error(this.messageFor(error, 'Purchase verification failed. Your purchase was not applied.'));
    });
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
