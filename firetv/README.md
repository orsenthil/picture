# Fire TV apps

Self-contained and separate from the backend, the extension and `ui/`. Both apps just show
`https://picture.learntosolveit.com/?tv=1`; the TV behaviour (slideshow, remote keys, settings)
lives in the shared UI (`ui/js/tv-mode.js`), so a change there reaches both apps without a new release.

| Folder | Platform | Status |
|---|---|---|
| `android/` | Fire OS (Android), e.g. Fire TV Cube 3rd gen | builds; to be tested on a device |
| `vega/` | Vega OS (React Native for Vega) | builds and packages; not run on a device yet |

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

### Use it as the screensaver (Fire OS only, optional)

The Android app also contains a screensaver service (`PictureDream`) that plays the same slideshow when the
TV is idle; any remote key ends it. Fire TV's Settings -> Screen Saver only lists Amazon's own choices, so
switch it on once from a computer with ADB (the TV's Developer Options must allow ADB debugging):

```bash
adb shell settings put secure screensaver_components com.learntosolveit.pictureoftheday.firetv/.PictureDream
# back to Amazon's screensaver:
adb shell settings put secure screensaver_components com.amazon.ftv.screensaver/.app.services.ScreensaverService
```

The screensaver starts after the TV's own "Start Time" delay (Settings -> Display & Sounds -> Screen Saver;
stored in `system screen_off_timeout`). To test quickly, set it to 60000 ms, leave the TV alone for about
90 seconds, then put it back (300000 is five minutes). It cannot be started from the command line:
`service call dreams` is refused for the shell user. Tested on the Cube (Fire OS 9): it started by itself,
showed a picture with its caption, and a key press returned to the home screen. Vega has no equivalent here.

## Vega app (`vega/`)

React Native for Vega (RN 0.83), one screen: the Vega `WebView` on the same TV mode page. Same behaviour as the Android app:
Back asks the page to close its settings first (`window.tvHandleBack()` over `injectJavaScript`/`onMessage`) and exits only
when it had nothing to close; a retry screen (auto-retry every 30 s) when the page can't load; a plain Chrome user agent
(Wikimedia rejects the stock WebView one). `allowSystemKeyEvents` is off on purpose, so the page doesn't also see Back
as a key press. Generated from the SDK's `vegaWebview` template; the app logic is `src/App.tsx` and `src/config.ts`.

Needs the Vega SDK (`curl -fsSL https://sdk-installer.vega.labcollab.net/get_vvm.sh | bash`, then `source ~/vega/env`) and Node 20+.

```bash
cd firetv/vega
npm install
npm test                  # Jest (the Vega React Native package is interface-only off the device, so it is mocked)
npm run lint && npx tsc --noEmit
npm run build:release     # build/private/kepler/@amazon-devices/pictureoftheday/0.1/vega/<arch>/Release/*.vpkg
vega device list          # a Fire TV Stick in developer mode (Settings > My Fire TV > Developer Options)
vega run-app <path-to-the-matching-.vpkg>
```

Not verified on a device: **the Vega Virtual Device does not include the WebView module** (installing fails with
"Module dependency not found: /com.amazon.kepler.webview_4"), so a WebView app can only be run on a physical
Vega Fire TV Stick. The build, manifest validation, type check, lint and the Jest tests pass here.
Use an increasing `--build-number` for every Appstore upload (`manifest.toml`).

