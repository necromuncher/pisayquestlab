# Keep Capacitor framework and plugin classes & constructors
-keep class * extends com.getcapacitor.Plugin { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    public <init>();
    public <init>(...);
    @com.getcapacitor.PluginMethod <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class com.getcapacitor.** { *; }

# Keep app native bridges
-keep class com.ealegro.pisayquestlab.nativebridge.** { *; }
-keepclassmembers class com.ealegro.pisayquestlab.nativebridge.** { *; }

# Keep WebView JavaScript interfaces
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Google Play Billing Library
-keep class com.android.billingclient.** { *; }
-keep interface com.android.billingclient.** { *; }

# Keep Google Play Services Ads / AdMob
-keep class com.google.android.gms.ads.** { *; }
-keep interface com.google.android.gms.ads.** { *; }

# Keep WorkManager Database and Entities
-keep class androidx.work.** { *; }
-keep class androidx.work.impl.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class androidx.sqlite.** { *; }
-dontwarn androidx.work.impl.background.systemalarm.*

# Preserve stack trace line numbers for crash reporting
-keepattributes SourceFile,LineNumberTable
