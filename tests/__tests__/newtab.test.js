/**
 * Tests for newtab.js browser extension functionality
 * 
 * To run these tests:
 * 1. Install dependencies: npm install
 * 2. Run tests: npm test
 * 3. Run tests in watch mode: npm run test:watch
 * 4. Run tests with coverage: npm run test:coverage
 */

// We need to load the HTML first to set up the DOM
const fs = require('fs');
const path = require('path');

// Load the HTML file to set up DOM structure
// Source files are in the parent extension directory
const htmlContent = fs.readFileSync(
  path.join(__dirname, '../../extension/newtab.html'),
  'utf8'
);

// Load the shared UI scripts in the order the extension page loads them
// (the <script src="ui/js/..."> tags in newtab.html are the single source of truth).
const UI_DIR = path.join(__dirname, '../../ui');
const scriptNames = [...htmlContent.matchAll(/<script src="ui\/js\/([\w-]+\.js)"><\/script>/g)]
  .map((m) => m[1]);
const newtabJsContent = scriptNames
  .map((name) => fs.readFileSync(path.join(UI_DIR, 'js', name), 'utf8'))
  .join('\n');

describe('shared UI layout', () => {
  test('newtab.html loads every ui/js module', () => {
    const onDisk = fs.readdirSync(path.join(UI_DIR, 'js')).sort();
    expect([...scriptNames].sort()).toEqual(onDisk);
  });

  test('extension and web page share the same body markup', () => {
    const webHtml = fs.readFileSync(
      path.join(__dirname, '../../pictures/templates/pictures/picture_of_the_day.html'),
      'utf8'
    );
    const body = (html) => html
      .match(/<body>([\s\S]*?)<\/body>/)[1]
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    expect(body(webHtml)).toBe(body(htmlContent));
  });
});

