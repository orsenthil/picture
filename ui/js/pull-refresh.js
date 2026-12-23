// Pull to refresh: swiping down from the top of the screen reloads the picture.
// The page is a fixed, non-scrolling layout, so the browser's own gesture never fires.

const PULL_REFRESH_DISTANCE = 100;   // px of downward drag needed
const PULL_REFRESH_EDGE = 0.5;       // gesture must start in the top half of the screen

let pullStartY = null;
let pullStartX = null;
let pullTriggered = false;

function isPullRefreshIgnored(target) {
    return !!(target && target.closest &&
        target.closest('#settingsPanel, select, input, button, a'));
}

document.addEventListener('touchstart', (e) => {
    pullStartY = null;
    pullTriggered = false;
    if (e.touches.length !== 1 || isPullRefreshIgnored(e.target)) return;
    const touch = e.touches[0];
    if (touch.clientY > window.innerHeight * PULL_REFRESH_EDGE) return;
    pullStartY = touch.clientY;
    pullStartX = touch.clientX;
}, { passive: true });

document.addEventListener('touchmove', (e) => {
    if (pullStartY === null || pullTriggered || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dy = touch.clientY - pullStartY;
    const dx = Math.abs(touch.clientX - pullStartX);
    if (dy > PULL_REFRESH_DISTANCE && dy > dx * 1.5) {
        pullTriggered = true;
        // Drop the cached picture so the reload fetches fresh data
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(CACHE_DATE_KEY);
        window.location.reload();
    }
}, { passive: true });

document.addEventListener('touchend', () => { pullStartY = null; }, { passive: true });
document.addEventListener('touchcancel', () => { pullStartY = null; }, { passive: true });
