import { registerPlugin } from '@capacitor/core';

export interface NativeAdData {
  loaded: boolean;
  headline?: string | null;
  body?: string | null;
  callToAction?: string | null;
  advertiser?: string | null;
  store?: string | null;
  price?: string | null;
  starRating?: number | null;
  iconUrl?: string | null;
}

export interface AdMobPlugin {
  showRewarded(): Promise<{ rewardEarned: boolean; rewardType?: string; rewardAmount?: number }>;
  showBanner(options?: { bottomOffsetDp?: number }): Promise<{ shown: boolean }>;
  hideBanner(): Promise<{ hidden: boolean }>;
  showInterstitial(): Promise<{ shown: boolean }>;
  loadNativeAd(): Promise<NativeAdData>;
  performNativeAdClick(): Promise<{ clicked: boolean }>;
}

export interface NativePurchase {
  products: string[];
  purchaseToken: string;
  purchaseState: number;
  isAcknowledged: boolean;
}

export interface PlayBillingPlugin {
  queryProducts(options: { productIds: string[] }): Promise<{
    products: Array<{ productId: string; title: string; description: string; formattedPrice: string | null }>;
  }>;
  launchPurchase(options: { productId: string }): Promise<{ responseCode: number; debugMessage: string }>;
  restorePurchases(): Promise<{ purchases: NativePurchase[] }>;
  acknowledge(options: { purchaseToken: string }): Promise<{ success: boolean }>;
  consume(options: { purchaseToken: string }): Promise<{ purchaseToken: string }>;
  addListener(
    eventName: 'purchaseUpdated' | 'purchaseError' | 'billingReady' | 'billingDisconnected',
    listener: (event: { purchases?: NativePurchase[]; message?: string; ready?: boolean }) => void,
  ): Promise<{ remove(): Promise<void> }>;
}

export const AdMob = registerPlugin<AdMobPlugin>('AdMob');
export const PlayBilling = registerPlugin<PlayBillingPlugin>('PlayBilling');

export const PRODUCTS = {
  stars60: 'stars_60',
  stars120: 'stars_120',
  stars240: 'stars_240',
  stars480: 'stars_480',
  stars900: 'stars_900',
  stars50: 'stars_50',
  stars150: 'stars_150',
  pro: 'pro_ad_free',
} as const;
