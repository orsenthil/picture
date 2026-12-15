// Cache of the last fetched picture (valid for the current day).

function isCacheValid(source) {
    const cachedDate = localStorage.getItem(CACHE_DATE_KEY);
    const cached = localStorage.getItem(CACHE_KEY);
    const cachedSource = cached ? JSON.parse(cached).source : null;
    const today = new Date().toDateString();
    return cachedDate === today && cachedSource === source;
}

function getCachedPicture(source) {
    // Recheck the latest Bing picture on each new tab, including same-day updates.
    if (source === 'bing' && !getSelectedBingDate()) return null;
    if (!isCacheValid(source)) {
        return null;
    }
    
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) {
        return null;
    }
    
    // Sanitize cached data for backward compatibility with old cache entries
    const data = JSON.parse(cached);
    if (source === 'bing') {
        const selectedDate = getSelectedBingDate();
        if (selectedDate && data.date !== selectedDate) return null;
    }
    return {
        ...data,
        title: sanitizeHtmlEntities(data.title),
        display_explanation: data.display_explanation ? (data.display_explanation.includes('<a ') ? data.display_explanation : sanitizeHtmlEntities(data.display_explanation)) : null,
        processed_explanation: data.processed_explanation,  // Keep HTML links intact
        original_explanation: sanitizeHtmlEntities(data.original_explanation),
        simplified_explanation: sanitizeHtmlEntities(data.simplified_explanation),
        copyright: sanitizeHtmlEntities(data.copyright),
    };
}

function cachePicture(data) {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    localStorage.setItem(CACHE_DATE_KEY, new Date().toDateString());
}
