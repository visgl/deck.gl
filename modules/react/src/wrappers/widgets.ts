// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Every widget class that @deck.gl/widgets exports, as a component that takes the widget's props.
import type {View} from '@deck.gl/core';
import {
  _LegendWidget as DeckColorScaleWidget,
  CompassWidget as DeckCompassWidget,
  ContextMenuWidget as DeckContextMenuWidget,
  FullscreenWidget as DeckFullscreenWidget,
  _GeocoderWidget as DeckGeocoderWidget,
  GimbalWidget as DeckGimbalWidget,
  IconWidget as DeckIconWidget,
  InfoWidget as DeckInfoWidget,
  LoadingWidget as DeckLoadingWidget,
  PopupWidget as DeckPopupWidget,
  ResetViewWidget as DeckResetViewWidget,
  _ScaleWidget as DeckScaleWidget,
  ScreenshotWidget as DeckScreenshotWidget,
  ScrollbarWidget as DeckScrollbarWidget,
  SelectorWidget as DeckSelectorWidget,
  _SplitterWidget as DeckSplitterWidget,
  _StatsWidget as DeckStatsWidget,
  ThemeWidget as DeckThemeWidget,
  _TimelineWidget as DeckTimelineWidget,
  ToggleWidget as DeckToggleWidget,
  ZoomWidget as DeckZoomWidget
} from '@deck.gl/widgets';
import type {
  ColorScaleWidgetProps,
  CompassWidgetProps,
  ContextMenuWidgetProps,
  FullscreenWidgetProps,
  GeocoderWidgetProps,
  GimbalWidgetProps,
  IconWidgetProps,
  InfoWidgetProps,
  LoadingWidgetProps,
  PopupWidgetProps,
  ResetViewWidgetProps,
  ScaleWidgetProps,
  ScreenshotWidgetProps,
  ScrollbarWidgetProps,
  SelectorWidgetProps,
  SplitterWidgetProps,
  StatsWidgetProps,
  ThemeWidgetProps,
  TimelineWidgetProps,
  ToggleWidgetProps,
  ZoomWidgetProps
} from '@deck.gl/widgets';
import type {ReactElement} from 'react';

import {renderWidget} from './factories';
// From `/reconciler`, the one CommonJS entry that owns the widget content state
import {
  _useReactTooltip as useReactTooltip,
  _useWidgetContentProps as useWidgetContentProps,
  type _ReactContent as ReactContent,
  type _WidgetComponentProps as WidgetComponentProps
} from '../reconciler/index';

/** Renders `_LegendWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function _LegendWidget(props: ColorScaleWidgetProps): ReactElement {
  return renderWidget(new DeckColorScaleWidget(props));
}

/** The slot prop of widgets whose only content prop is `tooltip`. */
const TOOLTIP_SLOT = ['tooltip'] as const;

/**
 * Renders `CompassWidget` from `@deck.gl/widgets`; takes the widget's props. `tooltip` also takes
 * React content.
 */
export function CompassWidget(
  props: WidgetComponentProps<CompassWidgetProps, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckCompassWidget(useWidgetContentProps(props as CompassWidgetProps, TOOLTIP_SLOT))
  );
}

/** Renders `ContextMenuWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function ContextMenuWidget(props: ContextMenuWidgetProps): ReactElement {
  return renderWidget(new DeckContextMenuWidget(props));
}

/** Slot props of `FullscreenWidget`. */
const FULLSCREEN_SLOTS = ['enterTooltip', 'exitTooltip'] as const;

/**
 * Renders `FullscreenWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `enterTooltip` and `exitTooltip` also take React content.
 */
export function FullscreenWidget(
  props: WidgetComponentProps<FullscreenWidgetProps, (typeof FULLSCREEN_SLOTS)[number]>
): ReactElement {
  return renderWidget(
    new DeckFullscreenWidget(
      useWidgetContentProps(props as FullscreenWidgetProps, FULLSCREEN_SLOTS)
    )
  );
}

/** Renders `_GeocoderWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function _GeocoderWidget(props: GeocoderWidgetProps): ReactElement {
  return renderWidget(new DeckGeocoderWidget(props));
}

/**
 * Renders `GimbalWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function GimbalWidget(
  props: WidgetComponentProps<GimbalWidgetProps, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckGimbalWidget(useWidgetContentProps(props as GimbalWidgetProps, TOOLTIP_SLOT))
  );
}

/**
 * Renders `IconWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function IconWidget(
  props: WidgetComponentProps<IconWidgetProps, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckIconWidget(useWidgetContentProps(props as IconWidgetProps, TOOLTIP_SLOT))
  );
}

/** What `InfoWidget`'s `getTooltip` can return: anything the widget accepts, plus React content. */
type InfoTooltipResult =
  | ReturnType<NonNullable<InfoWidgetProps['getTooltip']>>
  | ReactContent
  | (Omit<InfoTooltipContent, 'element'> & {
      element?: InfoTooltipContent['element'] | ReactContent;
    });

/** The object form of `InfoWidget`'s `getTooltip` result. */
type InfoTooltipContent = Exclude<
  ReturnType<NonNullable<InfoWidgetProps['getTooltip']>>,
  string | null | undefined
>;

/** Props of the `InfoWidget` component. */
export type InfoWidgetComponentProps = Omit<InfoWidgetProps, 'getTooltip'> & {
  getTooltip?: (
    ...args: Parameters<NonNullable<InfoWidgetProps['getTooltip']>>
  ) => InfoTooltipResult;
};

/**
 * Renders `InfoWidget` from `@deck.gl/widgets` and takes the same props. `getTooltip` can also
 * return React content, either as the result or in its `element` field.
 */
