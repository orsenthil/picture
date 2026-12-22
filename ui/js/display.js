// Rendering: image sizing, text sanitising, picture display, loading/error states.

// Calculate simple display settings based on viewport and image dimensions
// Fill the screen (cover) only when little of the picture would be cropped. A picture whose
// shape is far from the screen's (a square APOD on a wide monitor, a portrait photo) is shown
// whole on the black background instead of having its top and bottom cut off.
const MAX_CROPPED_SHARE = 0.25;

function calculateOptimalDisplay(viewportWidth, viewportHeight, imageWidth, imageHeight) {
    const display = (objectFit, mode, scale) => ({
        objectFit: objectFit,
        objectPosition: 'center',
        scale: scale,
        mode: mode,
        displayWidth: viewportWidth,
        displayHeight: viewportHeight
    });

    if (!imageWidth || !imageHeight) {
        return display('cover', 'Cover', 1);
    }

    const scaleToFitWidth = viewportWidth / imageWidth;
    const scaleToFitHeight = viewportHeight / imageHeight;

    // Share of the picture that cover would cut off: 0 when the shapes match
    const imageRatio = imageWidth / imageHeight;
    const viewportRatio = viewportWidth / viewportHeight;
    const croppedShare = 1 - Math.min(imageRatio / viewportRatio, viewportRatio / imageRatio);

    if (croppedShare <= MAX_CROPPED_SHARE) {
        return display('cover', 'Cover', Math.max(scaleToFitWidth, scaleToFitHeight).toFixed(2));
    }
    return display('contain', 'Fit', Math.min(scaleToFitWidth, scaleToFitHeight).toFixed(2));
}

function applyImageDisplaySettings(settings, viewportWidth, viewportHeight, imageWidth, imageHeight) {
    apodImage.style.width = viewportWidth + 'px';
    apodImage.style.height = viewportHeight + 'px';
    apodImage.style.objectFit = settings.objectFit;
    apodImage.style.objectPosition = settings.objectPosition;
    
    updateDimensionsOverlay(viewportWidth, viewportHeight, imageWidth, imageHeight, settings);
}

function updateDimensionsOverlay(viewportWidth, viewportHeight, imageWidth, imageHeight, settings) {
    if (viewportDimensions) {
        viewportDimensions.textContent = `${viewportWidth} × ${viewportHeight}`;
    }
    
    if (imageDimensions) {
        if (imageWidth && imageHeight) {
            imageDimensions.textContent = `${imageWidth} × ${imageHeight}`;
        } else {
            imageDimensions.textContent = 'Unknown';
        }
    }
    
    if (scaleInfo) {
        if (settings && settings.scale) {
            const scalePercent = (parseFloat(settings.scale) * 100).toFixed(0);
            scaleInfo.textContent = `${settings.scale}x (${scalePercent}%)`;
        } else {
            scaleInfo.textContent = '-';
        }
    }
    
    if (displayMode) {
        if (settings && settings.mode) {
            displayMode.textContent = settings.mode;
        } else {
            displayMode.textContent = '-';
        }
    }
}

let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
            const data = JSON.parse(cached);
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            
            if (data.image_width && data.image_height) {
                const displaySettings = calculateOptimalDisplay(
                    viewportWidth,
                    viewportHeight,
                    data.image_width,
                    data.image_height
                );
                applyImageDisplaySettings(displaySettings, viewportWidth, viewportHeight, data.image_width, data.image_height);
            } else {
                updateDimensionsOverlay(viewportWidth, viewportHeight, null, null, null);
            }
        }
    }, 250);
});

function sanitizeHtmlEntities(text) {
    if (!text || typeof text !== 'string') {
        return text;
    }
    
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    let sanitized = textarea.value;
    
    sanitized = sanitized.replace(/\u00A0/g, ' ');
    
    return sanitized;
}

