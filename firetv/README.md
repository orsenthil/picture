# Fire TV apps

Self-contained and separate from the backend, the extension and `ui/`. Both apps just show
`https://picture.learntosolveit.com/?tv=1`; the TV behaviour (slideshow, remote keys, settings)
lives in the shared UI (`ui/js/tv-mode.js`), so a change there reaches both apps without a new release.

| Folder | Platform | Status |
|---|---|---|
| `android/` | Fire OS (Android), e.g. Fire TV Cube 3rd gen | builds; to be tested on a device |
| `vega/` | Vega OS (React Native) | not started |

## Android app (`android/`)

Java, a single `MainActivity` hosting a `WebView`. Only the INTERNET permission. Back closes the
page's settings first (`window.tvHandleBack()`), then exits. If the page can't load there is a Retry screen
(auto-retry every 30 s).

Needs JDK 21 (the Android Gradle plugin doesn't support newer ones; `.mise.toml` pins it) and the Android SDK
(`platforms;android-34`, `build-tools;34.0.0`), with `ANDROID_HOME` set or `sdk.dir` in `local.properties`.

```bash
cd firetv/android
./gradlew assembleDebug          # app/build/outputs/apk/debug/app-debug.apk
adb connect <fire-tv-ip>:5555    # Settings > My Fire TV > Developer Options > ADB debugging
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Release builds are signed from `keystore.properties` (git-ignored: `storeFile`, `storePassword`, `keyAlias`,
`keyPassword`) or the `FIRETV_KEYSTORE_FILE`, `FIRETV_KEYSTORE_PASSWORD`, `FIRETV_KEY_ALIAS`, `FIRETV_KEY_PASSWORD`
environment variables: `./gradlew assembleRelease`. Never commit the keystore.

### Notes from testing on a Fire TV Cube (3rd gen, Fire OS 9)

- **User agent:** the stock WebView user agent (`...; AFTGAZL Build/...; wv) ... Version/4.0 ...`) gets a 403 from
  Wikimedia, so Wikipedia pictures never load. `MainActivity` sends a plain Android Chrome user agent instead.
  The app opens `?tv=1`, so TV mode does not rely on the `AFT` token.
- **Page size:** on a 4K Cube the WebView reports a 960x540 CSS viewport at a device pixel ratio of 4.
- **Remote debugging:** the app's WebView can be inspected over `adb`:
  `adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof com.learntosolveit.pictureoftheday.firetv)`,
  then open `http://localhost:9222/json` or `chrome://inspect`.
- **Sending remote keys:** `adb shell input keyevent KEYCODE_DPAD_RIGHT` (also `_LEFT`, `_UP`, `_DOWN`, `_CENTER`, `KEYCODE_BACK`).

