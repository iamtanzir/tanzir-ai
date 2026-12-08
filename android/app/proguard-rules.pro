# Mr.Robot — R8 / resource-shrinker rules.
#
# Capacitor loads plugins by reflecting over annotated classes, and the JNI
# bridge in LlamaNativePlugin resolves methods with @JavascriptInterface. Any
# renaming there breaks the native engine silently, so keep the whole app
# package and every Capacitor plugin surface intact; the shrinker still strips
# the unused halves of AppCompat / Core / CoordinatorLayout, which is where the
# bulk of the size win comes from.

-keep class ai.tanzir.mrrobot.** { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * implements java.io.Serializable { *; }

# Capacitor's Bridge + WebView plumbing uses reflection and annotations.
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**

# Keep annotations/attributes R8 needs for the reflection above and readable
# stack traces in release crash reports.
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod, SourceFile, LineNumberTable
-renamesourcefileattribute SourceFile