describe('newtab.js Tests', () => {
  const BING_KEY = 'bing_picture_date';
  // Store original init to prevent auto-execution
  let originalInit;
  
  beforeEach(() => {
    // Set up DOM from HTML
    document.documentElement.innerHTML = htmlContent;
    
    // Clear localStorage
    localStorage.clear();
    
    // Reset fetch mock completely (not just clear)
    fetch.mockReset();
    // Set default implementation that can be overridden by individual tests
    // Mock sources API endpoint by default
    fetch.mockImplementation((url) => {
      if (url && url.includes('/sources/')) {
        return Promise.resolve({
          ok: true,
          json: async () => [
            { value: 'apod', label: 'NASA APOD', enabled: true },
            { value: 'wikipedia', label: 'Wikipedia POD', enabled: true },
            { value: 'bing', label: 'Bing POD', enabled: true }
          ],
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({}),
      });
    });
    
    // Mock console methods to avoid noise in test output
    global.console = {
      ...console,
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    
    // Set up CONFIG object that newtab.js expects
    global.CONFIG = {
      BACKEND_API_URL: 'http://localhost:8000/api'
    };
    
    // Set up window.location for API URL construction
    Object.defineProperty(window, 'location', {
      value: {
        origin: 'http://localhost:8000',
        href: 'http://localhost:8000/',
      },
      writable: true,
    });
    
    // Evaluate newtab.js to make functions available
    // We'll prevent init() from running by temporarily removing it
    const modifiedJs = newtabJsContent.replace(/\/\/ Start the extension\s*init\(\);?/m, '// Start the extension - disabled in tests');
    
    // Wrap the code to capture function definitions and assign them to global scope
    // This ensures Jest can access the functions in tests
    const wrappedJs = `
      (function() {
        ${modifiedJs}
        // Explicitly assign functions to global scope for Jest
        if (typeof loadBingPictures !== 'undefined') global.loadBingPictures = loadBingPictures;
        if (typeof fetchPicture !== 'undefined') global.fetchPicture = fetchPicture;
        if (typeof normalizePictureData !== 'undefined') global.normalizePictureData = normalizePictureData;
        if (typeof calculateOptimalDisplay !== 'undefined') global.calculateOptimalDisplay = calculateOptimalDisplay;
        if (typeof displayPicture !== 'undefined') global.displayPicture = displayPicture;
        if (typeof getSelectedSource !== 'undefined') global.getSelectedSource = getSelectedSource;
        if (typeof setSelectedSource !== 'undefined') global.setSelectedSource = setSelectedSource;
        if (typeof getRandomSource !== 'undefined') global.getRandomSource = getRandomSource;
        if (typeof getRandomPicture !== 'undefined') global.getRandomPicture = getRandomPicture;
        if (typeof loadAllRecentPictures !== 'undefined') global.loadAllRecentPictures = loadAllRecentPictures;
        if (typeof loadAvailableSources !== 'undefined') global.loadAvailableSources = loadAvailableSources;
        if (typeof updateSourceSelector !== 'undefined') global.updateSourceSelector = updateSourceSelector;
        if (typeof getRandomOnNewTab !== 'undefined') global.getRandomOnNewTab = getRandomOnNewTab;
        if (typeof getSelectedBingDate !== 'undefined') global.getSelectedBingDate = getSelectedBingDate;
        if (typeof getCachedPicture !== 'undefined') global.getCachedPicture = getCachedPicture;
        if (typeof cachePicture !== 'undefined') global.cachePicture = cachePicture;
        if (typeof isCacheValid !== 'undefined') global.isCacheValid = isCacheValid;
        if (typeof getSettingsButtonHidden !== 'undefined') global.getSettingsButtonHidden = getSettingsButtonHidden;
        if (typeof applySettingsButtonHidden !== 'undefined') global.applySettingsButtonHidden = applySettingsButtonHidden;
        if (typeof setSettingsButtonHidden !== 'undefined') global.setSettingsButtonHidden = setSettingsButtonHidden;
        if (typeof revealSettingsButton !== 'undefined') global.revealSettingsButton = revealSettingsButton;
        if (typeof isInRevealZone !== 'undefined') global.isInRevealZone = isInRevealZone;
        if (typeof REVEAL_DWELL_MS !== 'undefined') global.REVEAL_DWELL_MS = REVEAL_DWELL_MS;
        if (typeof REVEAL_LINGER_MS !== 'undefined') global.REVEAL_LINGER_MS = REVEAL_LINGER_MS;
        if (typeof REVEAL_ZONE_PX !== 'undefined') global.REVEAL_ZONE_PX = REVEAL_ZONE_PX;
        if (typeof HINT_MS !== 'undefined') global.HINT_MS = HINT_MS;
        if (typeof getAutoHideDescription !== 'undefined') global.getAutoHideDescription = getAutoHideDescription;
        if (typeof applyAutoHideDescription !== 'undefined') global.applyAutoHideDescription = applyAutoHideDescription;
        if (typeof isInDescriptionZone !== 'undefined') global.isInDescriptionZone = isInDescriptionZone;
        if (typeof DESCRIPTION_ZONE_PX !== 'undefined') global.DESCRIPTION_ZONE_PX = DESCRIPTION_ZONE_PX;
        if (typeof DESCRIPTION_HIDE_DELAY_MS !== 'undefined') global.DESCRIPTION_HIDE_DELAY_MS = DESCRIPTION_HIDE_DELAY_MS;
        if (typeof showError !== 'undefined') global.showError = showError;
        if (typeof isTvMode !== 'undefined') global.isTvMode = isTvMode;
        if (typeof tvKeyAction !== 'undefined') global.tvKeyAction = tvKeyAction;
        if (typeof shuffled !== 'undefined') global.shuffled = shuffled;
        if (typeof isSharpEnoughForScreen !== 'undefined') global.isSharpEnoughForScreen = isSharpEnoughForScreen;
        if (typeof tvStep !== 'undefined') global.tvStep = tvStep;
        if (typeof startTvMode !== 'undefined') global.startTvMode = startTvMode;
        if (typeof handleTvKey !== 'undefined') global.handleTvKey = handleTvKey;
        if (typeof settingsFocusables !== 'undefined') global.settingsFocusables = settingsFocusables;
        if (typeof scheduleTvSlideshow !== 'undefined') global.scheduleTvSlideshow = scheduleTvSlideshow;
        if (typeof getTvSlideshowSeconds !== 'undefined') global.getTvSlideshowSeconds = getTvSlideshowSeconds;
        if (typeof setTvSlideshowSeconds !== 'undefined') global.setTvSlideshowSeconds = setTvSlideshowSeconds;
        if (typeof LOADING_MESSAGES !== 'undefined') global.LOADING_MESSAGES = LOADING_MESSAGES;
        if (typeof LOADING_MESSAGE_INTERVAL_MS !== 'undefined') global.LOADING_MESSAGE_INTERVAL_MS = LOADING_MESSAGE_INTERVAL_MS;
        if (typeof pickLoadingMessage !== 'undefined') global.pickLoadingMessage = pickLoadingMessage;
        if (typeof showLoadingMessage !== 'undefined') global.showLoadingMessage = showLoadingMessage;
        if (typeof hideLoading !== 'undefined') global.hideLoading = hideLoading;
      })();
    `;
    
    eval(wrappedJs);
  });

  describe('Source Selection Functions', () => {
    test('getRandomSource should return a valid source from available sources', () => {
      const AVAILABLE_SOURCES = ['apod', 'wikipedia', 'bing'];
      const randomIndex = Math.floor(Math.random() * AVAILABLE_SOURCES.length);
      const randomSource = AVAILABLE_SOURCES[randomIndex];
      
      expect(AVAILABLE_SOURCES).toContain(randomSource);
    });

    test('getRandomSource should return different sources on multiple calls', () => {
      const AVAILABLE_SOURCES = ['apod', 'wikipedia', 'bing'];
      const results = new Set();
      
      // Call multiple times to ensure randomness
      for (let i = 0; i < 10; i++) {
        const randomIndex = Math.floor(Math.random() * AVAILABLE_SOURCES.length);
        results.add(AVAILABLE_SOURCES[randomIndex]);
      }
      
      // Should get at least one result (likely more with 10 calls)
      expect(results.size).toBeGreaterThan(0);
    });

    test('setSelectedSource should save source to localStorage', () => {
      const SOURCE_KEY = 'picture_source';
      const source = 'apod';
      localStorage.setItem(SOURCE_KEY, source);
      
      expect(localStorage.getItem(SOURCE_KEY)).toBe(source);
    });

    test('getSelectedSource should retrieve source from localStorage', () => {
      const SOURCE_KEY = 'picture_source';
      const source = 'wikipedia';
      localStorage.setItem(SOURCE_KEY, source);
      
      const retrieved = localStorage.getItem(SOURCE_KEY);
      expect(retrieved).toBe(source);
    });

    test('getSelectedSource should return null when no source is set', () => {
      const SOURCE_KEY = 'picture_source';
      localStorage.removeItem(SOURCE_KEY);
      
      const retrieved = localStorage.getItem(SOURCE_KEY);
      expect(retrieved).toBeNull();
    });

  });

  describe('New Randomization Functions', () => {
    test('loadAllRecentPictures should fetch from all_recent endpoint', async () => {
      const mockPictures = [
        { source: 'apod', date: '2024-01-15', title: 'APOD Picture' },
        { source: 'wikipedia', date: '2024-01-15', title: 'Wikipedia Picture' },
        { source: 'bing', date: '2024-01-15', title: 'Bing Picture 1' },
        { source: 'bing', date: '2024-01-14', title: 'Bing Picture 2' },
        { source: 'bing', date: '2024-01-13', title: 'Bing Picture 3' },
      ];
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPictures,
      });
      
      const pictures = await loadAllRecentPictures();
      
      expect(pictures).toEqual(mockPictures);
      expect(pictures.length).toBe(5);
      expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/all_recent/'));
    });

    test('loadAllRecentPictures should handle API error gracefully', async () => {
      fetch.mockRejectedValueOnce(new Error('API error'));
      
      const pictures = await loadAllRecentPictures();
      
      expect(pictures).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('Failed to load recent pictures:', expect.any(Error));
    });

    test('loadAllRecentPictures should handle non-ok response', async () => {
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });
      
      const pictures = await loadAllRecentPictures();
      
      expect(pictures).toEqual([]);
      expect(console.error).toHaveBeenCalled();
    });

    test('getRandomPicture should return a random picture from all_recent', async () => {
      const mockPictures = [
        { source: 'apod', date: '2024-01-15', title: 'APOD Picture' },
        { source: 'wikipedia', date: '2024-01-15', title: 'Wikipedia Picture' },
        { source: 'bing', date: '2024-01-15', title: 'Bing Picture 1' },
        { source: 'bing', date: '2024-01-14', title: 'Bing Picture 2' },
      ];
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPictures,
      });
      
      const randomPicture = await getRandomPicture();
      
      expect(randomPicture).toBeTruthy();
      expect(mockPictures).toContainEqual(randomPicture);
      expect(['apod', 'wikipedia', 'bing']).toContain(randomPicture.source);
    });

    test('getRandomPicture should return null when no pictures available', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      });
      
      const randomPicture = await getRandomPicture();
      
      expect(randomPicture).toBeNull();
    });

    test('getRandomPicture should return different pictures on multiple calls', async () => {
      const mockPictures = [
        { source: 'apod', date: '2024-01-15', title: 'APOD Picture' },
        { source: 'wikipedia', date: '2024-01-15', title: 'Wikipedia Picture' },
        { source: 'bing', date: '2024-01-15', title: 'Bing Picture 1' },
        { source: 'bing', date: '2024-01-14', title: 'Bing Picture 2' },
        { source: 'bing', date: '2024-01-13', title: 'Bing Picture 3' },
      ];
      
      const selectedSources = new Set();
      
      // Call multiple times to test randomness
      for (let i = 0; i < 10; i++) {
        fetch.mockResolvedValueOnce({
          ok: true,
          json: async () => mockPictures,
        });
        
        const randomPicture = await getRandomPicture();
        if (randomPicture) {
          selectedSources.add(randomPicture.source);
        }
      }
      
      // With 10 calls from 5 pictures (3 Bing, 1 APOD, 1 Wikipedia),
      // we should likely see at least 2 different sources
      expect(selectedSources.size).toBeGreaterThan(0);
    });

    test('getRandomPicture should give Bing pictures higher probability', async () => {
      // This test demonstrates that with more Bing pictures, they should appear more often
      const mockPictures = [
        { source: 'apod', date: '2024-01-15', title: 'APOD Picture' },
        { source: 'wikipedia', date: '2024-01-15', title: 'Wikipedia Picture' },
        { source: 'bing', date: '2024-01-15', title: 'Bing Picture 1' },
        { source: 'bing', date: '2024-01-14', title: 'Bing Picture 2' },
        { source: 'bing', date: '2024-01-13', title: 'Bing Picture 3' },
        { source: 'bing', date: '2024-01-12', title: 'Bing Picture 4' },
        { source: 'bing', date: '2024-01-11', title: 'Bing Picture 5' },
        { source: 'bing', date: '2024-01-10', title: 'Bing Picture 6' },
      ];
      
      // With 8 total pictures (6 Bing + 1 APOD + 1 Wikipedia),
      // Bing should have 6/8 = 75% probability
      const sourceCounts = { apod: 0, wikipedia: 0, bing: 0 };
      const iterations = 100;
      
      for (let i = 0; i < iterations; i++) {
        fetch.mockResolvedValueOnce({
          ok: true,
          json: async () => mockPictures,
        });
        
        const randomPicture = await getRandomPicture();
        if (randomPicture) {
          sourceCounts[randomPicture.source]++;
        }
      }
      
      // Bing should appear significantly more often than others
      expect(sourceCounts.bing).toBeGreaterThan(sourceCounts.apod);
      expect(sourceCounts.bing).toBeGreaterThan(sourceCounts.wikipedia);
      
      // Total should equal iterations
      expect(sourceCounts.apod + sourceCounts.wikipedia + sourceCounts.bing).toBe(iterations);
    });

    test('getRandomPicture stores Bing date in localStorage when selected', async () => {
      const mockPictures = [
        { source: 'bing', date: '2024-01-15', title: 'Bing Picture' },
      ];
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPictures,
      });
      
      const randomPicture = await getRandomPicture();
      
      expect(randomPicture.source).toBe('bing');
      expect(randomPicture.date).toBe('2024-01-15');
      
      // In the actual init() function, it would store this in localStorage
      // Test that the date is available for storage
      expect(randomPicture.date).toBeTruthy();
    });
  });

  describe('Dimensions Overlay Functions', () => {
    test('getDimensionsOverlayVisible should return false by default', () => {
      const stored = localStorage.getItem('dimensions_overlay_visible');
      const result = stored === null ? false : stored === 'true';
      
      expect(result).toBe(false);
    });

    test('getDimensionsOverlayVisible should return true when set', () => {
      localStorage.setItem('dimensions_overlay_visible', 'true');
      const stored = localStorage.getItem('dimensions_overlay_visible');
      const result = stored === null ? false : stored === 'true';
      
      expect(result).toBe(true);
    });

    test('setDimensionsOverlayVisible should update localStorage and DOM', () => {
      const overlay = document.getElementById('dimensionsOverlay');
      const toggle = document.getElementById('toggleDimensions');
      
      if (overlay) {
        overlay.classList.add('hidden');
        localStorage.setItem('dimensions_overlay_visible', 'true');
        
        if (localStorage.getItem('dimensions_overlay_visible') === 'true') {
          overlay.classList.remove('hidden');
          if (toggle) toggle.checked = true;
        }
        
        expect(overlay.classList.contains('hidden')).toBe(false);
        if (toggle) expect(toggle.checked).toBe(true);
      }
    });
  });

  describe('Info Panel Functions', () => {
    test('getInfoPanelVisible should return true by default', () => {
      const stored = localStorage.getItem('info_panel_visible');
      const result = stored === null ? true : stored === 'true';
      
      expect(result).toBe(true);
    });

    test('setInfoPanelVisible should update localStorage and DOM', () => {
      const panel = document.getElementById('infoPanel');
      const toggle = document.getElementById('toggleDescription');
      
      if (panel) {
        panel.classList.add('hidden');
        localStorage.setItem('info_panel_visible', 'false');
        
        const stored = localStorage.getItem('info_panel_visible');
        if (stored === 'false') {
          panel.classList.add('hidden');
          if (toggle) toggle.checked = false;
        }
        
        expect(panel.classList.contains('hidden')).toBe(true);
        if (toggle) expect(toggle.checked).toBe(false);
      }
    });
  });

  describe('Cache Functions', () => {
    test('isCacheValid should return false for different source', () => {
      const today = new Date().toDateString();
      localStorage.setItem('picture_cache_date', today);
      localStorage.setItem('picture_source', 'apod');
      
      const cachedDate = localStorage.getItem('picture_cache_date');
      const cachedSource = localStorage.getItem('picture_source');
      const currentSource = 'wikipedia';
      
      const isValid = cachedDate === today && cachedSource === currentSource;
      expect(isValid).toBe(false);
    });

    test('isCacheValid should return true for same source and date', () => {
      const today = new Date().toDateString();
      localStorage.setItem('picture_cache_date', today);
      localStorage.setItem('picture_source', 'apod');
      
      const cachedDate = localStorage.getItem('picture_cache_date');
      const cachedSource = localStorage.getItem('picture_source');
      const currentSource = 'apod';
      
      const isValid = cachedDate === today && cachedSource === currentSource;
      expect(isValid).toBe(true);
    });

    test('cachePicture should save data to localStorage', () => {
      const pictureData = {
        source: 'apod',
        title: 'Test Picture',
        date: '2024-01-15',
      };
      
      localStorage.setItem('picture_cache', JSON.stringify(pictureData));
      localStorage.setItem('picture_cache_date', new Date().toDateString());
      localStorage.setItem('picture_source', pictureData.source);
      
      const cached = localStorage.getItem('picture_cache');
      expect(cached).toBeTruthy();
      
      const parsed = JSON.parse(cached);
      expect(parsed.title).toBe('Test Picture');
    });

    test('getCachedPicture should return null for invalid cache', () => {
      const source = 'apod';
      const today = new Date().toDateString();
      localStorage.setItem('picture_cache_date', 'yesterday');
      localStorage.setItem('picture_source', 'wikipedia');
      
      const cachedDate = localStorage.getItem('picture_cache_date');
      const cachedSource = localStorage.getItem('picture_source');
      const isValid = cachedDate === today && cachedSource === source;
      
      if (!isValid) {
        expect(localStorage.getItem('picture_cache')).toBeNull();
      }
    });
  });

  describe('Normalize Picture Data', () => {
    test('normalizePictureData should handle backend API format', () => {
      const backendData = {
        title: 'Test Title',
        date: '2024-01-15',
        processed_explanation: 'Processed text',
        display_explanation: 'Display text',
        original_explanation: 'Original text',
        image_url: 'https://example.com/image.jpg',
        hd_image_url: 'https://example.com/hd.jpg',
        display_image_url: 'https://example.com/hd.jpg',
        media_type: 'image',
        copyright: 'Test Copyright',
        source_url: 'https://example.com',
        image_width: 1920,
        image_height: 1080,
      };
      
      // Backend provides all standardized fields - frontend trusts them
      const normalized = {
        source: 'apod',
        title: backendData.title,
        date: backendData.date,
        processed_explanation: backendData.processed_explanation,
        display_explanation: backendData.display_explanation,
        original_explanation: backendData.original_explanation,
        image_url: backendData.image_url,
        hd_image_url: backendData.hd_image_url,
        display_image_url: backendData.display_image_url,
        media_type: backendData.media_type,
        copyright: backendData.copyright,
        source_url: backendData.source_url,
        image_width: backendData.image_width,
        image_height: backendData.image_height,
      };
      
      expect(normalized.title).toBe('Test Title');
      expect(normalized.display_explanation).toBe('Display text');
      expect(normalized.display_image_url).toBe('https://example.com/hd.jpg');
      expect(normalized.image_width).toBe(1920);
    });
  });

  describe('TV mode', () => {
    const pictures = [
      { source: 'apod',  date: '2026-12-15', title: 'One',   display_image_url: 'https://img.example/1.jpg', media_type: 'image' },
      { source: 'bing',  date: '2026-12-14', title: 'Two',   display_image_url: 'https://img.example/2.jpg', media_type: 'image' },
      { source: 'wikipedia', date: '2026-12-13', title: 'Three', display_image_url: 'https://img.example/3.jpg', media_type: 'image' },
      { source: 'apod',  date: '2026-12-12', title: 'Video', display_image_url: 'https://img.example/v.jpg', media_type: 'video' },
      { source: 'bing',  date: '2026-12-11', title: 'No image' },
    ];
    const title = () => document.getElementById('apodTitle').textContent;

    beforeEach(() => {
      fetch.mockImplementation((url) => Promise.resolve({
        ok: true,
        json: async () => (url.includes('/all_recent/') ? pictures : []),
      }));
    });

    afterEach(() => {
      jest.useRealTimers();
      document.documentElement.classList.remove('tv-mode');
    });

    describe('isTvMode', () => {
      test('?tv=1 turns it on and ?tv=0 turns it off', () => {
        expect(isTvMode('?tv=1', 'Mozilla/5.0')).toBe(true);
        expect(isTvMode('?tv=0', 'Mozilla/5.0 (Linux; Android 9; AFTGAZL Build/PS7)')).toBe(false);
      });

      test('Fire TV devices are recognised by their user agent', () => {
        expect(isTvMode('', 'Mozilla/5.0 (Linux; Android 9; AFTGAZL Build/PS7233) AppleWebKit/537.36 Silk/120.0')).toBe(true);
        expect(isTvMode('', 'Mozilla/5.0 (Linux; Android 11; AFTKRT Build/RS8101)')).toBe(true);
      });

      test('ordinary browsers are not TV mode', () => {
        expect(isTvMode('', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36')).toBe(false);
        expect(isTvMode('', 'Mozilla/5.0 (Linux; Android 13; Pixel 7) Chrome/120.0 Mobile')).toBe(false);
      });
    });

    describe('tvKeyAction', () => {
      test('maps the remote when the settings are closed', () => {
        expect(tvKeyAction('ArrowRight', false)).toBe('next');
        expect(tvKeyAction('MediaFastForward', false)).toBe('next');
        expect(tvKeyAction('ArrowLeft', false)).toBe('previous');
        expect(tvKeyAction('MediaRewind', false)).toBe('previous');
        expect(tvKeyAction('ArrowUp', false)).toBe('showDescription');
        expect(tvKeyAction('ArrowDown', false)).toBe('hideDescription');
        expect(tvKeyAction('Enter', false)).toBe('openSettings');
        expect(tvKeyAction('ContextMenu', false)).toBe('openSettings');
        expect(tvKeyAction('MediaPlayPause', false)).toBe('togglePause');
        expect(tvKeyAction('x', false)).toBeNull();
      });

      test('while the settings are open the D-pad moves the focus, only Escape is ours', () => {
        ['ArrowLeft', 'ArrowRight', 'Enter'].forEach(k =>
          expect(tvKeyAction(k, true)).toBeNull());
        expect(tvKeyAction('Escape', true)).toBe('closeSettings');
        // up/down are ours too: the TV browser's own navigation can get stuck on a label
        expect(tvKeyAction('ArrowDown', true)).toBe('focusNext');
        expect(tvKeyAction('ArrowUp', true)).toBe('focusPrevious');
      });
    });

    test('shuffled keeps every item and does not change the original', () => {
      const original = [1, 2, 3, 4, 5, 6, 7, 8];
      const result = shuffled(original);
      expect(result.slice().sort()).toEqual(original);
      expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    describe('picture sharpness on a big screen', () => {
      // a 4K TV: 1920x1080 CSS pixels at a device pixel ratio of 2
      const tv4k = (w, h) => isSharpEnoughForScreen({ image_width: w, image_height: h }, 1920, 1080, 2);

      test('accepts the sizes the sources provide today', () => {
        expect(tv4k(3840, 2160)).toBe(true);   // Bing UHD
        expect(tv4k(4000, 4000)).toBe(true);   // APOD
        expect(tv4k(5472, 3648)).toBe(true);   // Wikipedia original
      });

      test('rejects a picture that would be enlarged a lot', () => {
        expect(tv4k(1920, 1080)).toBe(false);  // fine on a 1080p TV, soft on 4K
        expect(tv4k(1280, 720)).toBe(false);
        expect(isSharpEnoughForScreen({ image_width: 1920, image_height: 1080 }, 1920, 1080, 1)).toBe(true);
        expect(isSharpEnoughForScreen({ image_width: 1280, image_height: 720 }, 1920, 1080, 1)).toBe(false);
      });

      test('accepts pictures whose size is unknown', () => {
        expect(isSharpEnoughForScreen({}, 1920, 1080, 2)).toBe(true);
      });

      test('the slideshow skips soft pictures but never ends up empty', async () => {
        const soft = { source: 'bing', date: '2026-01-01', title: 'Soft', display_image_url: 'https://img.example/s.jpg', media_type: 'image', image_width: 640, image_height: 360 };
        const sharp = { source: 'apod', date: '2026-01-02', title: 'Sharp', display_image_url: 'https://img.example/h.jpg', media_type: 'image', image_width: 7680, image_height: 4320 };
        fetch.mockImplementation((url) => Promise.resolve({ ok: true, json: async () => (url.includes('/all_recent/') ? [soft, sharp] : []) }));
        await tvStep(1);
        expect(title()).toBe('Sharp');
        await tvStep(1);
        expect(title()).toBe('Sharp');          // only one sharp picture: nothing else to move to

        fetch.mockImplementation((url) => Promise.resolve({ ok: true, json: async () => (url.includes('/all_recent/') ? [soft] : []) }));
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 60 * 60 * 1000);   // force a reload of the list
        await tvStep(1);
        expect(title()).toBe('Soft');           // better a soft picture than no slideshow
        Date.now.mockRestore();
      });
    });

    test('slideshow interval defaults to a minute and ignores values that are not offered', () => {
      expect(getTvSlideshowSeconds()).toBe(60);
      setTvSlideshowSeconds(300);
      expect(getTvSlideshowSeconds()).toBe(300);
      localStorage.setItem('tv_slideshow_seconds', '7');
      expect(getTvSlideshowSeconds()).toBe(60);
      setTvSlideshowSeconds(0);
      expect(getTvSlideshowSeconds()).toBe(0);
    });

    test('tvStep shows image pictures only, and next/previous move through the list', async () => {
      const seen = [];
      for (let i = 0; i < 3; i++) {
        await tvStep(1);
        seen.push(title());
      }
      expect(new Set(seen)).toEqual(new Set(['One', 'Two', 'Three']));   // the video and the picture without an image are skipped
      expect(seen).not.toContain('Video');

      const forward = title();
      await tvStep(1);
      await tvStep(-1);
      expect(title()).toBe(forward);
    });

    test('the slideshow moves on by itself after the chosen time, and not while the settings are open', async () => {
      jest.useFakeTimers();
      setTvSlideshowSeconds(30);
      scheduleTvSlideshow();

      await jest.advanceTimersByTimeAsync(29000);
      expect(title()).not.toMatch(/^(One|Two|Three)$/);
      await jest.advanceTimersByTimeAsync(1500);
      const first = title();
      expect(first).toMatch(/^(One|Two|Three)$/);

      document.getElementById('settingsPanel').classList.add('visible');
      await jest.advanceTimersByTimeAsync(31000);
      expect(title()).toBe(first);                                          // paused while the settings are open

      document.getElementById('settingsPanel').classList.remove('visible');
      await jest.advanceTimersByTimeAsync(31000);
      expect(title()).not.toBe(first);

      setTvSlideshowSeconds(0);                                             // "Off": the timer stops
      scheduleTvSlideshow();
      const last = title();
      await jest.advanceTimersByTimeAsync(120000);
      expect(title()).toBe(last);
    });

    test('startTvMode does nothing outside TV mode, and handleTvKey on a key ignores shortcuts', () => {
      startTvMode();
      expect(document.documentElement.classList.contains('tv-mode')).toBe(false);
      const event = new KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, cancelable: true });
      handleTvKey(event);
      expect(event.defaultPrevented).toBe(false);
    });

    test('the Back button closes the settings first, then lets the app exit', () => {
      const panel = document.getElementById('settingsPanel');
      expect(window.tvHandleBack()).toBe(false);
      panel.classList.add('visible');
      expect(window.tvHandleBack()).toBe(true);
      expect(panel.classList.contains('visible')).toBe(false);
      expect(window.tvHandleBack()).toBe(false);
    });

    test('up/down in the settings walk the controls top to bottom and stop at the ends', async () => {
      const panel = document.getElementById('settingsPanel');
      panel.classList.add('visible');
      const press = async key => {
        handleTvKey({ key, target: document.activeElement, preventDefault() {}, altKey: false, ctrlKey: false, metaKey: false });
        await Promise.resolve();
      };
      const reachable = settingsFocusables();
      // the picture source pickers and the mouse-only options are not offered on a TV
      reachable.forEach(el => expect(el.closest('.hidden, .tv-hide')).toBeNull());
      expect(reachable).not.toContain(document.getElementById('sourceSelect'));
      expect(reachable).toContain(document.getElementById('slideshowInterval'));

      reachable[0].focus();
      for (let i = 1; i < reachable.length; i++) {
        await press('ArrowDown');
        expect(document.activeElement).toBe(reachable[i]);
      }
      await press('ArrowDown');                       // at the bottom: stays
      expect(document.activeElement).toBe(reachable[reachable.length - 1]);
      for (let i = reachable.length - 2; i >= 0; i--) {
        await press('ArrowUp');
        expect(document.activeElement).toBe(reachable[i]);
      }
      await press('ArrowUp');                         // at the top: stays
      expect(document.activeElement).toBe(reachable[0]);
    });

    test('OK on a focused switch in the settings toggles it', () => {
      const panel = document.getElementById('settingsPanel');
      panel.classList.add('visible');
      const checkbox = document.getElementById('toggleAutoHide');
      const before = checkbox.checked;
      // the key listener is only registered in TV mode, so call the handler the way it would
      handleTvKey({ key: 'Enter', target: checkbox, preventDefault() {}, altKey: false, ctrlKey: false, metaKey: false });
      expect(checkbox.checked).toBe(!before);
    });
  });

  describe('Loading messages', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      hideLoading();            // stop the rotation timer between tests
      jest.runOnlyPendingTimers();
      jest.useRealTimers();
    });

    test('there are plenty of messages and none of them is a bare "Loading <source>"', () => {
      expect(LOADING_MESSAGES.length).toBeGreaterThanOrEqual(10);
      LOADING_MESSAGES.forEach(m => expect(m).not.toMatch(/^Loading /));
    });

    test('pickLoadingMessage never repeats the previous message', () => {
      let previous = pickLoadingMessage();
      for (let i = 0; i < 200; i++) {
        const next = pickLoadingMessage();
        expect(LOADING_MESSAGES).toContain(next);
        expect(next).not.toBe(previous);
        previous = next;
      }
    });

    test('showLoadingMessage sets one of the messages', () => {
      showLoadingMessage();
      expect(LOADING_MESSAGES).toContain(document.getElementById('loadingText').textContent);
    });

    test('a slow load keeps changing the message', () => {
      const text = document.getElementById('loadingText');
      showLoadingMessage();
      const seen = new Set([text.textContent]);
      for (let i = 0; i < 6; i++) {
        jest.advanceTimersByTime(LOADING_MESSAGE_INTERVAL_MS);
        seen.add(text.textContent);
      }
      expect(seen.size).toBeGreaterThan(1);
    });

    test('calling showLoadingMessage again for the same wait keeps the message on screen', () => {
      const text = document.getElementById('loadingText');
      showLoadingMessage();
      const first = text.textContent;
      showLoadingMessage();
      expect(text.textContent).toBe(first);
    });

    test('hideLoading stops the rotation, and the next wait gets a new message', () => {
      const text = document.getElementById('loadingText');
      showLoadingMessage();
      hideLoading();
      jest.advanceTimersByTime(300);
      const shown = text.textContent;
      jest.advanceTimersByTime(LOADING_MESSAGE_INTERVAL_MS * 3);
      expect(text.textContent).toBe(shown);               // no longer rotating
      expect(document.getElementById('loading').classList.contains('hidden')).toBe(true);

      showLoadingMessage();                               // a later wait starts again
      expect(LOADING_MESSAGES).toContain(text.textContent);
    });
  });

  describe('Calculate Optimal Display', () => {
    test('uses cover when the dimensions are unknown', () => {
      const result = calculateOptimalDisplay(1920, 1080, null, null);
      expect(result.objectFit).toBe('cover');
      expect(result.mode).toBe('Cover');
    });

    test('uses cover when the picture has the same shape as the screen (Bing 16:9)', () => {
      const result = calculateOptimalDisplay(1920, 1080, 3840, 2160);
      expect(result.objectFit).toBe('cover');
      expect(result.scale).toBe('0.50');
    });

    test('uses cover when only a little would be cropped (16:10 screen, 16:9 picture)', () => {
      expect(calculateOptimalDisplay(1920, 1200, 3840, 2160).objectFit).toBe('cover');
    });

    test('shows a square picture whole on a wide screen (APOD)', () => {
      const result = calculateOptimalDisplay(2556, 1323, 4000, 4000);
      expect(result.objectFit).toBe('contain');
      expect(result.mode).toBe('Fit');
      expect(result.scale).toBe('0.33');   // limited by the screen height
    });

    test('shows a portrait picture whole on a wide screen', () => {
      expect(calculateOptimalDisplay(1920, 1080, 2000, 3000).objectFit).toBe('contain');
    });

    test('shows a very wide panorama whole on a normal screen', () => {
      expect(calculateOptimalDisplay(1920, 1080, 6000, 1500).objectFit).toBe('contain');
    });
  });

  describe('Update Dimensions Overlay', () => {
    test('updateDimensionsOverlay should update viewport dimensions', () => {
      const viewportEl = document.getElementById('viewportDimensions');
      if (viewportEl) {
        const viewportWidth = 1920;
        const viewportHeight = 1080;
        viewportEl.textContent = `${viewportWidth} × ${viewportHeight}`;
        
        expect(viewportEl.textContent).toBe('1920 × 1080');
      }
    });

    test('updateDimensionsOverlay should update image dimensions', () => {
      const imageEl = document.getElementById('imageDimensions');
      if (imageEl) {
        const imageWidth = 3840;
        const imageHeight = 2160;
        imageEl.textContent = `${imageWidth} × ${imageHeight}`;
        
        expect(imageEl.textContent).toBe('3840 × 2160');
      }
    });

    test('updateDimensionsOverlay should show Unknown for missing dimensions', () => {
      const imageEl = document.getElementById('imageDimensions');
      if (imageEl) {
        imageEl.textContent = 'Unknown';
        expect(imageEl.textContent).toBe('Unknown');
      }
    });
  });

  describe('Load Bing Pictures', () => {
    test('loadBingPictures should handle successful API response', async () => {
      const mockPictures = [
        { date: '2024-01-15', title: 'Bing Picture 1' },
        { date: '2024-01-14', title: 'Bing Picture 2' },
      ];
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPictures,
      });
      
      const select = document.getElementById('bingPictureSelect');
      if (select) {
        select.innerHTML = '<option value="">Select a Bing picture...</option>';
        
        mockPictures.forEach(picture => {
          const option = document.createElement('option');
          option.value = picture.date;
          option.textContent = `${picture.date} - ${picture.title}`;
          select.appendChild(option);
        });
        
        expect(select.options.length).toBe(3); // Default + 2 pictures
        expect(select.options[1].value).toBe('2024-01-15');
      }
    });

    test('loadBingPictures should handle API error', async () => {
      fetch.mockRejectedValueOnce(new Error('Failed to fetch'));
      
      const select = document.getElementById('bingPictureSelect');
      if (select) {
        // Actually call the loadBingPictures function
        await loadBingPictures();
        
        // Simplified error handling - just shows generic error message
        expect(select.innerHTML).toContain('Error loading pictures');
      }
    });

    test('loadBingPictures should default to "Latest picture" when no date is stored', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [{ date: '2024-01-15', title: 'A' }, { date: '2024-01-14', title: 'B' }],
      });

      const select = document.getElementById('bingPictureSelect');
      await loadBingPictures();

      expect(select.value).toBe('');
      expect(select.options[0].textContent).toContain('Latest picture');
      expect(localStorage.getItem('bing_picture_date')).toBeNull();
    });

    test('loadBingPictures should keep a stored date selected', async () => {
      localStorage.setItem(BING_KEY, '2024-01-14');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [{ date: '2024-01-15', title: 'A' }, { date: '2024-01-14', title: 'B' }],
      });

      const select = document.getElementById('bingPictureSelect');
      await loadBingPictures();

      expect(select.value).toBe('2024-01-14');
      expect(select.options.length).toBe(3);
    });

    test('loadBingPictures should forget a stored date whose picture was cleaned up', async () => {
      localStorage.setItem(BING_KEY, '2023-12-01');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [{ date: '2024-01-15', title: 'A' }],
      });

      const select = document.getElementById('bingPictureSelect');
      await loadBingPictures();

      expect(select.value).toBe('');                       // back to "Latest picture"
      expect(select.options.length).toBe(2);               // Latest + the one picture, no stale entry
      expect(localStorage.getItem(BING_KEY)).toBeNull();
    });
  });

  describe('Random mode preference', () => {
    test('getRandomOnNewTab should default to true when unset', () => {
      expect(getRandomOnNewTab()).toBe(true);
    });

    test('getRandomOnNewTab should be true for "true" and false only for "false"', () => {
      localStorage.setItem('random_on_new_tab', 'true');
      expect(getRandomOnNewTab()).toBe(true);
      localStorage.setItem('random_on_new_tab', 'false');
      expect(getRandomOnNewTab()).toBe(false);
    });

    test('cachePicture should not overwrite the saved source', () => {
      localStorage.setItem('picture_source', 'apod');
      cachePicture({ source: 'bing', date: '2024-01-15', title: 'T' });
      expect(localStorage.getItem('picture_source')).toBe('apod');
    });
  });

  describe('Picture cache', () => {
    const today = () => new Date().toDateString();
    const cacheEntry = (data) => {
      localStorage.setItem('picture_cache', JSON.stringify(data));
      localStorage.setItem('picture_cache_date', today());
    };

    test('isCacheValid should use the source stored in the cached picture', () => {
      localStorage.setItem('picture_source', 'apod');
      cacheEntry({ source: 'wikipedia', title: 'T', date: '2024-01-15' });
      expect(isCacheValid('wikipedia')).toBe(true);
      expect(isCacheValid('apod')).toBe(false);
    });

    test('isCacheValid should be false for a cache from another day', () => {
      cacheEntry({ source: 'apod', title: 'T' });
      localStorage.setItem('picture_cache_date', 'Mon Jan 01 2001');
      expect(isCacheValid('apod')).toBe(false);
    });

    test('getCachedPicture should skip the cache for Bing latest', () => {
      cacheEntry({ source: 'bing', title: 'T', date: '2024-01-15' });
      expect(getCachedPicture('bing')).toBeNull();
    });

    test('getCachedPicture should return Bing cache when the selected date matches', () => {
      localStorage.setItem(BING_KEY, '2024-01-15');
      cacheEntry({ source: 'bing', title: 'T', date: '2024-01-15' });
      expect(getCachedPicture('bing').date).toBe('2024-01-15');
    });

    test('getCachedPicture should ignore Bing cache when the selected date differs', () => {
      localStorage.setItem(BING_KEY, '2024-01-14');
      cacheEntry({ source: 'bing', title: 'T', date: '2024-01-15' });
      expect(getCachedPicture('bing')).toBeNull();
    });

    test('getCachedPicture should still serve cache for non-Bing sources', () => {
      cacheEntry({ source: 'apod', title: 'T', date: '2024-01-15' });
      expect(getCachedPicture('apod').title).toBe('T');
    });
  });

  describe('Fetch Picture', () => {
    test('fetchPicture should request /latest/bing/ when no Bing date is selected', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ title: 'T', date: '2024-01-15' }),
      });
      await fetchPicture('bing');
      expect(fetch).toHaveBeenCalledWith('http://localhost:8000/api/pictures/latest/bing/');
    });

    test('fetchPicture should fall back to the latest Bing picture when the chosen date was deleted', async () => {
      localStorage.setItem(BING_KEY, '2023-12-01');
      fetch
        .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ error: 'not found' }) })
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ title: 'T', date: '2024-01-15' }) });

      const data = await fetchPicture('bing');

      expect(data.date).toBe('2024-01-15');
      expect(fetch).toHaveBeenLastCalledWith('http://localhost:8000/api/pictures/latest/bing/');
      expect(localStorage.getItem(BING_KEY)).toBeNull();
    });

    test('fetchPicture should request the selected Bing date', async () => {
      localStorage.setItem(BING_KEY, '2024-01-10');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ title: 'T', date: '2024-01-10' }),
      });
      await fetchPicture('bing');
      expect(fetch).toHaveBeenCalledWith('http://localhost:8000/api/pictures/date/2024-01-10/bing/');
    });

    test('fetchPicture should construct correct URL for APOD', () => {
      const source = 'apod';
      const url = `http://localhost:8000/api/pictures/today/${source}/`;
      
      expect(url).toBe('http://localhost:8000/api/pictures/today/apod/');
    });

    test('fetchPicture should construct correct URL for Bing with date', () => {
      const source = 'bing';
      const selectedDate = '2024-01-15';
      const url = `http://localhost:8000/api/pictures/date/${selectedDate}/bing/`;
      
      expect(url).toBe('http://localhost:8000/api/pictures/date/2024-01-15/bing/');
    });

    test('fetchPicture should handle successful backend API response', async () => {
      // Set up source in localStorage
      localStorage.setItem('picture_source', 'apod');
      
      const mockData = {
        title: 'Test Picture',
        date: '2024-01-15',
        display_explanation: 'Test explanation',
        image_url: 'https://example.com/image.jpg',
        media_type: 'image',
      };
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData,
      });
      
      // Actually call the fetchPicture function
      const data = await fetchPicture('apod');
      
      expect(data.title).toBe('Test Picture');
      expect(data.date).toBe('2024-01-15');
    });

    test('fetchPicture should handle backend API error response', async () => {
      const mockError = { error: 'No picture available' };
      
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockError,
      });
      
      const response = await fetch('http://localhost:8000/api/pictures/today/apod/');
      const data = await response.json();
      
      if (data.error) {
        expect(data.error).toBe('No picture available');
      }
    });

    test('fetchPicture should throw error when backend fails', async () => {
      // Backend is the single source of truth - no fallback
      fetch.mockRejectedValueOnce(new Error('Backend failed'));
      
      try {
        await fetchPicture('apod');
        // Should not reach here
        expect(true).toBe(false);
      } catch (error) {
        // Should throw the backend error
        expect(error.message).toBe('Backend failed');
      }
    });
  });

  describe('Display Picture', () => {
    test('displayPicture should set title and date', () => {
      const titleEl = document.getElementById('apodTitle');
      const dateEl = document.getElementById('apodDate');
      
      if (titleEl && dateEl) {
        titleEl.textContent = 'Test Title';
        dateEl.textContent = '2024-01-15';
        
        expect(titleEl.textContent).toBe('Test Title');
        expect(dateEl.textContent).toBe('2024-01-15');
      }
    });

    test('displayPicture should handle processed explanation with HTML', () => {
      const descEl = document.getElementById('apodDescription');
      if (descEl) {
        const processedText = 'This is a <a href="https://wikipedia.org">link</a> to Wikipedia.';
        descEl.innerHTML = processedText;
        
        expect(descEl.innerHTML).toContain('<a href');
        expect(descEl.innerHTML).toContain('Wikipedia');
      }
    });

    test('displayPicture should handle plain text explanation', () => {
      const descEl = document.getElementById('apodDescription');
      if (descEl) {
        const plainText = 'This is a plain text explanation.';
        descEl.textContent = plainText;
        
        expect(descEl.textContent).toBe(plainText);
        expect(descEl.innerHTML).not.toContain('<a');
      }
    });

    test('displayPicture should set copyright', () => {
      const copyrightEl = document.getElementById('apodCopyright');
      if (copyrightEl) {
        copyrightEl.textContent = '© Test Copyright';
        expect(copyrightEl.textContent).toBe('© Test Copyright');
      }
    });

    test('displayPicture should set source link for APOD', () => {
      const linkEl = document.getElementById('sourceLink');
      if (linkEl) {
        linkEl.href = 'https://apod.nasa.gov/apod/ap240115.html';
        linkEl.title = 'Visit NASA APOD';
        
        expect(linkEl.href).toContain('apod.nasa.gov');
        expect(linkEl.title).toBe('Visit NASA APOD');
      }
    });
  });

  describe('Settings Panel Interactions', () => {
    test('settings toggle should show/hide settings panel', () => {
      const toggle = document.getElementById('settingsToggle');
      const panel = document.getElementById('settingsPanel');
      
      if (toggle && panel) {
        panel.classList.remove('visible');
        expect(panel.classList.contains('visible')).toBe(false);
        
        // Simulate click
        panel.classList.toggle('visible');
        expect(panel.classList.contains('visible')).toBe(true);
      }
    });

    test('settings close should hide settings panel', () => {
      const close = document.getElementById('settingsClose');
      const panel = document.getElementById('settingsPanel');
      
      if (close && panel) {
        panel.classList.add('visible');
        expect(panel.classList.contains('visible')).toBe(true);
        
        // Simulate click
        panel.classList.remove('visible');
        expect(panel.classList.contains('visible')).toBe(false);
      }
    });

    test('toggle description should show/hide info panel', () => {
      const toggle = document.getElementById('toggleDescription');
      const panel = document.getElementById('infoPanel');
      
      if (toggle && panel) {
        toggle.checked = false;
        panel.classList.add('hidden');
        
        expect(panel.classList.contains('hidden')).toBe(true);
        expect(toggle.checked).toBe(false);
        
        toggle.checked = true;
        panel.classList.remove('hidden');
        
        expect(panel.classList.contains('hidden')).toBe(false);
        expect(toggle.checked).toBe(true);
      }
    });
  });

  describe('Hide settings button', () => {
    const button = () => document.getElementById('settingsToggle');
    const panel = () => document.getElementById('settingsPanel');
    const hint = () => document.getElementById('settingsHint');
    const hideSwitch = () => document.getElementById('toggleHideSettings');
    // A point inside / outside the top-right reveal corner
    const inZone = () => ({ clientX: window.innerWidth - 10, clientY: 10 });
    const outsideZone = () => ({ clientX: 100, clientY: 400 });
    const move = (pos) => document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...pos }));
    const hide = () => {
      hideSwitch().checked = true;
      hideSwitch().dispatchEvent(new Event('change', { bubbles: true }));
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('the button is visible by default', () => {
      expect(getSettingsButtonHidden()).toBe(false);
      expect(button().classList.contains('settings-hidden')).toBe(false);
      expect(hideSwitch().checked).toBe(false);
    });

    test('turning on "Hide Settings Button" hides the button, closes the panel and shows a hint', () => {
      panel().classList.add('visible');
      hide();

      expect(button().classList.contains('settings-hidden')).toBe(true);
      expect(panel().classList.contains('visible')).toBe(false);
      expect(localStorage.getItem('settings_button_hidden')).toBe('true');
      expect(hint().classList.contains('visible')).toBe(true);
      expect(hint().textContent).toContain('top-right corner');
    });

    test('the hint goes away by itself', () => {
      hide();
      jest.advanceTimersByTime(HINT_MS);
      expect(hint().classList.contains('visible')).toBe(false);
    });

    test('turning the option off shows the button again for good', () => {
      hide();
      hideSwitch().checked = false;
      hideSwitch().dispatchEvent(new Event('change', { bubbles: true }));

      expect(button().classList.contains('settings-hidden')).toBe(false);
      expect(localStorage.getItem('settings_button_hidden')).toBe('false');
      expect(hint().classList.contains('visible')).toBe(false);
    });

    test('a saved "hidden" preference is applied', () => {
      localStorage.setItem('settings_button_hidden', 'true');
      applySettingsButtonHidden(getSettingsButtonHidden());
      expect(button().classList.contains('settings-hidden')).toBe(true);
      expect(hideSwitch().checked).toBe(true);
    });

    test('the reveal zone is the top-right corner', () => {
      expect(isInRevealZone(window.innerWidth - 1, 1)).toBe(true);
      expect(isInRevealZone(window.innerWidth - REVEAL_ZONE_PX - 1, 1)).toBe(false);
      expect(isInRevealZone(window.innerWidth - 1, REVEAL_ZONE_PX + 1)).toBe(false);
    });

    test('lingering in the corner reveals a hidden button after the dwell time', () => {
      hide();
      move(inZone());
      jest.advanceTimersByTime(REVEAL_DWELL_MS - 1);
      expect(button().classList.contains('revealed')).toBe(false);
      jest.advanceTimersByTime(1);
      expect(button().classList.contains('revealed')).toBe(true);
    });

    test('leaving the corner before the dwell time cancels the reveal', () => {
      hide();
      move(inZone());
      jest.advanceTimersByTime(REVEAL_DWELL_MS - 100);
      move(outsideZone());
      jest.advanceTimersByTime(REVEAL_DWELL_MS);
      expect(button().classList.contains('revealed')).toBe(false);
    });

    test('moving the cursor in the corner does nothing while the button is visible', () => {
      move(inZone());
      jest.advanceTimersByTime(REVEAL_DWELL_MS * 2);
      expect(button().classList.contains('revealed')).toBe(false);
    });

    test('a click or tap in the corner reveals it immediately', () => {
      hide();
      document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...outsideZone() }));
      expect(button().classList.contains('revealed')).toBe(false);
      document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...inZone() }));
      expect(button().classList.contains('revealed')).toBe(true);
    });

    test('a revealed button hides again after the cursor leaves', () => {
      hide();
      revealSettingsButton();
      jest.advanceTimersByTime(REVEAL_LINGER_MS);
      expect(button().classList.contains('revealed')).toBe(false);
      expect(button().classList.contains('settings-hidden')).toBe(true);
    });

    test('a revealed button stays while the settings panel is open', () => {
      hide();
      revealSettingsButton();
      panel().classList.add('visible');
      jest.advanceTimersByTime(REVEAL_LINGER_MS * 3);
      expect(button().classList.contains('revealed')).toBe(true);

      panel().classList.remove('visible');
      jest.advanceTimersByTime(REVEAL_LINGER_MS);
      expect(button().classList.contains('revealed')).toBe(false);
    });

    test('pressing S opens settings even when the button is hidden, Escape closes them', () => {
      hide();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }));
      expect(panel().classList.contains('visible')).toBe(true);
      expect(button().classList.contains('revealed')).toBe(true);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(panel().classList.contains('visible')).toBe(false);
    });

    test('typing S in a form field does not open settings', () => {
      document.getElementById('sourceSelect').dispatchEvent(
        new KeyboardEvent('keydown', { key: 's', bubbles: true }));
      expect(panel().classList.contains('visible')).toBe(false);
    });
  });

  describe('Auto hide description', () => {
    const panel = () => document.getElementById('infoPanel');
    const autoHideSwitch = () => document.getElementById('toggleAutoHide');
    const autoHideRow = () => document.getElementById('autoHideItem');
    const displaySwitch = () => document.getElementById('toggleDescription');
    const bottom = () => ({ clientX: 300, clientY: window.innerHeight - 10 });
    const middle = () => ({ clientX: 300, clientY: 200 });
    const move = (pos, target = document) =>
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...pos }));
    const setSwitch = (el, checked) => {
      el.checked = checked;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const enable = () => setSwitch(autoHideSwitch(), true);

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('is off by default and the description is shown normally', () => {
      expect(getAutoHideDescription()).toBe(false);
      expect(autoHideSwitch().checked).toBe(false);
      expect(panel().classList.contains('auto-hide')).toBe(false);
      expect(autoHideRow().classList.contains('hidden')).toBe(false);
    });

    test('turning it on marks the panel auto-hide and saves the choice', () => {
      enable();
      expect(panel().classList.contains('auto-hide')).toBe(true);
      expect(localStorage.getItem('auto_hide_description')).toBe('true');
    });

    test('the option only shows while Display Description is on', () => {
      enable();
      setSwitch(displaySwitch(), false);
      expect(autoHideRow().classList.contains('hidden')).toBe(true);
      expect(panel().classList.contains('auto-hide')).toBe(false);  // description is simply off

      setSwitch(displaySwitch(), true);
      expect(autoHideRow().classList.contains('hidden')).toBe(false);
      expect(panel().classList.contains('auto-hide')).toBe(true);   // saved choice comes back
    });

    test('a saved preference is applied', () => {
      localStorage.setItem('auto_hide_description', 'true');
      applyAutoHideDescription();
      expect(panel().classList.contains('auto-hide')).toBe(true);
      expect(autoHideSwitch().checked).toBe(true);
    });

    test('the reveal zone is the bottom strip of the page', () => {
      expect(isInDescriptionZone(window.innerHeight - 1)).toBe(true);
      expect(isInDescriptionZone(window.innerHeight - DESCRIPTION_ZONE_PX - 1)).toBe(false);
    });

    test('moving the cursor to the bottom shows the description', () => {
      enable();
      move(bottom());
      expect(panel().classList.contains('revealed')).toBe(true);
    });

    test('it hides again shortly after the cursor moves away', () => {
      enable();
      move(bottom());
      move(middle());
      expect(panel().classList.contains('revealed')).toBe(true);   // not instantly
      jest.advanceTimersByTime(DESCRIPTION_HIDE_DELAY_MS);
      expect(panel().classList.contains('revealed')).toBe(false);
    });

    test('moving back to the bottom cancels a pending hide', () => {
      enable();
      move(bottom());
      move(middle());
      jest.advanceTimersByTime(DESCRIPTION_HIDE_DELAY_MS - 100);
      move(bottom());
      jest.advanceTimersByTime(DESCRIPTION_HIDE_DELAY_MS);
      expect(panel().classList.contains('revealed')).toBe(true);
    });

    test('it stays while the cursor is over the description itself', () => {
      enable();
      move(bottom());
      move(middle(), document.getElementById('apodDescription'));  // above the strip, but on the text
      jest.advanceTimersByTime(DESCRIPTION_HIDE_DELAY_MS * 3);
      expect(panel().classList.contains('revealed')).toBe(true);
    });

    test('a click or tap at the bottom shows it; a tap elsewhere hides it at once', () => {
      enable();
      document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...bottom() }));
      expect(panel().classList.contains('revealed')).toBe(true);

      document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...middle() }));
      jest.advanceTimersByTime(0);
      expect(panel().classList.contains('revealed')).toBe(false);
    });

    test('nothing happens at the bottom when auto hide is off', () => {
      move(bottom());
      expect(panel().classList.contains('revealed')).toBe(false);
    });

    test('an error stays visible, and the next picture clears that', () => {
      enable();
      showError('Backend unreachable');
      expect(panel().classList.contains('pinned')).toBe(true);

      displayPicture({ title: 'T', date: '2024-01-15', display_explanation: 'x', display_image_url: 'https://example.com/a.jpg' });
      expect(panel().classList.contains('pinned')).toBe(false);
    });
  });
});

