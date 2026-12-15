// Extension usage statistics (extension/analytics.js): GA4 Measurement Protocol page_view
const path = require('path');

const MODULE = path.join(__dirname, '../../extension/analytics.js');

function load() {
  jest.resetModules();
  return require(MODULE);
}

describe('extension analytics', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn().mockResolvedValue({});
    global.CONFIG = { ANALYTICS_MEASUREMENT_ID: 'G-TEST123', ANALYTICS_API_SECRET: 'secret-xyz' };
    global.chrome = { runtime: { getManifest: () => ({ version: '9.9.9' }) } };
    delete global.browser;
    Object.defineProperty(global.crypto || (global.crypto = {}), 'randomUUID', {
      value: () => '11111111-2222-4333-8444-555555555555', configurable: true,
    });
  });

  afterEach(() => {
    delete global.CONFIG;
    delete global.chrome;
    delete global.browser;
  });

  test('sends one page_view to the Measurement Protocol with the configured property', async () => {
    const { sendPageView } = load();
    expect(await sendPageView()).toBe(true);

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('https://www.google-analytics.com/mp/collect?measurement_id=G-TEST123&api_secret=secret-xyz');
    expect(options.method).toBe('POST');
    expect(options.mode).toBe('no-cors');   // no CORS preflight, no extra host permission

    const body = JSON.parse(options.body);
    expect(body.client_id).toBe('11111111-2222-4333-8444-555555555555');
    expect(body.events).toHaveLength(1);
    expect(body.events[0].name).toBe('page_view');
    expect(body.events[0].params.extension_version).toBe('9.9.9');
    expect(body.events[0].params.engagement_time_msec).toBeGreaterThan(0);
    expect(body.events[0].params.page_location).toBe(location.href);
  });

  test('sends nothing without a measurement id or API secret (local development)', async () => {
    global.CONFIG = { ANALYTICS_MEASUREMENT_ID: '', ANALYTICS_API_SECRET: '' };
    const { sendPageView } = load();
    expect(await sendPageView()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('keeps the same anonymous client id between new tabs', () => {
    const { getClientId } = load();
    const first = getClientId();
    expect(localStorage.getItem('analytics_client_id')).toBe(first);
    global.crypto.randomUUID = () => 'changed';
    expect(getClientId()).toBe(first);
  });

  test('a new tab within 30 minutes stays in the same session, a later one starts a new session', () => {
    const { getSessionId } = load();
    const first = getSessionId(1000);
    expect(first).toBe('1000');
    expect(getSessionId(1000 + 29 * 60)).toBe('1000');
    // the 30 minutes count from the last tab, not from the first
    expect(getSessionId(1000 + 29 * 60 + 29 * 60)).toBe('1000');
    expect(getSessionId(1000 + 29 * 60 + 29 * 60 + 31 * 60)).toBe(String(1000 + 29 * 60 + 29 * 60 + 31 * 60));
  });

  test('copes with a corrupted session value', () => {
    localStorage.setItem('analytics_session', '{not json');
    const { getSessionId } = load();
    expect(getSessionId(5000)).toBe('5000');
  });

  test('Firefox: sends nothing when the person declined data collection', async () => {
    global.browser = { permissions: { contains: jest.fn().mockResolvedValue(false) } };
    const { sendPageView } = load();
    expect(await sendPageView()).toBe(false);
    expect(browser.permissions.contains).toHaveBeenCalledWith({ data_collection: ['technicalAndInteraction'] });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Firefox: sends when data collection is allowed', async () => {
    global.browser = { permissions: { contains: jest.fn().mockResolvedValue(true) } };
    const { sendPageView } = load();
    expect(await sendPageView()).toBe(true);
  });

  test('a browser that does not know data collection permissions still sends', async () => {
    global.browser = { permissions: { contains: jest.fn().mockRejectedValue(new Error('unsupported')) } };
    const { sendPageView } = load();
    expect(await sendPageView()).toBe(true);
  });

  test('a network failure never throws', async () => {
    fetch.mockRejectedValue(new Error('offline'));
    const { sendPageView } = load();
    await expect(sendPageView()).resolves.toBe(false);
  });
});
