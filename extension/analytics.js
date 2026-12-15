// Usage statistics for the extension: one Google Analytics 4 "page_view" per new tab.
//
// Extension pages cannot load Google's gtag.js (Chrome Manifest V3 forbids remotely hosted
// code), so the event is sent straight to GA4's Measurement Protocol. It goes to the same
// property (Measurement ID) as the website, so existing reports keep working.
//
// Needs CONFIG.ANALYTICS_MEASUREMENT_ID and CONFIG.ANALYTICS_API_SECRET (config.production.js);
// the local-development config leaves the secret empty, so nothing is sent while developing.
(function () {
    const ENDPOINT = 'https://www.google-analytics.com/mp/collect';
    const CLIENT_ID_KEY = 'analytics_client_id';
    const SESSION_KEY = 'analytics_session';          // JSON: {id, last} (seconds)
    const SESSION_TIMEOUT_SECONDS = 30 * 60;          // GA4's default session timeout

    // Anonymous, random, stored only in this browser; never tied to anything personal
    function getClientId() {
        let id = localStorage.getItem(CLIENT_ID_KEY);
        if (!id) {
            id = crypto.randomUUID();
            localStorage.setItem(CLIENT_ID_KEY, id);
        }
        return id;
    }

    // A new tab within 30 minutes of the last one belongs to the same session
    function getSessionId(nowSeconds) {
        let session = null;
        try {
            session = JSON.parse(localStorage.getItem(SESSION_KEY));
        } catch (e) {
            session = null;
        }
        if (!session || !session.id || nowSeconds - session.last > SESSION_TIMEOUT_SECONDS) {
            session = { id: String(nowSeconds), last: nowSeconds };
        }
        session.last = nowSeconds;
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        return session.id;
    }

    function getExtensionVersion() {
        try {
            const api = globalThis.chrome || globalThis.browser;
            return api.runtime.getManifest().version;
        } catch (e) {
            return 'unknown';
        }
    }

    function buildPayload(nowSeconds) {
        return {
            client_id: getClientId(),
            events: [{
                name: 'page_view',
                params: {
                    page_location: location.href,
                    page_title: document.title,
                    session_id: getSessionId(nowSeconds),
                    engagement_time_msec: 100,        // GA4 needs this for the event to count as active
                    extension_version: getExtensionVersion()
                }
            }]
        };
    }

    // Firefox lets people decline optional data collection when they install the extension.
    // Chrome has no such setting, so there is nothing to check there.
    async function userAllowsCollection() {
        try {
            const api = globalThis.browser;
            if (api && api.permissions && api.permissions.contains) {
                return await api.permissions.contains({ data_collection: ['technicalAndInteraction'] });
            }
        } catch (e) {
            // This browser does not know about data collection permissions
        }
        return true;
    }

    async function sendPageView() {
        const config = (typeof CONFIG !== 'undefined') ? CONFIG : {};
        if (!config.ANALYTICS_MEASUREMENT_ID || !config.ANALYTICS_API_SECRET) {
            return false;
        }
        if (!(await userAllowsCollection())) {
            return false;
        }
        const url = `${ENDPOINT}?measurement_id=${encodeURIComponent(config.ANALYTICS_MEASUREMENT_ID)}` +
                    `&api_secret=${encodeURIComponent(config.ANALYTICS_API_SECRET)}`;
        try {
            // no-cors + a plain-text body: a "simple" request, so no CORS preflight is needed
            await fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                keepalive: true,
                body: JSON.stringify(buildPayload(Math.floor(Date.now() / 1000)))
            });
            return true;
        } catch (e) {
            return false;   // statistics must never get in the way of the page
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { buildPayload, getClientId, getSessionId, userAllowsCollection, sendPageView };
    } else {
        sendPageView();
    }
})();
