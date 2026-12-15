// TV mode: for screens driven by a remote control (Fire TV and similar).
//
// Turned on by "?tv=1" in the address (the Fire TV app opens the site that way) or by a Fire TV
// browser (its user agent contains "AFT<model>"); "?tv=0" forces it off. In TV mode:
//   - the pictures play as a slideshow over the recent pictures from every source;
//   - the remote works: left/right = previous/next picture, up/down = show/hide the description,
//     OK (Enter) or Menu = settings, play/pause = pause the slideshow, Back = close settings;
//   - text is larger, the settings are reachable with the D-pad, and mouse-only options are hidden.
// The Fire TV app calls window.tvHandleBack() on the Back button; it returns true when it used it.

const TV_HINT_MS = 8000;                     // how long the remote hint stays on screen
const TV_LIST_MAX_AGE_MS = 60 * 60 * 1000;   // reload the picture list this often (the TV runs for days)
const TV_MAX_UPSCALE = 1.25;                 // skip pictures that would be enlarged more than this on screen

let tvPictures = [];
let tvIndex = -1;
let tvListLoadedAt = 0;
let tvSlideshowTimer = null;
let tvPaused = false;
let tvHintTimer = null;

// A "?tv=" flag wins; otherwise Fire TV devices identify themselves as AFTxxxx (AFTGAZL, AFTKRT...)
function isTvMode(search = window.location.search, userAgent = navigator.userAgent) {
    const flag = new URLSearchParams(search).get('tv');
    if (flag === '1') return true;
    if (flag === '0') return false;
    return /\bAFT[A-Z0-9]+\b/.test(userAgent);
}

function shuffled(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function isSettingsPanelOpen() {
    return !!settingsPanel && settingsPanel.classList.contains('visible');
}

// What a remote key does. While the settings are open only Escape is ours: the D-pad has to move
// the focus between the settings.
function tvKeyAction(key, panelOpen) {
    if (panelOpen) {
        // Up/down move through the settings ourselves: a TV browser's own spatial navigation
        // can land on a label and get stuck there
        if (key === 'ArrowDown') return 'focusNext';
        if (key === 'ArrowUp') return 'focusPrevious';
        return key === 'Escape' ? 'closeSettings' : null;
    }
    switch (key) {
        case 'ArrowRight':
        case 'MediaTrackNext':
        case 'MediaFastForward':
            return 'next';
        case 'ArrowLeft':
        case 'MediaTrackPrevious':
        case 'MediaRewind':
            return 'previous';
        case 'ArrowUp':
            return 'showDescription';
        case 'ArrowDown':
            return 'hideDescription';
        case 'Enter':
        case ' ':
        case 'ContextMenu':
            return 'openSettings';
        case 'MediaPlayPause':
        case 'MediaPlay':
        case 'MediaPause':
            return 'togglePause';
        default:
            return null;
    }
}

function showTvMessage(text, ms = TV_HINT_MS) {
    if (!settingsHint) return;
    settingsHint.textContent = text;
    settingsHint.classList.add('visible');
    clearTimeout(tvHintTimer);
    tvHintTimer = setTimeout(() => settingsHint.classList.remove('visible'), ms);
}

// A TV is a big screen: a picture that would have to be enlarged a lot looks soft. Compares the
// picture with the screen's real pixels (CSS size x device pixel ratio). Unknown sizes are accepted.
function isSharpEnoughForScreen(picture, viewportWidth = window.innerWidth,
                                viewportHeight = window.innerHeight,
                                pixelRatio = window.devicePixelRatio || 1) {
    if (!picture.image_width || !picture.image_height) return true;
    const fit = calculateOptimalDisplay(viewportWidth, viewportHeight, picture.image_width, picture.image_height);
    return Number(fit.scale) * pixelRatio <= TV_MAX_UPSCALE;
}

async function loadTvPictures() {
    const pictures = await loadAllRecentPictures();
    const usable = pictures.filter(p =>
        p && p.display_image_url && (p.media_type || 'image') === 'image');
    const sharp = usable.filter(p => isSharpEnoughForScreen(p));
    // Better a soft picture than an empty slideshow: only filter when something sharp is left
    tvPictures = shuffled(sharp.length > 0 ? sharp : usable);
    tvListLoadedAt = Date.now();
    tvIndex = -1;
}

function isShowingPicture(picture) {
    const current = apodImage ? (apodImage.currentSrc || apodImage.src) : '';
    return !!current && current === picture.display_image_url;
}

// Move to the next (delta 1) or previous (delta -1) picture of the slideshow
async function tvStep(delta) {
    if (tvPictures.length === 0 || Date.now() - tvListLoadedAt > TV_LIST_MAX_AGE_MS) {
        await loadTvPictures();
    }
    const count = tvPictures.length;
    if (count === 0) return;

    let next = ((tvIndex + delta) % count + count) % count;
    if (count > 1 && isShowingPicture(tvPictures[next])) {
        next = ((next + delta) % count + count) % count;   // never "change" to the picture on screen
    }
    tvIndex = next;
    const picture = tvPictures[next];
    try {
        displayPicture(normalizePictureData(picture, picture.source));
    } catch (error) {
        console.error('Slideshow: could not show a picture', error);
    }
}

function scheduleTvSlideshow() {
    clearTimeout(tvSlideshowTimer);
    const seconds = getTvSlideshowSeconds();
    if (!seconds || tvPaused) return;
    tvSlideshowTimer = setTimeout(async () => {
        if (!isSettingsPanelOpen()) {
            await tvStep(1);
        }
        scheduleTvSlideshow();
    }, seconds * 1000);
}

async function openTvSettings() {
    if (!settingsPanel) return;
    settingsPanel.classList.add('visible');
    await updateSourceSelector(true);
    const first = slideshowInterval || toggleDescription;
    if (first) first.focus();
}

function closeTvSettings() {
    if (settingsPanel) settingsPanel.classList.remove('visible');
    if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
    }
}

