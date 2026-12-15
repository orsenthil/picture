// Settings panel, preference toggles and selector event handlers.

if (sourceSelect) {
    sourceSelect.innerHTML = '<option value="">Loading sources...</option>';
    sourceSelect.disabled = true;
}

function setDimensionsOverlayVisible(visible) {
    localStorage.setItem(DIMENSIONS_VISIBLE_KEY, visible.toString());
    if (dimensionsOverlay) {
        if (visible) {
            dimensionsOverlay.classList.remove('hidden');
        } else {
            dimensionsOverlay.classList.add('hidden');
        }
    }
    if (toggleDimensions) {
        toggleDimensions.checked = visible;
    }
}

function initSettings() {
    if (toggleDescription) {
        toggleDescription.checked = getInfoPanelVisible();
    }
    if (toggleRandom) {
        const randomEnabled = getRandomOnNewTab();
        toggleRandom.checked = randomEnabled;
        
        if (sourceSelect) {
            sourceSelect.disabled = randomEnabled;
        }
    }
    if (toggleDimensions) {
        toggleDimensions.checked = getDimensionsOverlayVisible();
    }
    
    if (dimensionsOverlay) {
        const isVisible = getDimensionsOverlayVisible();
        setDimensionsOverlayVisible(isVisible);
    }
}

initSettings();

sourceSelect.addEventListener('change', async (e) => {
    const randomEnabled = getRandomOnNewTab();
    if (randomEnabled) {
        const randomSource = getRandomSource();
        if (randomSource) {
            e.target.value = randomSource;
        }
        return;
    }
    
    const newSource = e.target.value;
    
    if (!AVAILABLE_SOURCES.includes(newSource)) {
        await updateSourceSelector(true);
        if (AVAILABLE_SOURCES.length > 0) {
            e.target.value = AVAILABLE_SOURCES[0];
            setSelectedSource(AVAILABLE_SOURCES[0]);
        } else {
            showError('No picture sources are currently enabled.');
            return;
        }
        return;
    }
    
    setSelectedSource(newSource);
    
    if (bingPictureSelect) {
        if (newSource === 'bing') {
            bingPictureSelect.classList.remove('hidden');
            await loadBingPictures();
        } else {
            bingPictureSelect.classList.add('hidden');
            bingPictureSelect.value = '';
        }
    }
    
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_DATE_KEY);
    loading.classList.remove('hidden');
    const sourceName = newSource === 'apod' ? 'NASA picture of day' : newSource === 'wikipedia' ? 'Wikipedia picture of day' : 'Bing picture of day';
    loadingText.textContent = `Loading ${sourceName}...`;
    init();
});

if (bingPictureSelect) {
    bingPictureSelect.addEventListener('change', (e) => {
        const selectedDate = e.target.value;
        if (selectedDate) {
            localStorage.setItem(BING_PICTURE_KEY, selectedDate);
        } else {
            localStorage.removeItem(BING_PICTURE_KEY);
        }
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(CACHE_DATE_KEY);
        loading.classList.remove('hidden');
        loadingText.textContent = 'Loading Bing picture...';
        init();
    });
}

function setInfoPanelVisible(visible) {
    localStorage.setItem(INFO_PANEL_VISIBLE_KEY, visible.toString());
    if (infoPanel) {
        if (visible) {
            infoPanel.classList.remove('hidden');
        } else {
            infoPanel.classList.add('hidden');
        }
    }
    if (toggleDescription) {
        toggleDescription.checked = visible;
    }
}

if (infoPanel) {
    const isVisible = getInfoPanelVisible();
    setInfoPanelVisible(isVisible);
}

if (settingsToggle) {
    settingsToggle.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (settingsPanel) {
            const isOpening = !settingsPanel.classList.contains('visible');
            settingsPanel.classList.toggle('visible');
            
            if (isOpening) {
                await updateSourceSelector(true);
            }
        }
    });
}

if (settingsClose) {
    settingsClose.addEventListener('click', (e) => {
        e.stopPropagation();
        if (settingsPanel) {
            settingsPanel.classList.remove('visible');
        }
    });
}

document.addEventListener('click', (e) => {
    if (settingsPanel && settingsPanel.classList.contains('visible')) {
        if (!settingsPanel.contains(e.target) && !settingsToggle.contains(e.target)) {
            settingsPanel.classList.remove('visible');
        }
    }
});

if (toggleDescription) {
    toggleDescription.addEventListener('change', (e) => {
        setInfoPanelVisible(e.target.checked);
    });
}

if (toggleRandom) {
    toggleRandom.addEventListener('change', (e) => {
        const randomEnabled = e.target.checked;
        localStorage.setItem(RANDOM_ON_NEW_TAB_KEY, randomEnabled.toString());
        
        if (sourceSelect) {
            sourceSelect.disabled = randomEnabled;
        }
        
        init();
    });
}

if (toggleDimensions) {
    toggleDimensions.addEventListener('change', (e) => {
        setDimensionsOverlayVisible(e.target.checked);
    });
}
