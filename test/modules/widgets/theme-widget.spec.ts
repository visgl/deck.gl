// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {ThemeWidget} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('ThemeWidget - uncontrolled: initialThemeMode sets starting state', () => {
  const widget = new ThemeWidget({initialThemeMode: 'light'});
  expect(widget.getThemeMode()).toBe('light');
});

test('ThemeWidget - uncontrolled: initialThemeMode dark', () => {
  const widget = new ThemeWidget({initialThemeMode: 'dark'});
  expect(widget.getThemeMode()).toBe('dark');
});

test('ThemeWidget - controlled: getThemeMode returns themeMode prop', () => {
  const widget = new ThemeWidget({themeMode: 'light'});
  expect(widget.getThemeMode()).toBe('light');

  widget.setProps({themeMode: 'dark'});
  expect(widget.getThemeMode()).toBe('dark');
});

test('ThemeWidget - controlled: _handleClick calls onThemeModeChange but does not update internal state', () => {
  const onThemeModeChange = vi.fn();
  const widget = new ThemeWidget({themeMode: 'dark', onThemeModeChange});
  const internalBefore = widget.themeMode;

  (widget as any)._handleClick();

  expect(onThemeModeChange).toHaveBeenCalledWith('light');
  expect(widget.themeMode).toBe(internalBefore);
  expect(widget.getThemeMode()).toBe('dark');
});

test('ThemeWidget - uncontrolled: _handleClick updates internal state and calls callback', () => {
  const onThemeModeChange = vi.fn();
  const widget = new ThemeWidget({initialThemeMode: 'dark', onThemeModeChange});

  expect(widget.getThemeMode()).toBe('dark');
  (widget as any)._handleClick();

  expect(onThemeModeChange).toHaveBeenCalledWith('light');
  expect(widget.themeMode).toBe('light');
});

test('ThemeWidget - button label and icon reflect current mode', async () => {
  testInstance = new WidgetTester({
    widgets: [
      new ThemeWidget({
        themeMode: 'dark',
        darkModeLabel: 'Dark Mode',
        lightModeLabel: 'Light Mode'
      })
    ]
  });

  await testInstance.idle();
  let button = testInstance.findElements(
    '.deck-widget-theme .deck-widget-icon-button'
  )[0] as HTMLButtonElement;
  expect(button.getAttribute('aria-label')).toBe('Dark Mode');
  expect(button.className).toContain('deck-widget-moon');

  testInstance.setProps({
    widgets: [
      new ThemeWidget({
        themeMode: 'light',
        darkModeLabel: 'Dark Mode',
        lightModeLabel: 'Light Mode'
      })
    ]
  });
  await testInstance.idle();

  button = testInstance.findElements(
    '.deck-widget-theme .deck-widget-icon-button'
  )[0] as HTMLButtonElement;
  expect(button.getAttribute('aria-label')).toBe('Light Mode');
  expect(button.className).toContain('deck-widget-sun');
});

test('ThemeWidget - tooltip matches label mode', async () => {
  testInstance = new WidgetTester({
    widgets: [
      new ThemeWidget({
        themeMode: 'dark',
        darkModeLabel: 'Dark Mode',
        lightModeLabel: 'Light Mode',
        darkModeTooltip: 'Currently Dark',
        lightModeTooltip: 'Currently Light'
      })
    ]
  });

  await testInstance.idle();
  let button = testInstance.findElements(
    '.deck-widget-theme .deck-widget-icon-button'
  )[0] as HTMLButtonElement;
  expect(button.getAttribute('aria-label')).toBe('Dark Mode');

  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  let tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip).toBeTruthy();
  expect(tooltip.textContent).toBe('Currently Dark');

  button.dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
  await testInstance.idle();

  testInstance.setProps({
    widgets: [
      new ThemeWidget({
        themeMode: 'light',
        darkModeLabel: 'Dark Mode',
        lightModeLabel: 'Light Mode',
        darkModeTooltip: 'Currently Dark',
        lightModeTooltip: 'Currently Light'
      })
    ]
  });
  await testInstance.idle();

  button = testInstance.findElements(
    '.deck-widget-theme .deck-widget-icon-button'
  )[0] as HTMLButtonElement;
  expect(button.getAttribute('aria-label')).toBe('Light Mode');

  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip).toBeTruthy();
  expect(tooltip.textContent).toBe('Currently Light');
});

test('ThemeWidget - tooltip falls back to label when tooltip prop not set', async () => {
  testInstance = new WidgetTester({
    widgets: [
      new ThemeWidget({
        themeMode: 'dark',
        darkModeLabel: 'Dark Mode',
        lightModeLabel: 'Light Mode'
      })
    ]
  });

  await testInstance.idle();
  const button = testInstance.findElements(
    '.deck-widget-theme .deck-widget-icon-button'
  )[0] as HTMLButtonElement;

  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  const tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip).toBeTruthy();
  expect(tooltip.textContent).toBe('Dark Mode');
});