function normalizePictureData(data, source) {
    // Backend provides standardized fields - trust them
    return {
        source: source,
        title: data.title,  // Backend already sanitizes
        date: data.date,
        processed_explanation: data.processed_explanation,
        display_explanation: data.display_explanation,  // Backend handles fallbacks
        original_explanation: data.original_explanation,
        simplified_explanation: data.simplified_explanation,
        is_processed: data.is_processed || false,
        media_type: data.media_type || 'image',
        image_url: data.image_url,
        hd_image_url: data.hd_image_url,
        display_image_url: data.display_image_url,
        thumbnail_url: data.thumbnail_url,
        copyright: data.copyright,  // Backend already sanitizes
        source_url: data.source_url,
        image_width: data.image_width,
        image_height: data.image_height,
        image_size_mb: data.image_size_mb,
        image_resolution: data.image_resolution,
    };
}

function displayPicture(data) {
    if (infoPanel) infoPanel.classList.remove('pinned');
    if (!data) {
        throw new Error('No data received');
    }
    
    if (data.title) {
        apodTitle.textContent = data.title;
    } else {
        apodTitle.textContent = 'Astronomy Picture of the Day';
    }
    
    if (data.date) {
        apodDate.textContent = data.date;
    }
    
    // Backend provides processed_explanation or display_explanation
    if (data.processed_explanation) {
        apodDescription.innerHTML = data.processed_explanation;
    } else if (data.display_explanation) {
        // Check if it contains HTML links
        if (data.display_explanation.includes('<a ') || data.display_explanation.includes('href=')) {
            apodDescription.innerHTML = data.display_explanation;
        } else {
            apodDescription.textContent = data.display_explanation;
        }
    } else {
        apodDescription.textContent = 'No explanation available.';
    }
    
    if (data.copyright) {
        apodCopyright.textContent = `© ${data.copyright}`;
    } else {
        apodCopyright.textContent = '';
    }
    
    if (sourceLink) {
        const sourceNames = {
            'apod': 'NASA Picture of the Day',
            'wikipedia': 'Wikipedia Picture of the Day',
            'bing': 'Bing Picture of the Day'
        };
        
        if (data.source === 'wikipedia') {
            sourceLink.href = 'https://en.wikipedia.org/wiki/Wikipedia:Picture_of_the_day';
            sourceLink.title = `Visit ${sourceNames[data.source]}`;
        } else if (data.source === 'apod') {
        if (data.source_url) {
            sourceLink.href = data.source_url;
        } else if (data.date) {
            sourceLink.href = `https://science.nasa.gov/apod/?date=${data.date.replace(/-/g, '').substring(2)}`;
        } else {
            sourceLink.href = 'https://science.nasa.gov/apod/';
        }
            sourceLink.title = `Visit ${sourceNames[data.source]}`;
        } else if (data.source === 'bing') {
            if (data.source_url) {
                sourceLink.href = data.source_url;
            } else {
                sourceLink.href = 'https://www.bing.com';
            }
            sourceLink.title = `Visit ${sourceNames[data.source]}`;
        } else if (data.source_url) {
            sourceLink.href = data.source_url;
            sourceLink.title = `Visit ${sourceNames[data.source] || 'Source'}`;
        } else {
            sourceLink.href = '#';
            sourceLink.title = 'Visit Source';
        }
    }
    
    const mediaType = data.media_type || 'image';
    
    if (mediaType === 'image') {
        const imageUrl = data.display_image_url;
        
        if (!imageUrl) {
            throw new Error('No image URL available');
        }
        
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        const imageWidth = data.image_width;
        const imageHeight = data.image_height;
        
        const displaySettings = calculateOptimalDisplay(
            viewportWidth,
            viewportHeight,
            imageWidth,
            imageHeight
        );
        
        applyImageDisplaySettings(displaySettings, viewportWidth, viewportHeight, imageWidth, imageHeight);
        
        const img = new Image();
        img.onload = () => {
            if (!imageWidth || !imageHeight) {
                const loadedWidth = img.naturalWidth;
                const loadedHeight = img.naturalHeight;
                const newDisplaySettings = calculateOptimalDisplay(
                    viewportWidth,
                    viewportHeight,
                    loadedWidth,
                    loadedHeight
                );
                applyImageDisplaySettings(newDisplaySettings, viewportWidth, viewportHeight, loadedWidth, loadedHeight);
            }
            
            apodImage.src = img.src;
            apodImage.classList.add('loaded');
            hideLoading();
        };
        // Try the preferred URL first, then the alternatives. Wikimedia in particular answers 429
        // for the multi-megabyte original, while a 1920px thumbnail of the same file still loads.
        const candidates = buildImageCandidates(data);
        let attempt = 0;
        img.onerror = () => {
            attempt++;
            if (attempt < candidates.length) {
                console.warn('Image failed, trying fallback:', candidates[attempt]);
                img.src = candidates[attempt];
                return;
            }
            apodImage.classList.add('loaded');
            hideLoading();
            showError('Failed to load image');
        };
        img.src = candidates[0];
    } else if (mediaType === 'video') {
        if (data.thumbnail_url) {
            apodImage.src = data.thumbnail_url;
            apodImage.classList.add('loaded');
        } else {
            apodImage.style.display = 'none';
            document.querySelector('.background-container').style.background = 
                'linear-gradient(to bottom, #000428, #004e92)';
        }
        hideLoading();
        
        const explanation = data.display_explanation || '';
        const videoUrl = data.image_url;
        if (videoUrl) {
            apodDescription.innerHTML = `
                ${explanation}<br><br>
                <a href="${videoUrl}" target="_blank" style="color: #4a9eff;">Watch Video</a>
            `;
        }
    } else {
        const imageUrl = data.display_image_url;
        if (imageUrl) {
            apodImage.src = imageUrl;
            apodImage.classList.add('loaded');
        }
        hideLoading();
    }
}

