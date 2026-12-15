// "Auto Hide Description": while Display Description is on, the description slides out of
// view and comes back when the cursor enters the bottom strip of the page (or on a click/tap
// there), then hides again shortly after the cursor leaves.

const DESCRIPTION_ZONE_PX = 80;          // height of the bottom strip that brings the description back
const DESCRIPTION_HIDE_DELAY_MS = 600;   // how long it lingers after the cursor leaves

let descriptionHideTimer = null;

function isAutoHideActive() {
    return getInfoPanelVisible() && getAutoHideDescription();
}

function isInDescriptionZone(y) {
    return y >= window.innerHeight - DESCRIPTION_ZONE_PX;
}

// Sync the panel and the settings row with the saved preferences
function applyAutoHideDescription() {
    const displayed = getInfoPanelVisible();
    const active = isAutoHideActive();
    if (autoHideItem) autoHideItem.classList.toggle('hidden', !displayed);
    if (toggleAutoHide) toggleAutoHide.checked = getAutoHideDescription();
    if (infoPanel) {
        infoPanel.classList.toggle('auto-hide', active);
        if (!active) infoPanel.classList.remove('revealed');
    }
}

function revealDescription() {
    clearTimeout(descriptionHideTimer);
    descriptionHideTimer = null;
    if (infoPanel) infoPanel.classList.add('revealed');
}

function hideDescriptionSoon(delay = DESCRIPTION_HIDE_DELAY_MS) {
    if (descriptionHideTimer) return;
    descriptionHideTimer = setTimeout(() => {
        descriptionHideTimer = null;
        if (infoPanel) infoPanel.classList.remove('revealed');
    }, delay);
}

document.addEventListener('mousemove', (e) => {
    if (!isAutoHideActive()) return;
    // Keep it open while the cursor is in the bottom strip or over the description itself
    if (isInDescriptionZone(e.clientY) || (infoPanel && infoPanel.contains(e.target))) {
        revealDescription();
    } else {
        hideDescriptionSoon();
    }
});

document.documentElement.addEventListener('mouseleave', () => {
    if (isAutoHideActive()) hideDescriptionSoon();
});

// Click or tap: at the bottom it shows the description; anywhere else it hides it (touch screens)
document.addEventListener('pointerdown', (e) => {
    if (!isAutoHideActive()) return;
    if (isInDescriptionZone(e.clientY) || (infoPanel && infoPanel.contains(e.target))) {
        revealDescription();
    } else {
        hideDescriptionSoon(0);
    }
});

if (toggleAutoHide) {
    toggleAutoHide.addEventListener('change', (e) => {
        localStorage.setItem(AUTO_HIDE_DESCRIPTION_KEY, e.target.checked.toString());
        applyAutoHideDescription();
    });
}

// The row only makes sense while the description is displayed
if (toggleDescription) {
    toggleDescription.addEventListener('change', applyAutoHideDescription);
}

applyAutoHideDescription();
