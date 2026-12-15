import {WebView} from '@amazon-devices/webview';
import {
  WebViewMethods,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewMessageEvent,
  WebViewNavigationEvent,
} from '@amazon-devices/webview/dist/types/WebViewTypes';
import {
  useHideSplashScreenCallback,
  usePreventHideSplashScreen,
} from '@amazon-devices/react-native-kepler';
import * as React from 'react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {BackHandler, Pressable, StyleSheet, Text, View} from 'react-native';
import {
  ASK_PAGE_FOR_BACK_JS,
  RETRY_DELAY_MS,
  START_URL,
  USER_AGENT,
} from './config';

/**
 * Shows the Picture of the Day site in TV mode full screen. All the TV behaviour (slideshow,
 * remote keys, settings) lives in the web page; this app only hosts it, handles Back, and shows
 * a retry screen when the page cannot be loaded.
 */
export const App = () => {
  const webRef = useRef<WebViewMethods>(null);
  const [failed, setFailed] = useState(false);
  const [buttonFocused, setButtonFocused] = useState(false);
  // Changing the key mounts a fresh WebView: the way to "reload" after a failure
  const [attempt, setAttempt] = useState(0);

  // Keep the splash screen up until the first page has loaded
  usePreventHideSplashScreen();
  const hideSplashScreen = useHideSplashScreenCallback();

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt(n => n + 1);
  }, []);

  // Back: first let the page close its settings panel; exit only when it had nothing to close.
  // (allowSystemKeyEvents is left off so the page does not also see Back as a key press.)
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (failed) {
        BackHandler.exitApp();
      } else {
        webRef.current?.injectJavaScript(ASK_PAGE_FOR_BACK_JS);
      }
      return true;
    });
    return () => subscription.remove();
  }, [failed]);

  // Try again on its own while the error screen is showing
  useEffect(() => {
    if (!failed) {
      return undefined;
    }
    const timer = setTimeout(retry, RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [failed, retry]);

  const onMessage = (event: WebViewMessageEvent) => {
    if (event.nativeEvent.data !== 'true') {
      BackHandler.exitApp();
    }
  };

  const showError = () => {
    setFailed(true);
    hideSplashScreen();
  };

  return (
    <View style={styles.container}>
      {!failed && (
        <WebView
          key={attempt}
          ref={webRef}
          style={styles.webview}
          domStorageEnabled
          hasTVPreferredFocus
          javaScriptEnabled
          mixedContentMode="never"
          userAgent={USER_AGENT}
          source={{uri: START_URL}}
          onMessage={onMessage}
          onLoad={(_event: WebViewNavigationEvent) => hideSplashScreen()}
          onError={(_event: WebViewErrorEvent) => showError()}
          onHttpError={({nativeEvent}: WebViewHttpErrorEvent) => {
            // A missing picture is the page's business; only a failure of the page itself matters
            if (nativeEvent.isMainFrame) {
              showError();
            }
          }}
        />
      )}
      {failed && (
        <View style={styles.error}>
          <Text style={styles.errorTitle}>Can't reach Picture of the Day</Text>
          <Text style={styles.errorMessage}>
            Check the internet connection. We will try again in a moment.
          </Text>
          <Pressable
            hasTVPreferredFocus
            focusable
            onPress={retry}
            onFocus={() => setButtonFocused(true)}
            onBlur={() => setButtonFocused(false)}
            style={[styles.button, buttonFocused && styles.buttonFocused]}>
            <Text style={styles.buttonText}>Try again now</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

// Styles for layout, which are necessary for proper focus behavior
const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000000'},
  webview: {backgroundColor: '#000000'},
  error: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  errorTitle: {color: '#FFFFFF', fontSize: 34},
  errorMessage: {color: '#B0B0B0', fontSize: 22, marginTop: 16},
  button: {
    marginTop: 32,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#333333',
    borderWidth: 4,
    borderColor: 'transparent',
  },
  buttonFocused: {borderColor: '#6BB3FF'},
  buttonText: {color: '#FFFFFF', fontSize: 22},
});