// Ordered, de-duplicated list of URLs to try for a picture's image.
function buildImageCandidates(data) {
    const urls = [data.display_image_url, data.hd_image_url, data.image_url];
    const wikimedia = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(?!thumb\/)(\w\/\w\w\/([^/?]+))(\?.*)?$/;
    urls.slice().forEach((u) => {
        const m = u && u.match(wikimedia);
        if (m) urls.push(`${m[1]}/thumb/${m[2]}/1920px-${m[3]}`);
    });
    urls.push(data.thumbnail_url);
    return urls.filter((u, i) => u && urls.indexOf(u) === i);
}

// Loading messages: shown while a picture loads, and swapped for another every few seconds
// if the wait drags on. They do not name the source, so the same pool works for all of them.
const LOADING_MESSAGES = [
    'Bringing up the magical picture…',
    'Summoning today\'s picture…',
    'Dusting off the frame…',
    'Asking the universe nicely…',
    'Unrolling the canvas…',
    'Polishing the pixels…',
    'Waking up the pixels…',
    'Tuning the telescope…',
    'Catching a ray of light…',
    'Conjuring a view…',
    'Brewing the colors…',
    'Hanging the picture on the wall…',
    'Sprinkling a little stardust…',
    'Opening a window to somewhere lovely…'
];
const LOADING_MESSAGE_INTERVAL_MS = 3500;
let loadingMessageTimer = null;
let lastLoadingMessage = null;

// A random message, never the same one twice in a row
function pickLoadingMessage() {
    let message;
    do {
        message = LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)];
    } while (message === lastLoadingMessage && LOADING_MESSAGES.length > 1);
    lastLoadingMessage = message;
    return message;
}

// Safe to call more than once for the same wait: it keeps the message already on screen
function showLoadingMessage() {
    if (loadingMessageTimer || !loadingText) {
        return;
    }
    loadingText.textContent = pickLoadingMessage();
    loadingMessageTimer = setInterval(() => {
        loadingText.textContent = pickLoadingMessage();
    }, LOADING_MESSAGE_INTERVAL_MS);
}

function hideLoading() {
    clearInterval(loadingMessageTimer);
    loadingMessageTimer = null;
    setTimeout(() => {
        loading.classList.add('hidden');
    }, 300);
}

function showError(message) {
    console.error('Picture Error:', message);
    apodTitle.textContent = 'Error Loading Picture';
    apodDescription.textContent = message;
    hideLoading();
    
    setInfoPanelVisible(true);
    // Errors must stay readable even when the description auto-hides
    if (infoPanel) infoPanel.classList.add('pinned');
}
