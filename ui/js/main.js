// Entry point: choose a picture (random / saved source), then display it.

async function init() {
    try {
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        await updateSourceSelector(isLocalhost);
        
        if (AVAILABLE_SOURCES.length === 0) {
            showError('No picture sources are currently enabled. Please enable sources in the admin panel.');
            return;
        }
        
        const randomEnabled = getRandomOnNewTab();
        let source;
        let randomPicture;
        
        if (randomEnabled) {
            // Pick a random picture without changing the user's saved source or date.
            randomPicture = await getRandomPicture();
            if (!randomPicture) {
                showError('No pictures are currently available.');
                return;
            }
            
            // Set the source based on the random picture
            source = randomPicture.source;
            if (sourceSelect) {
                sourceSelect.value = source;
            }
        } else {
            source = getSelectedSource();
            if (!source) {
                source = getRandomSource();
                if (!source) {
                    showError('No picture sources are currently enabled.');
                    return;
                }
                if (sourceSelect) {
                    sourceSelect.value = source;
                }
                setSelectedSource(source);
            } else {
                if (!AVAILABLE_SOURCES.includes(source)) {
                    source = AVAILABLE_SOURCES[0];
                    setSelectedSource(source);
                }
                if (sourceSelect) {
                    sourceSelect.value = source;
                }
            }
        }
        
        if (bingPictureSelect) {
            if (source === 'bing') {
                bingPictureSelect.classList.remove('hidden');
                await loadBingPictures();
                bingPictureSelect.disabled = randomEnabled;
                if (randomPicture) bingPictureSelect.value = randomPicture.date;
            } else {
                bingPictureSelect.classList.add('hidden');
            }
        }
        
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        updateDimensionsOverlay(viewportWidth, viewportHeight, null, null, null);
        
        const sourceNames = {
            'apod': 'NASA Picture of the Day',
            'wikipedia': 'Wikipedia Picture of the Day',
            'bing': 'Bing Picture of the Day'
        };
        const sourceName = sourceNames[source] || 'Picture';
        loadingText.textContent = `Loading ${sourceName}...`;
        
        let pictureData = randomPicture
            ? normalizePictureData(randomPicture, source)
            : getCachedPicture(source);
        
        if (!pictureData) {
            pictureData = await fetchPicture(source);
            cachePicture(pictureData);
        }
        
        displayPicture(pictureData);
    } catch (error) {
        console.error('Initialization error:', error);
        const errorMessage = error.message || 'Failed to load Picture of the Day. Please check your internet connection and try again.';
        showError(errorMessage);
    }
}

// Start the extension
init();
