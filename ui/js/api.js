// Backend API calls: picture fetching and random picture selection.

const BACKEND_API_URL = CONFIG.BACKEND_API_URL;
const PICTURES_API_URL = `${BACKEND_API_URL}/pictures`;

async function loadAllRecentPictures() {
    try {
        const response = await fetch(`${PICTURES_API_URL}/all_recent/`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const pictures = await response.json();
        return pictures;
    } catch (error) {
        console.error('Failed to load recent pictures:', error);
        return [];
    }
}

async function getRandomPicture() {
    const pictures = await loadAllRecentPictures();
    
    if (pictures.length === 0) {
        return null;
    }
    
    const randomIndex = Math.floor(Math.random() * pictures.length);
    return pictures[randomIndex];
}

async function fetchPicture(source = null) {
    let selectedSource = source || getSelectedSource();
    
    if (selectedSource && !AVAILABLE_SOURCES.includes(selectedSource)) {
        if (AVAILABLE_SOURCES.length > 0) {
            selectedSource = AVAILABLE_SOURCES[0];
            setSelectedSource(selectedSource);
            if (sourceSelect) {
                sourceSelect.value = selectedSource;
            }
        } else {
            throw new Error('No picture sources are currently enabled. Please enable sources in the admin panel.');
        }
    }
    
    if (!selectedSource) {
        if (AVAILABLE_SOURCES.length === 0) {
            throw new Error('No picture sources are currently enabled. Please enable sources in the admin panel.');
        }
        selectedSource = AVAILABLE_SOURCES[0];
    }
    
    let url;
    if (selectedSource === 'bing') {
        const selectedDate = getSelectedBingDate();
        if (selectedDate) {
            url = `${PICTURES_API_URL}/date/${selectedDate}/bing/`;
        } else {
            url = `${PICTURES_API_URL}/latest/bing/`;
        }
    } else {
        url = `${PICTURES_API_URL}/today/${selectedSource}/`;
    }
    
    let response = await fetch(url);

    // The Bing picture chosen earlier may have been cleaned up: forget it and use the latest
    if (response.status === 404 && selectedSource === 'bing' && getSelectedBingDate()) {
        localStorage.removeItem(BING_PICTURE_KEY);
        response = await fetch(`${PICTURES_API_URL}/latest/bing/`);
    }
    
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
        throw new Error(data.error);
    }
    
    if (data && data.title) {
        return normalizePictureData(data, selectedSource);
    } else {
        throw new Error('Invalid data from backend');
    }
}
