import * as React from 'react';
import {act, fireEvent, render} from '@testing-library/react-native';
import {App} from '../src/App';
import {ASK_PAGE_FOR_BACK_JS, RETRY_DELAY_MS, START_URL, USER_AGENT} from '../src/config';

// A stand-in for the native WebView that records its props and the scripts injected into it
const mockWebViewProps: any[] = [];
const mockInject = jest.fn();
jest.mock('@amazon-devices/webview', () => {
  const ReactLib = require('react');
  const View = 'View';
  return {
    WebView: ReactLib.forwardRef((props: any, ref: any) => {
      mockWebViewProps.push(props);
      ReactLib.useImperativeHandle(ref, () => ({injectJavaScript: mockInject}));
      return ReactLib.createElement(View, {testID: 'webview'});
    }),
  };
});

const mockHideSplash = jest.fn();
// "react-native" is an alias of this package on Vega, and it only holds interfaces off the device,
// so everything the app uses from it is a stand-in here (like the project template's own test does)
jest.mock('@amazon-devices/react-native-kepler', () => ({
  usePreventHideSplashScreen: jest.fn(),
  useHideSplashScreenCallback: jest.fn(() => mockHideSplash),
  StyleSheet: {
    create: (styles: unknown) => styles,
    // the testing library flattens styles to tell whether an element is hidden
    flatten: (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean)),
  },
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  BackHandler: {addEventListener: jest.fn(), exitApp: jest.fn()},
}));

const mockBackHandler = require('@amazon-devices/react-native-kepler').BackHandler;

const lastProps = () => mockWebViewProps[mockWebViewProps.length - 1];

describe('Picture of the Day (Vega)', () => {
  let backHandlers: Array<() => boolean>;
  let exitApp: jest.Mock;

  beforeEach(() => {
    mockWebViewProps.length = 0;
    mockInject.mockClear();
    mockHideSplash.mockClear();
    backHandlers = [];
    mockBackHandler.addEventListener.mockReset().mockImplementation((_name: any, handler: any) => {
      backHandlers.push(handler);
      return {remove: () => { backHandlers = backHandlers.filter(h => h !== handler); }};
    });
    exitApp = mockBackHandler.exitApp.mockReset();
  });

  const pressBack = () => backHandlers[backHandlers.length - 1]();

  it('shows the site in TV mode, with a plain user agent and no system key events', () => {
    render(<App />);
    expect(lastProps().source).toEqual({uri: START_URL});
    expect(START_URL).toContain('?tv=1');
    expect(lastProps().userAgent).toBe(USER_AGENT);
    expect(USER_AGENT).not.toMatch(/wv|Build\//);
    expect(lastProps().allowSystemKeyEvents).toBeUndefined();   // else the page would also see Back
    expect(lastProps().mixedContentMode).toBe('never');
    expect(lastProps().domStorageEnabled).toBe(true);           // the page keeps its settings in localStorage
  });

  it('hides the splash screen once the page has loaded', () => {
    render(<App />);
    act(() => lastProps().onLoad({}));
    expect(mockHideSplash).toHaveBeenCalled();
  });

  it('Back asks the page first and does not exit by itself', () => {
    render(<App />);
    expect(pressBack()).toBe(true);
    expect(mockInject).toHaveBeenCalledWith(ASK_PAGE_FOR_BACK_JS);
    expect(exitApp).not.toHaveBeenCalled();
  });

  it('stays open when the page used Back (it closed its settings), exits when it did not', () => {
    render(<App />);
    act(() => lastProps().onMessage({nativeEvent: {data: 'true'}}));
    expect(exitApp).not.toHaveBeenCalled();
    act(() => lastProps().onMessage({nativeEvent: {data: 'false'}}));
    expect(exitApp).toHaveBeenCalledTimes(1);
  });

  describe('when the page cannot be loaded', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('shows a retry screen instead of a blank page, and Back exits from it', () => {
      const {queryByTestId, getByText} = render(<App />);
      act(() => lastProps().onError({nativeEvent: {code: -2, url: START_URL, description: 'offline'}}));
      expect(queryByTestId('webview')).toBeNull();
      expect(getByText("Can't reach Picture of the Day")).toBeTruthy();
      pressBack();
      expect(exitApp).toHaveBeenCalled();
    });

    it('ignores HTTP errors of pictures and other sub-resources', () => {
      const {queryByTestId} = render(<App />);
      act(() => lastProps().onHttpError({nativeEvent: {isMainFrame: false, statusCode: 404, url: 'x', description: ''}}));
      expect(queryByTestId('webview')).not.toBeNull();
      act(() => lastProps().onHttpError({nativeEvent: {isMainFrame: true, statusCode: 503, url: START_URL, description: ''}}));
      expect(queryByTestId('webview')).toBeNull();
    });

    it('tries again by itself after a while, and on the button', () => {
      const {queryByTestId, getByText} = render(<App />);
      act(() => lastProps().onError({nativeEvent: {code: -2, url: START_URL, description: 'offline'}}));
      act(() => { jest.advanceTimersByTime(RETRY_DELAY_MS); });
      expect(queryByTestId('webview')).not.toBeNull();

      act(() => lastProps().onError({nativeEvent: {code: -2, url: START_URL, description: 'offline'}}));
      fireEvent.press(getByText('Try again now'));
      expect(queryByTestId('webview')).not.toBeNull();
    });
  });
});
