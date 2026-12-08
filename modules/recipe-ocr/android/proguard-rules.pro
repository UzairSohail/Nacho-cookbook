# Keeps ML Kit working in the minified (R8) release build.
#
# ML Kit finds its parts by class name from the manifest and creates them by
# reflection. R8's full mode drops constructors nobody calls directly, so the
# release APK had registrars with no constructor: ML Kit couldn't create them
# and text recognition failed with a NullPointerException ("getClass() on a
# null object reference") on every picture.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_** { *; }
-keep class com.google.android.libraries.vision.** { *; }
