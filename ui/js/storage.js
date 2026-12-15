// localStorage keys and preference accessors (no DOM access).

const CACHE_KEY = 'picture_cache';
const CACHE_DATE_KEY = 'picture_cache_date';
const SOURCE_KEY = 'picture_source';  // Store selected source
const DIMENSIONS_VISIBLE_KEY = 'dimensions_overlay_visible';  // Store dimensions overlay visibility
const INFO_PANEL_VISIBLE_KEY = 'info_panel_visible';  // Store info panel visibility
const RANDOM_ON_NEW_TAB_KEY = 'random_on_new_tab';  // Store random on new tab preference
const AUTO_HIDE_DESCRIPTION_KEY = 'auto_hide_description';  // Store whether the description auto-hides
const SETTINGS_BUTTON_HIDDEN_KEY = 'settings_button_hidden';  // Store whether the settings button is hidden

const SOURCES_CACHE_KEY = 'available_sources_cache';
const SOURCES_CACHE_DATE_KEY = 'available_sources_cache_date';

const BING_PICTURE_KEY = 'bing_picture_date';  // Store selected Bing picture date


function getDimensionsOverlayVisible() {
    const stored = localStorage.getItem(DIMENSIONS_VISIBLE_KEY);
    return stored === null ? false : stored === 'true'; // Default to hidden
}

function getAutoHideDescription() {
    return localStorage.getItem(AUTO_HIDE_DESCRIPTION_KEY) === 'true';  // Default: off
}

function getSettingsButtonHidden() {
    return localStorage.getItem(SETTINGS_BUTTON_HIDDEN_KEY) === 'true';  // Default: visible
}

function getRandomOnNewTab() {
    return localStorage.getItem(RANDOM_ON_NEW_TAB_KEY) !== 'false';
}

function getInfoPanelVisible() {
    const stored = localStorage.getItem(INFO_PANEL_VISIBLE_KEY);
    return stored === null ? true : stored === 'true'; // Default to visible
}

function getSelectedBingDate() {
    return localStorage.getItem(BING_PICTURE_KEY);
}

function getSelectedSource() {
    const stored = localStorage.getItem(SOURCE_KEY);
    if (!stored) {
        return null;
    }
    
    if (AVAILABLE_SOURCES.length > 0 && !AVAILABLE_SOURCES.includes(stored)) {
        localStorage.removeItem(SOURCE_KEY);
        if (stored === 'bing') {
            localStorage.removeItem(BING_PICTURE_KEY);
        }
        return null;
    }
    
    return stored;
}

function setSelectedSource(source) {
    localStorage.setItem(SOURCE_KEY, source);
}

function clearSelectedSource() {
    localStorage.removeItem(SOURCE_KEY);
}