test('ThemeWidget - applies theme to widget container', async () => {
  const lightModeTheme = {
    '--button-background': 'rgb(250, 250, 250)',
    '--menu-background': 'rgb(240, 240, 240)'
  };
  const darkModeTheme = {
    '--button-background': 'rgb(10, 10, 10)',
    '--menu-background': 'rgb(20, 20, 20)'
  };

  testInstance = new WidgetTester({
    widgets: [
      new ThemeWidget({
        initialThemeMode: 'dark',
        lightModeTheme,
        darkModeTheme
      })
    ]
  });

  await testInstance.idle();
  const container = testInstance.findElements('')[0] as HTMLDivElement;
  expect(container).toBeTruthy();
  expect(container.style.getPropertyValue('--button-background')).toBe('rgb(10, 10, 10)');
  expect(container.style.getPropertyValue('--menu-background')).toBe('rgb(20, 20, 20)');

  testInstance.click('.deck-widget-theme .deck-widget-icon-button');
  await testInstance.idle();

  expect(container.style.getPropertyValue('--button-background')).toBe('rgb(250, 250, 250)');
  expect(container.style.getPropertyValue('--menu-background')).toBe('rgb(240, 240, 240)');
});

test('ThemeWidget - applies theme to the theme root that holds widgets outside the container', async () => {
  const darkModeTheme = {'--button-background': 'rgb(10, 10, 10)'};
  // Like MapboxOverlay: the map container holds a control corner outside deck.gl's container
  const themeRoot = document.createElement('div');
  themeRoot.className = 'deck-widget-theme-root';
  const corner = themeRoot.appendChild(document.createElement('div'));
  document.body.append(themeRoot);

  try {
    testInstance = new WidgetTester({
      widgets: [new ThemeWidget({initialThemeMode: 'dark', darkModeTheme, _container: corner})]
    });
    await testInstance.idle();

    expect(corner.querySelector('.deck-widget-theme'), 'Widget is in the corner').toBeTruthy();
    expect(themeRoot.style.getPropertyValue('--button-background')).toBe('rgb(10, 10, 10)');
  } finally {
    themeRoot.remove();
  }
});

test('ThemeWidget - removes its theme from a theme root that outlives it', async () => {
  const darkModeTheme = {'--button-background': 'rgb(10, 10, 10)'};
  // Like the map container of MapboxOverlay, which stays after the overlay is removed
  const themeRoot = document.createElement('div');
  themeRoot.className = 'deck-widget-theme-root';
  const corner = themeRoot.appendChild(document.createElement('div'));
  document.body.append(themeRoot);
  const widget = new ThemeWidget({initialThemeMode: 'dark', darkModeTheme, _container: corner});

  try {
    testInstance = new WidgetTester({widgets: [widget]});
    await testInstance.idle();
    expect(themeRoot.style.getPropertyValue('--button-background')).toBe('rgb(10, 10, 10)');

    testInstance.setProps({widgets: []});
    expect(themeRoot.style.getPropertyValue('--button-background'), 'Theme removed').toBe('');

    // The same instance, added again, themes the root again
    testInstance.setProps({widgets: [widget]});
    await testInstance.idle();
    expect(themeRoot.style.getPropertyValue('--button-background')).toBe('rgb(10, 10, 10)');
  } finally {
    themeRoot.remove();
  }
});

test('ThemeWidget - another ThemeWidget on the same theme root keeps its theme', async () => {
  // Like two overlays on one map, each with a ThemeWidget
  const themeRoot = document.createElement('div');
  themeRoot.className = 'deck-widget-theme-root';
  const firstCorner = themeRoot.appendChild(document.createElement('div'));
  const secondCorner = themeRoot.appendChild(document.createElement('div'));
  document.body.append(themeRoot);
  const first = new ThemeWidget({
    id: 'first',
    initialThemeMode: 'dark',
    darkModeTheme: {'--button-background': 'rgb(10, 10, 10)', '--button-stroke': 'rgb(1, 1, 1)'},
    _container: firstCorner
  });
  const second = new ThemeWidget({
    id: 'second',
    initialThemeMode: 'dark',
    darkModeTheme: {'--button-background': 'rgb(20, 20, 20)'},
    _container: secondCorner
  });
  const getStyle = (name: string) => themeRoot.style.getPropertyValue(name);

  try {
    testInstance = new WidgetTester({widgets: [first, second]});
    await testInstance.idle();
    expect(getStyle('--button-background'), 'The last theme applied wins').toBe('rgb(20, 20, 20)');

    testInstance.setProps({widgets: [first]});
    expect(getStyle('--button-background'), 'The remaining theme is back').toBe('rgb(10, 10, 10)');
    expect(getStyle('--button-stroke')).toBe('rgb(1, 1, 1)');

    testInstance.setProps({widgets: []});
    expect(getStyle('--button-background'), 'Removed with the last widget').toBe('');
    expect(getStyle('--button-stroke')).toBe('');
  } finally {
    themeRoot.remove();
  }
});