async function runTvAction(action) {
    switch (action) {
        case 'next':
            await tvStep(1);
            scheduleTvSlideshow();
            break;
        case 'previous':
            await tvStep(-1);
            scheduleTvSlideshow();
            break;
        case 'showDescription':
            setInfoPanelVisible(true);
            break;
        case 'hideDescription':
            setInfoPanelVisible(false);
            break;
        case 'openSettings':
            await openTvSettings();
            break;
        case 'closeSettings':
            closeTvSettings();
            break;
        case 'focusNext':
            moveSettingsFocus(1);
            break;
        case 'focusPrevious':
            moveSettingsFocus(-1);
            break;
        case 'togglePause':
            tvPaused = !tvPaused;
            showTvMessage(tvPaused ? 'Slideshow paused' : 'Slideshow resumed', 2500);
            scheduleTvSlideshow();
            break;
    }
}

// The controls of the open settings panel that the remote can reach, top to bottom
function settingsFocusables() {
    const panel = document.getElementById('settingsPanel');
    if (!panel) return [];
    return Array.from(panel.querySelectorAll('input.settings-checkbox, select, button, a[href]'))
        .filter(el => !el.disabled && getComputedStyle(el).display !== 'none'
            && !el.closest('.hidden, .tv-hide'));
}

function moveSettingsFocus(delta) {
    const items = settingsFocusables();
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement);
    const next = at === -1 ? (delta > 0 ? 0 : items.length - 1)
                           : Math.min(items.length - 1, Math.max(0, at + delta));
    items[next].focus();
    if (items[next].scrollIntoView) items[next].scrollIntoView({ block: 'nearest' });
}

function handleTvKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;

    // Inside the settings, OK (Enter) must press the focused switch: browsers only toggle with Space
    if (isSettingsPanelOpen() && e.key === 'Enter' && e.target && e.target.type === 'checkbox') {
        e.preventDefault();
        e.target.click();
        return;
    }

    const action = tvKeyAction(e.key, isSettingsPanelOpen());
    if (!action) return;
    e.preventDefault();
    runTvAction(action);
}

// For the Fire TV app's Back button: close the settings if they are open, otherwise let the app exit
window.tvHandleBack = function () {
    if (isSettingsPanelOpen()) {
        closeTvSettings();
        return true;
    }
    return false;
};

function startTvMode() {
    if (!isTvMode()) return;
    document.documentElement.classList.add('tv-mode');

    if (slideshowInterval) {
        slideshowInterval.value = String(getTvSlideshowSeconds());
        slideshowInterval.addEventListener('change', () => {
            setTvSlideshowSeconds(slideshowInterval.value);
            scheduleTvSlideshow();
        });
    }

    document.addEventListener('keydown', handleTvKey);
    showTvMessage('◀ ▶  Change picture      ▲ ▼  Description      OK  Settings');
    scheduleTvSlideshow();
}

startTvMode();
