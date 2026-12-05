import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { AdMob } from './native-bridges';

@Injectable({ providedIn: 'root' })
export class RewardsService {
  async watchRewardedAd(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await AdMob.showRewarded();
      return result.rewardEarned === true;
    }
    if (
      !location.search.includes('e2e=1') ||
      !localStorage.getItem('pq-e2e-ad-consent')
    ) {
      throw new Error('Rewarded ads are available in the Android app.');
    }
    return true;
  }
}
