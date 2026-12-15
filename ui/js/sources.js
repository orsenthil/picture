// Source list (enabled sources) and the source / Bing picture selectors.

let AVAILABLE_SOURCES = ['apod', 'wikipedia', 'bing'];

async function loadAvailableSources(forceRefresh = false) {
    const now = Date.now();
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const cacheTime = isLocalhost ? 10 * 1000 : 30 * 1000;
    
    if (!forceRefresh) {
        const cachedDate = localStorage.getItem(SOURCES_CACHE_DATE_KEY);
        const cachedSources = localStorage.getItem(SOURCES_CACHE_KEY);
        
        if (cachedDate && cachedSources && (now - parseInt(cachedDate)) < cacheTime) {
            try {
                const sources = JSON.parse(cachedSources);
                const enabledSources = sources.filter(s => s.enabled !== false);
                AVAILABLE_SOURCES = enabledSources.map(s => s.value);
                
                const storedSource = localStorage.getItem(SOURCE_KEY);
                if (storedSource && !AVAILABLE_SOURCES.includes(storedSource)) {
                    console.log('Current source disabled, refreshing sources...');
                    return await loadAvailableSources(true);
                }
                
                return enabledSources;
            } catch (e) {
            }
        }
    }
    
    try {
        const response = await fetch(`${PICTURES_API_URL}/sources/`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const sources = await response.json();
        const enabledSources = sources.filter(s => s.enabled !== false);
        AVAILABLE_SOURCES = enabledSources.map(s => s.value);
        
        localStorage.setItem(SOURCES_CACHE_KEY, JSON.stringify(sources));
        localStorage.setItem(SOURCES_CACHE_DATE_KEY, now.toString());
        
        return enabledSources;
    } catch (error) {
        console.error('Failed to load sources from API:', error);
        const cachedSources = localStorage.getItem(SOURCES_CACHE_KEY);
        if (cachedSources) {
            try {
                const sources = JSON.parse(cachedSources);
                const enabledSources = sources.filter(s => s.enabled !== false);
                AVAILABLE_SOURCES = enabledSources.map(s => s.value);
                console.log('Using cached sources (API unavailable)');
                return enabledSources;
            } catch (e) {
            }
        }
        
        console.error('No sources available - API failed and no cache');
        AVAILABLE_SOURCES = [];
        return [];
    }
}

async function updateSourceSelector(forceRefresh = false) {
    const sources = await loadAvailableSources(forceRefresh);
    
    if (!sourceSelect) return;
    
    const currentValue = getSelectedSource() || sourceSelect.value;
    
    sourceSelect.innerHTML = '';
    
    if (sources.length === 0) {
        sourceSelect.innerHTML = '<option value="">No sources available</option>';
        sourceSelect.disabled = true;
        return;
    }
    
    sourceSelect.disabled = getRandomOnNewTab();
    
    sources.forEach(source => {
        if (source.enabled !== false) {
            const option = document.createElement('option');
            option.value = source.value;
            option.textContent = source.label || source.value;
            sourceSelect.appendChild(option);
        }
    });
    
    if (currentValue && AVAILABLE_SOURCES.includes(currentValue)) {
        sourceSelect.value = currentValue;
    } else if (AVAILABLE_SOURCES.length > 0) {
        sourceSelect.value = AVAILABLE_SOURCES[0];
        if (currentValue && !AVAILABLE_SOURCES.includes(currentValue)) {
            localStorage.removeItem(SOURCE_KEY);
            if (currentValue === 'bing') {
                localStorage.removeItem(BING_PICTURE_KEY);
            }
        }
    }
}

function getRandomSource() {
    if (AVAILABLE_SOURCES.length === 0) {
        return null;
    }
    const randomIndex = Math.floor(Math.random() * AVAILABLE_SOURCES.length);
    return AVAILABLE_SOURCES[randomIndex];
}

async function loadBingPictures() {
    if (!bingPictureSelect) return;
    
    try {
        const response = await fetch(`${PICTURES_API_URL}/list/bing/`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const pictures = await response.json();
        
        bingPictureSelect.innerHTML = '<option value="">Latest picture (auto-update)</option>';
        
        pictures.forEach(picture => {
            const option = document.createElement('option');
            option.value = picture.date;
            option.textContent = `${picture.date} - ${sanitizeHtmlEntities(picture.title)}`;
            bingPictureSelect.appendChild(option);
        });
        
        const storedDate = getSelectedBingDate();
        if (storedDate) {
            // Keep a manual selection even if it is no longer in the recent list.
            if (!pictures.some(picture => picture.date === storedDate)) {
                const option = document.createElement('option');
                option.value = storedDate;
                option.textContent = storedDate;
                bingPictureSelect.appendChild(option);
            }
            bingPictureSelect.value = storedDate;
        }
    } catch (error) {
        console.error('Failed to load Bing pictures:', error);
        bingPictureSelect.innerHTML = '<option value="">Error loading pictures</option>';
    }
}
