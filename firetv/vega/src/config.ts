// The page the app shows: the site's TV mode (see ui/js/tv-mode.js in the repository root).
export const START_URL = 'https://picture.learntosolveit.com/?tv=1';

// Wikimedia answers 403 to the stock WebView user agent (Wikipedia pictures never load in the
// Android app with it), so present a plain Chrome one. The page does not depend on the user agent:
// TV mode comes from "?tv=1".
export const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

// When the page cannot be loaded (no network) the app shows a message and tries again this often.
export const RETRY_DELAY_MS = 30000;

// Asks the page whether it used the Back key (it closes its settings panel first) and reports
// the answer back through onMessage; the app exits only when the page did not use it.
export const ASK_PAGE_FOR_BACK_JS =
  'window.ReactNativeWebView.postMessage(String(window.tvHandleBack ? window.tvHandleBack() : false)); true;';
