// Web configuration: the page and the API share one origin.
// (The browser extension has its own extension/config.js.)

const CONFIG = {
    BACKEND_API_URL: window.location.origin + '/api'
};