export function InfoWidget(props: InfoWidgetComponentProps): ReactElement {
  // Changing `id` or `viewId` creates a new widget, so unmount any content still showing
  const getTooltip = useReactTooltip(props.getTooltip, `${props.id}\0${props.viewId}`);
  return renderWidget(new DeckInfoWidget({...props, getTooltip} as InfoWidgetProps));
}

/**
 * Renders `LoadingWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function LoadingWidget(
  props: WidgetComponentProps<LoadingWidgetProps, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckLoadingWidget(useWidgetContentProps(props as LoadingWidgetProps, TOOLTIP_SLOT))
  );
}

/** Slot props of `PopupWidget`. */
const POPUP_SLOTS = ['content', 'marker'] as const;

/**
 * Renders `PopupWidget` from `@deck.gl/widgets` and takes the same props. `content` and `marker`
 * can also be React content.
 */
export function PopupWidget(
  props: Omit<WidgetComponentProps<PopupWidgetProps, (typeof POPUP_SLOTS)[number]>, 'marker'> & {
    /** The widget's `marker`, or a React element. A plain string isn't accepted. */
    marker?: PopupWidgetProps['marker'] | ReactElement;
  }
): ReactElement {
  return renderWidget(
    new DeckPopupWidget(
      useWidgetContentProps(props as PopupWidgetProps, POPUP_SLOTS, element => ({element}))
    )
  );
}

/**
 * Renders `ResetViewWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function ResetViewWidget<ViewsT extends View | View[] | null = null>(
  props: WidgetComponentProps<ResetViewWidgetProps<ViewsT>, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckResetViewWidget(
      useWidgetContentProps(props as ResetViewWidgetProps<ViewsT>, TOOLTIP_SLOT)
    )
  );
}

/** Renders `_ScaleWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function _ScaleWidget(props: ScaleWidgetProps): ReactElement {
  return renderWidget(new DeckScaleWidget(props));
}

/**
 * Renders `ScreenshotWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function ScreenshotWidget(
  props: WidgetComponentProps<ScreenshotWidgetProps, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckScreenshotWidget(useWidgetContentProps(props as ScreenshotWidgetProps, TOOLTIP_SLOT))
  );
}

/** Renders `ScrollbarWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function ScrollbarWidget(props: ScrollbarWidgetProps): ReactElement {
  return renderWidget(new DeckScrollbarWidget(props));
}

/**
 * Renders `SelectorWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` also takes React content.
 */
export function SelectorWidget<ValueT = string>(
  props: WidgetComponentProps<SelectorWidgetProps<ValueT>, (typeof TOOLTIP_SLOT)[number]>
): ReactElement {
  return renderWidget(
    new DeckSelectorWidget(
      useWidgetContentProps(props as SelectorWidgetProps<ValueT>, TOOLTIP_SLOT)
    )
  );
}

/** Renders `_SplitterWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function _SplitterWidget<ViewsT extends View[] = View[]>(
  props: SplitterWidgetProps<ViewsT>
): ReactElement {
  return renderWidget(new DeckSplitterWidget(props));
}

/** Renders `_StatsWidget` from `@deck.gl/widgets`; takes the widget's props. */
export function _StatsWidget(props: StatsWidgetProps): ReactElement {
  return renderWidget(new DeckStatsWidget(props));
}

/** Slot props of `ThemeWidget`. */
const THEME_SLOTS = ['lightModeTooltip', 'darkModeTooltip'] as const;

/**
 * Renders `ThemeWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `lightModeTooltip` and `darkModeTooltip` also take React content.
 */
export function ThemeWidget(
  props: WidgetComponentProps<ThemeWidgetProps, (typeof THEME_SLOTS)[number]>
): ReactElement {
  return renderWidget(
    new DeckThemeWidget(useWidgetContentProps(props as ThemeWidgetProps, THEME_SLOTS))
  );
}

/** Slot props of `_TimelineWidget`. */
const TIMELINE_SLOTS = ['playTooltip', 'pauseTooltip'] as const;

/**
 * Renders `_TimelineWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `playTooltip` and `pauseTooltip` also take React content.
 */
export function _TimelineWidget(
  props: WidgetComponentProps<TimelineWidgetProps, (typeof TIMELINE_SLOTS)[number]>
): ReactElement {
  return renderWidget(
    new DeckTimelineWidget(useWidgetContentProps(props as TimelineWidgetProps, TIMELINE_SLOTS))
  );
}

/** Slot props of `ToggleWidget`. */
const TOGGLE_SLOTS = ['tooltip', 'onTooltip'] as const;

/**
 * Renders `ToggleWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `tooltip` and `onTooltip` also take React content.
 */
export function ToggleWidget(
  props: WidgetComponentProps<ToggleWidgetProps, (typeof TOGGLE_SLOTS)[number]>
): ReactElement {
  return renderWidget(
    new DeckToggleWidget(useWidgetContentProps(props as ToggleWidgetProps, TOGGLE_SLOTS))
  );
}

/** Slot props of `ZoomWidget`. */
const ZOOM_SLOTS = ['zoomInTooltip', 'zoomOutTooltip'] as const;

/**
 * Renders `ZoomWidget` from `@deck.gl/widgets`; takes the widget's props.
 * `zoomInTooltip` and `zoomOutTooltip` also take React content.
 */
export function ZoomWidget(
  props: WidgetComponentProps<ZoomWidgetProps, (typeof ZOOM_SLOTS)[number]>
): ReactElement {
  return renderWidget(
    new DeckZoomWidget(useWidgetContentProps(props as ZoomWidgetProps, ZOOM_SLOTS))
  );
}

export {_LegendWidget as _ColorScaleWidget};
