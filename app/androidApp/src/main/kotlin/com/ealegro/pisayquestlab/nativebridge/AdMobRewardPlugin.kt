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
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdLoader
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.nativead.NativeAd
import com.google.android.gms.ads.nativead.NativeAdOptions
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import java.util.concurrent.atomic.AtomicBoolean

@CapacitorPlugin(name = "AdMob")
class AdMobRewardPlugin : Plugin() {
    private val adInProgress = AtomicBoolean(false)
    private val sdkReady = AtomicBoolean(false)
    private var bannerAdView: AdView? = null
    private var currentNativeAd: NativeAd? = null

    override fun load() {
        activity.runOnUiThread {
            try {
                MobileAds.initialize(context) {
                    sdkReady.set(true)
                }
            } catch (_: Exception) {
                sdkReady.set(false)
            }
        }
    }

    @PluginMethod
    fun loadNativeAd(call: PluginCall) {
        if (!sdkReady.get()) {
            call.reject("The AdMob SDK is not ready yet.")
            return
        }
        activity.runOnUiThread {
            val adLoader = AdLoader.Builder(context, context.getString(R.string.admob_native_ad_unit_id))
                .forNativeAd { nativeAd ->
                    currentNativeAd?.destroy()
                    currentNativeAd = nativeAd
                    val response = JSObject().apply {
                        put("loaded", true)
                        put("headline", nativeAd.headline)
                        put("body", nativeAd.body)
                        put("callToAction", nativeAd.callToAction)
                        put("advertiser", nativeAd.advertiser)
                        put("store", nativeAd.store)
                        put("price", nativeAd.price)
                        put("starRating", nativeAd.starRating?.toDouble())
                        put("iconUrl", nativeAd.icon?.uri?.toString())
                    }
                    call.resolve(response)
                }
                .withAdListener(object : com.google.android.gms.ads.AdListener() {
                    override fun onAdFailedToLoad(error: LoadAdError) {
                        call.reject("Unable to load native ad: ${error.message}")
                    }
                })
                .withNativeAdOptions(NativeAdOptions.Builder().build())
                .build()

            adLoader.loadAd(AdRequest.Builder().build())
        }
    }

    @PluginMethod
    fun performNativeAdClick(call: PluginCall) {
        activity.runOnUiThread {
            currentNativeAd?.let {
                call.resolve(JSObject().put("clicked", true))
            } ?: call.reject("No native ad is currently loaded.")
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
        // Bottom banner is removed in favor of native in-content ads to prevent covering the navigation menu.
        activity.runOnUiThread {
            bannerAdView?.let { existing ->
                (existing.parent as? ViewGroup)?.removeView(existing)
                existing.destroy()
                bannerAdView = null
            }
            call.resolve(JSObject().put("shown", false))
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
