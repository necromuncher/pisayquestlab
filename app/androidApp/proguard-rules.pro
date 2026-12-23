# Keep Capacitor framework and plugin annotations
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class com.getcapacitor.** { *; }

# Keep app native bridges
-keep class com.ealegro.pisayquestlab.nativebridge.** { *; }

# Keep WebView JavaScript interfaces
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Google Play Billing Library
-keep class com.android.billingclient.** { *; }

# Keep Google Play Services Ads / AdMob
-keep class com.google.android.gms.ads.** { *; }
-keep interface com.google.android.gms.ads.** { *; }

# Preserve stack trace line numbers for crash reporting
-keepattributes SourceFile,LineNumberTable
