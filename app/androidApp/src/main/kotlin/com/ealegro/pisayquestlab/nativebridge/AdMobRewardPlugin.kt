package com.ealegro.pisayquestlab.nativebridge

import android.view.Gravity
import android.view.ViewGroup
import android.widget.FrameLayout
import com.ealegro.pisayquestlab.R
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import java.util.concurrent.atomic.AtomicBoolean

@CapacitorPlugin(name = "AdMob")
class AdMobRewardPlugin : Plugin() {
    private val adInProgress = AtomicBoolean(false)
    private val sdkReady = AtomicBoolean(false)
    private var bannerAdView: AdView? = null

    override fun load() {
        MobileAds.initialize(context) {
            sdkReady.set(true)
        }
    }

    @PluginMethod
    fun showRewarded(call: PluginCall) {
        if (!beginFullScreenAd(call)) return
        val rewardAmount = AtomicBoolean(false)
        var rewardType = ""
        var amount = 0

        RewardedAd.load(
            context,
            context.getString(R.string.admob_rewarded_ad_unit_id),
            AdRequest.Builder().build(),
            object : RewardedAdLoadCallback() {
                override fun onAdFailedToLoad(error: LoadAdError) {
                    adInProgress.set(false)
                    call.reject("Unable to load rewarded ad: ${error.message}")
                }

                override fun onAdLoaded(ad: RewardedAd) {
                    ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                        override fun onAdDismissedFullScreenContent() {
                            adInProgress.set(false)
                            call.resolve(
                                JSObject()
                                    .put("rewardEarned", rewardAmount.get())
                                    .put("rewardType", rewardType)
                                    .put("rewardAmount", amount)
                            )
                        }

                        override fun onAdFailedToShowFullScreenContent(error: com.google.android.gms.ads.AdError) {
                            adInProgress.set(false)
                            call.reject("Unable to show rewarded ad: ${error.message}")
                        }
                    }
                    ad.show(activity) { reward ->
                        rewardType = reward.type
                        amount = reward.amount
                        rewardAmount.set(true)
                    }
                }
            }
        )
    }

    @PluginMethod
    fun showInterstitial(call: PluginCall) {
        if (!beginFullScreenAd(call)) return

        InterstitialAd.load(
            context,
            context.getString(R.string.admob_interstitial_ad_unit_id),
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdFailedToLoad(error: LoadAdError) {
                    adInProgress.set(false)
                    call.reject("Unable to load interstitial ad: ${error.message}")
                }

                override fun onAdLoaded(ad: InterstitialAd) {
                    ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                        override fun onAdDismissedFullScreenContent() {
                            adInProgress.set(false)
                            call.resolve(JSObject().put("shown", true))
                        }

                        override fun onAdFailedToShowFullScreenContent(error: AdError) {
                            adInProgress.set(false)
                            call.reject("Unable to show interstitial ad: ${error.message}")
                        }
                    }
                    ad.show(activity)
                }
            }
        )
    }

    @PluginMethod
    fun showBanner(call: PluginCall) {
        if (!sdkReady.get()) {
            call.reject("The AdMob SDK is not ready yet.")
            return
        }
        val offsetDp = call.getInt("bottomOffsetDp") ?: 64
        if (offsetDp !in 0..256) {
            call.reject("bottomOffsetDp must be between 0 and 256.")
            return
        }

        activity.runOnUiThread {
            val root = activity.findViewById<ViewGroup>(android.R.id.content)
            bannerAdView?.let { existing ->
                (existing.parent as? ViewGroup)?.removeView(existing)
                existing.destroy()
            }
            val adView = AdView(context).apply {
                adUnitId = context.getString(R.string.admob_banner_ad_unit_id)
                setAdSize(AdSize.BANNER)
            }
            val bottomMargin = (offsetDp * context.resources.displayMetrics.density).toInt()
            root.addView(
                adView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                ).apply { this.bottomMargin = bottomMargin }
            )
            bannerAdView = adView
            adView.loadAd(AdRequest.Builder().build())
            call.resolve(JSObject().put("shown", true))
        }
    }

    @PluginMethod
    fun hideBanner(call: PluginCall) {
        activity.runOnUiThread {
            bannerAdView?.let { adView ->
                (adView.parent as? ViewGroup)?.removeView(adView)
                adView.destroy()
                bannerAdView = null
            }
            call.resolve(JSObject().put("hidden", true))
        }
    }

    private fun beginFullScreenAd(call: PluginCall): Boolean {
        if (!sdkReady.get()) {
            call.reject("The AdMob SDK is not ready yet.")
            return false
        }
        if (!adInProgress.compareAndSet(false, true)) {
            call.reject("A full-screen ad is already being prepared or shown.")
            return false
        }
        return true
    }
}
