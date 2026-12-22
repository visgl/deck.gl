// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  log,
  _deepEqual as deepEqual,
  _applyStyles as applyStyles,
  _removeStyles as removeStyles
} from '@deck.gl/core';
import {Widget, type WidgetProps, type WidgetPlacement} from '@deck.gl/core';
import {render} from 'preact';
// import {useCallback} from 'preact/hooks';
import {IconButton} from './lib/components/icon-button';
import type {DeckWidgetTheme} from './themes';
import {LightGlassTheme, DarkGlassTheme} from './themes';

export type ThemeWidgetProps = WidgetProps & {
  /** Widget positioning within the view. Default 'top-left'. */
  placement?: WidgetPlacement;
  /** View to attach to and interact with. Required when using multiple views. */
  viewId?: string | null;
  /** Tooltip message when dark mode is selected. */
  lightModeLabel?: string;
  /** Custom tooltip content when dark mode is selected. Overrides lightModeLabel for tooltip display. */
  lightModeTooltip?: string | HTMLElement | false;
  /** Styles for light mode theme */
  lightModeTheme?: DeckWidgetTheme;
  /** Tooltip message when light mode is selected. */
  darkModeLabel?: string;
  /** Custom tooltip content when light mode is selected. Overrides darkModeLabel for tooltip display. */
  darkModeTooltip?: string | HTMLElement | false;
  /** Styles for dark mode theme */
  darkModeTheme?: DeckWidgetTheme;
  /** Initial theme mode for uncontrolled usage. 'auto' reads the browser default setting */
  initialThemeMode?: 'auto' | 'light' | 'dark';
  /**
   * Controlled theme mode. When provided, the widget is in controlled mode
   * and this prop determines the current theme.
   */
  themeMode?: 'light' | 'dark';
  /**
   * Callback when the user clicks the theme toggle button.
   * In controlled mode, use this to update the themeMode prop.
   * In uncontrolled mode, this is called after the internal state updates.
   */
  onThemeModeChange?: (newMode: 'light' | 'dark') => void;
};

/**
 * The ThemeWidgets that themed each element, the most recent last. Several can share one element,
 * such as the map container of two overlays on one map.
 */
const THEMED_WIDGETS = new WeakMap<HTMLElement, ThemeWidget[]>();

export class ThemeWidget extends Widget<ThemeWidgetProps> {
  static defaultProps: Required<ThemeWidgetProps> = {
    ...Widget.defaultProps,
    id: 'theme',
    placement: 'top-left',
    viewId: null,
    lightModeLabel: 'Light Mode',
    lightModeTooltip: undefined!,
    lightModeTheme: LightGlassTheme,
    darkModeLabel: 'Dark Mode',
    darkModeTooltip: undefined!,
    darkModeTheme: DarkGlassTheme,
    initialThemeMode: 'auto',
    themeMode: undefined!,
    onThemeModeChange: () => {}
  };

  className = 'deck-widget-theme';
  placement: WidgetPlacement = 'top-left';
  themeMode: 'light' | 'dark' = 'dark';
  appliedTheme: DeckWidgetTheme = {};
  /**
   * The element that `appliedTheme` was written to. It can outlive the widget, as the map
   * container does with MapboxOverlay and MapLibreOverlay, so the theme is removed from it when
   * the widget is removed.
   */
  private _themedElement: HTMLElement | null = null;

  constructor(props: ThemeWidgetProps = {}) {
    super(props);
    this.themeMode = this._getInitialThemeMode();
    this.setProps(this.props);
  }

  // eslint-disable-next-line complexity
  setProps(props: Partial<ThemeWidgetProps>) {
    this.placement = props.placement ?? this.placement;
    this.viewId = props.viewId ?? this.viewId;
    super.setProps(props);
  }

  /** Removes the theme from the element it was applied to. */
  onRemove(): void {
    this._releaseThemedElement();
    this.appliedTheme = {};
  }

  /**
   * Removes this widget's theme from the element it themed. Another ThemeWidget that themed the
   * same element gets its theme back on it.
   */
  private _releaseThemedElement(): void {
    const element = this._themedElement;
    if (!element) return;
    this._themedElement = null;
    const widgets = (THEMED_WIDGETS.get(element) ?? []).filter(widget => widget !== this);
    removeStyles(element, this.appliedTheme);
    if (widgets.length > 0) {
      THEMED_WIDGETS.set(element, widgets);
      applyStyles(element, widgets[widgets.length - 1].appliedTheme);
    } else {
      THEMED_WIDGETS.delete(element);
    }
  }

  onRenderHTML(rootElement: HTMLElement): void {
    const {lightModeLabel, darkModeLabel, lightModeTooltip, darkModeTooltip} = this.props;
    const currentMode = this.getThemeMode();
    this._applyTheme(currentMode, rootElement);

    render(
      <IconButton
        onClick={this._handleClick.bind(this)}
        label={currentMode === 'dark' ? darkModeLabel : lightModeLabel}
        tooltip={currentMode === 'dark' ? darkModeTooltip : lightModeTooltip}
        className={currentMode === 'dark' ? 'deck-widget-moon' : 'deck-widget-sun'}
      />,
      rootElement
    );
  }

  /**
   * Returns the current theme mode.
   * In controlled mode, returns the themeMode prop.
   * In uncontrolled mode, returns the internal state.
   */
  getThemeMode(): 'light' | 'dark' {
    return this.props.themeMode ?? this.themeMode;
  }

  _handleClick() {
    const currentMode = this.getThemeMode();
    const nextMode = currentMode === 'dark' ? 'light' : 'dark';

    // Always call callback if provided
    this.props.onThemeModeChange?.(nextMode);

    // Only update internal state if uncontrolled
    if (this.props.themeMode === undefined) {
      this.themeMode = nextMode;
      this.updateHTML();
    }
    // In controlled mode, parent will update themeMode prop which triggers _applyTheme via setProps
  }

  /** Apply theme styling without changing internal state */
  _applyTheme(themeMode: 'light' | 'dark', rootElement: HTMLElement) {
    const themeStyle = themeMode === 'dark' ? this.props.darkModeTheme : this.props.lightModeTheme;
    // An overlay that puts widgets outside deck.gl's widget container, as MapboxOverlay and
    // MapLibreOverlay do in the map's control corners, marks an element that holds every widget
    const container =
      rootElement.closest<HTMLElement>('.deck-widget-theme-root') ||
      rootElement.closest<HTMLElement>('.deck-widget-container');
    if (!container) return;
    if (container === this._themedElement && deepEqual(themeStyle, this.appliedTheme, 1)) {
      return;
    }

    if (container !== this._themedElement) {
      this._releaseThemedElement();
    } else {
      removeStyles(container, this.appliedTheme);
    }
    applyStyles(container, themeStyle);
    this._themedElement = container;
    this.appliedTheme = themeStyle;
    const widgets = (THEMED_WIDGETS.get(container) ?? []).filter(widget => widget !== this);
    THEMED_WIDGETS.set(container, [...widgets, this]);

    const label = themeMode === 'dark' ? this.props.darkModeLabel : this.props.lightModeLabel;
    log.log(1, `Switched theme to ${label}`, themeStyle)();
  }

  /** Read browser preference */
  _getInitialThemeMode(): 'light' | 'dark' {
    const {initialThemeMode} = this.props;
    if (initialThemeMode !== 'auto') {
      return initialThemeMode;
    }
    if (typeof window === 'undefined') {
      return 'light';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
