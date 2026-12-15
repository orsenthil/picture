// Optional hiding of the settings button.
//
// When hidden, the button is invisible but easy to get back: linger in the top-right corner,
// click or tap there, press "S", or Tab to it. Turning "Hide Settings Button" off in the
// panel shows it permanently again.

const REVEAL_ZONE_PX = 120;     // size of the top-right corner that brings the button back
const REVEAL_DWELL_MS = 1000;   // how long the cursor must stay in that corner
const REVEAL_LINGER_MS = 4000;  // how long the button stays after the cursor leaves
const HINT_MS = 7000;           // how long the "how to get it back" hint is shown

let revealDwellTimer = null;
let revealLingerTimer = null;
let hintTimer = null;

function isInRevealZone(x, y) {
    return x >= window.innerWidth - REVEAL_ZONE_PX && y <= REVEAL_ZONE_PX;
}

function isSettingsButtonHidden() {
    return !!settingsToggle && settingsToggle.classList.contains('settings-hidden');
}

function applySettingsButtonHidden(hidden) {
    if (!settingsToggle) return;
    settingsToggle.classList.toggle('settings-hidden', hidden);
    if (!hidden) {
        settingsToggle.classList.remove('revealed');
    }
    if (toggleHideSettings) {
        toggleHideSettings.checked = hidden;
    }
}

function showSettingsHint() {
    if (!settingsHint) return;
    settingsHint.textContent = 'Settings button hidden. Hover over the top-right corner for a second ' +
        'to bring it back (or press S).';
    settingsHint.classList.add('visible');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => settingsHint.classList.remove('visible'), HINT_MS);
}

function setSettingsButtonHidden(hidden) {
    localStorage.setItem(SETTINGS_BUTTON_HIDDEN_KEY, hidden.toString());
    applySettingsButtonHidden(hidden);
    if (hidden) {
        if (settingsPanel) settingsPanel.classList.remove('visible');
        showSettingsHint();
    } else if (settingsHint) {
        settingsHint.classList.remove('visible');
    }
}

// Show a hidden button for now (it hides again once the cursor has left and the panel is closed)
function revealSettingsButton() {
    if (!isSettingsButtonHidden()) return;
    settingsToggle.classList.add('revealed');
    scheduleUnreveal();
}

function scheduleUnreveal() {
    clearTimeout(revealLingerTimer);
    revealLingerTimer = setTimeout(() => {
        if (settingsPanel && settingsPanel.classList.contains('visible')) {
            scheduleUnreveal();  // still using settings: keep it, check again later
        } else if (!settingsToggle.matches(':hover')) {
            settingsToggle.classList.remove('revealed');
        } else {
            scheduleUnreveal();
        }
    }, REVEAL_LINGER_MS);
}

document.addEventListener('mousemove', (e) => {
    if (!isSettingsButtonHidden()) return;
    if (isInRevealZone(e.clientX, e.clientY)) {
        if (!revealDwellTimer && !settingsToggle.classList.contains('revealed')) {
            revealDwellTimer = setTimeout(() => {
                revealDwellTimer = null;
                revealSettingsButton();
            }, REVEAL_DWELL_MS);
        }
    } else {
        clearTimeout(revealDwellTimer);
        revealDwellTimer = null;
    }
});

// A click or tap in the corner reveals it straight away (touch screens have no hover)
document.addEventListener('pointerdown', (e) => {
    if (isSettingsButtonHidden() && isInRevealZone(e.clientX, e.clientY)) {
        revealSettingsButton();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    const typing = target && (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable);
    if (typing) return;

    if ((e.key === 's' || e.key === 'S') && settingsToggle && settingsPanel &&
            !settingsPanel.classList.contains('visible')) {
        revealSettingsButton();
        settingsToggle.click();
    } else if (e.key === 'Escape' && settingsClose && settingsPanel &&
            settingsPanel.classList.contains('visible')) {
        settingsClose.click();
    }
});

if (toggleHideSettings) {
    toggleHideSettings.addEventListener('change', (e) => setSettingsButtonHidden(e.target.checked));
}

applySettingsButtonHidden(getSettingsButtonHidden());
