# Deck

`Deck` is a class that takes deck.gl layer instances and viewport parameters, renders those layers as a transparent overlay, and handles events.

If you are using React, you should not use this class directly. Instead you should be rendering the [DeckGL](../react/deckgl.md) React component.


## Usage

```js
// Basic standalone use
import {Deck} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';

const deck = new Deck({
  initialViewState: {
    longitude: -122.45,
    latitude: 37.78,
    zoom: 12
  },
  controller: true,
  layers: [
    new ScatterplotLayer({data})
  ]
});
```

## Constructor

Creates a new Deck instance.

```js
const deck = new Deck(props);
```

Parameters:

See the [Properties](#properties) section.


## Properties

### Initialization Settings

The following properties are used to initialize a `Deck` instance. Any custom value should always be provided to the `Deck` constructor. Changing them with `setProps` afterwards will have no effect.

#### `canvas` (HTMLCanvasElement | String, optional) {#canvas}

The canvas to render into. It can be either a HTMLCanvasElement or the element id, and will be auto-created if not supplied.

When Deck creates a WebGL device for a supplied canvas, finalizing the last Deck using it disposes of the device wrapper and its resize observers. By default the WebGL context stays available for reuse. Pass `deviceProps.ownsHandle: true` if Deck should also release the context when the canvas is removed during finalization.

#### `_canvases` ((HTMLCanvasElement | String)[], optional) {#_canvases}

Experimental: presentation canvases for multi-canvas mode. Deck renders into an offscreen default context and presents the result into one `PresentationContext` per canvas entry. String entries are resolved as DOM element ids. Views without an explicit [`canvasId`](./view.md#canvasid) render into the first configured canvas.

This is a separate experimental opt-in so the existing single-canvas [`canvas`](#canvas) property's accepted values and behavior remain unchanged. Applications that do not provide `_canvases` continue to use the existing single-canvas rendering, event handling, and integration paths.

Unlike the other initialization settings in this section, `_canvases` is maintained when updated with `setProps()`. Deck diffs the array and creates, reuses, or destroys presentation targets as needed.

Notes:

* Do not supply `canvas` and `_canvases` together.
* `_canvases` is not compatible with `gl`.
* In multi-canvas mode, each canvas gets its own event manager and controller routing.
* `_canvases: []` keeps the offscreen-backed device path active but does not create any presentation targets.

Use `deck.getCanvasContext(viewId)` to access the presentation context assigned to a view. Canvas identifiers remain an internal presentation-target detail; Deck APIs that associate resources with a view accept its view id.

#### `device` ([Device](https://luma.gl/docs/api-reference/core/device)) {#device}

luma.gl Device used to manage the application's connection with the GPU. Will be auto-created if not supplied.

When a `Device` is supplied, Deck does not destroy it when finalized. While the `Deck` instance is active, Deck owns the `device.props.onResize` callback for the active render canvas context; use `DeckProps.onResize` to observe Deck canvas resizes.

#### `deviceProps` ([DeviceProps](https://luma.gl/docs/api-reference/core/device#deviceprops) | [WebGLDeviceProps](https://luma.gl/docs/api-reference/webgl/#webgldeviceprops)) {#deviceprops}

Options used for creating a new luma.gl GPU [Device](https://luma.gl/docs/api-reference/core/device). 

Note that when using WebGL, `props.deviceProps.webgl` can be used to specify [WebGL context attributes](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext#contextattributes).

#### `gl` (WebGLContext) {#gl}

WebGL context to use. This prop is deprecated and replaced by `device`.

#### `id` (string) {#id}

* Default: `'deckgl-overlay'`

ID assigned to the canvas that is created by this `Deck` instance, to allow style customization in CSS.

#### `parent` (HTMLElement) {#parent}

* Default: `document.body`

The container to append the auto-created canvas to.

#### `debug` (boolean) {#debug}

* Default: `false`

Flag to enable GPU debug mode when initializing a device. Import the luma.gl WebGL debug subpath to register the optional debugging tools. The tools are loaded on demand when debug mode is enabled:

```js
import '@luma.gl/core/webgl-debug';
import {Deck} from '@deck.gl/core';

new Deck({
  // ...
  debug: true
})
```

Notes:

- Debug mode is slower as it will use synchronous operations to keep track of GPU state.
- This option applies when Deck creates a device or attaches to a supplied `gl` context. It does not change an externally supplied `device` or an already initialized device.
- `deviceProps.debug`, if supplied, overrides this option.

#### `_typedArrayManagerProps` (object) {#_typedarraymanagerprops}

* Default: {}

(Experimental) May contain the following fields:
  - `overAlloc` (number) - Default `2`. By default, attributes are allocated twice the memory than they actually need (on both CPU and GPU). Must be larger than `1`.
  - `poolSize` (number) - Default `100`. When memory reallocation is needed, old chunks are held on to and recycled. Smaller number uses less CPU memory. Can be any number `>=0`.

The above default settings make data updates faster, at the price of using more memory. If the app does not anticipate frequent data changes, they may be aggressively reduced:

```js
new Deck({
  // ...
  _typedArrayManagerProps: isMobile ? {overAlloc: 1, poolSize: 0} : null
})
```


### Rendering Configuration

#### `width` (number | string) {#width}

* Default: `'100%'`

Width of the canvas, a number in pixels or a valid CSS string.

#### `height` (number | string) {#height}

* Default: `'100%'`

Height of the canvas, a number in pixels or a valid CSS string.

#### `style` (object) {#style}

Additional CSS styles for the canvas.

#### `useDevicePixels` (boolean | number) {#usedevicepixels}

* Default: `true`

Controls the resolution of drawing buffer used for rendering.

* `true`: `Device (physical) pixels` resolution is used for rendering, this resolution is defined by `window.devicePixelRatio`. On Retina/HD systems this resolution is usually twice as big as `CSS pixels` resolution.
* `false`: `CSS pixels` resolution (equal to the canvas size) is used for rendering.
* `Number` (Experimental): Specified Number is used as a custom ratio (drawing buffer resolution to `CSS pixel` resolution) to determine drawing buffer size, a value less than `one` uses resolution smaller than `CSS pixels`, gives better performance but produces blurry images, a value greater than `one` uses resolution bigger than CSS pixels resolution (canvas size), produces sharp images but at a lower performance.

Note:

* Consider setting to `false` or to a number `<=1` if better rendering performance is needed.
* When it is set to a high Number (like, 4 or more), it is possible to hit the system limit for allocating drawing buffer, such cases will log a warning and fallback to system allowed resolution.

#### `parameters` (object) {#parameters}

Expects an object with GPU parameters. Before each frame is rendered, this object will be passed to luma.gl's `RenderPass` to reset the GPU context parameters, e.g. to disable depth testing, change blending modes etc. The default parameters set by `Deck` on initialization are the following:

```js
{
  blend: true,
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one-minus-src-alpha',  
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one-minus-src-alpha'
  polygonOffsetFill: true,
  depthWriteEnabled: true,
  depthCompare: 'less-equal'
}
```

Refer to the luma.gl [GPU parameters](https://luma.gl/docs/api-reference/core/parameters) API for documentation on supported parameters and values.

```js
new Deck({
  // ...
  parameters: {
    blendColorSrcFactor: 'one',
    blendColorDstFactor: 'one',
    blendAlphaSrcFactor: 'one',
    blendAlphaDstFactor: 'one'
    depthWriteEnabled: false
  }
});
```

Notes:

- GPU `parameters` supplied to a view override the global `parameters` for layers rendered in that view.
- GPU `parameters` supplied to individual layers override both view and global `parameters` when that layer is rendered.

#### `sqlParser` (object, optional) {#sqlparser}

Overrides the parser for [layer queries](./layer.md#query) and Arrow accessor
expressions. Deck loads the math.gl parser on first use. Supply `parseQuery` to
override table query parsing and `parseExpression` to override accessor expression
parsing.

#### `sqlFunctions` (SQLFunctions, optional) {#sqlfunctions}

Additional math.gl Arrow functions available to SQL accessors in every layer. A
layer can override a function by name through its own
[`sqlFunctions`](./layer.md#sqlfunctions) prop. Function names are case-insensitive.

SQL accessors can use `LIST_EXTRACT(column, index)` and
`STRUCT_EXTRACT(column, 'field')` by default. List indices start at 1, negative
indices count from the end, and a non-integer or out-of-range index returns null.

#### `layers` (LayersList) {#layers}

* Default: `[]`

The array of [Layer](./layer.md) instances to be rendered.

Nested arrays are accepted, as well as falsy values (`null`, `false`, `undefined`). This allows applications to do something like:

```js
new Deck({
  // ...
  layers: dataSource.map((item, index) => item && [
    new ScatterplotLayer({id: `scatterplot-${index}`, ...}),
    new PolygonLayer({id: `polygon-${index}`, ...})
  ])
});
// layers is in the shape of [[<layer>, <layer>], null, [<layer>, <layer>], ...]
```

#### `normalizedColors` (boolean, optional) {#normalizedcolors}

Default: `false`.

When enabled, supported color props interpret plain JavaScript arrays as 0–1 channels,
including arrays returned by accessor functions. Missing alpha is opaque. Color attributes and
palette textures pack channels into bytes. Built-in defaults, byte typed arrays, Arrow columns,
and binary or GPU inputs retain their existing encodings.

See [Normalized colors](../../developer-guide/using-layers.md#normalized-colors) for the list of
supported props and migration examples.

#### `layerFilter` (Function) {#layerfilter}

* Default: `null`

If supplied, will be called before a layer is drawn to determine whether it should be rendered. This gives the application an opportunity to filter out layers from the layer list during either rendering or picking. Filtering can be done per viewport or per layer or both. This enables techniques like adding helper layers that work as masks during picking but do not show up during rendering.

```js
new Deck({
  // ...
  layerFilter: ({layer, viewport}) => {
    if (viewport.id !== 'minimap' && layer.id === 'geofence') {
      // only display geofence in the minimap
      return false;
    }
    return true;
  }
}
```

Receives arguments:

- `layer` (Layer) - the layer to be drawn
- `viewport` (Viewport) - the current viewport
- `isPicking` (boolean) - whether this is a picking pass
- `cullRect` (object) - if defined, indicates that only the content rendered to the given rectangle is needed.
- `renderPass` (string) - the name of the current render pass. Some standard passes are:
  + `'screen'` - drawing to screen
  + `'picking:hover'` - drawing to offscreen picking buffer due to pointer move
  + `'picking:query'` - drawing to offscreen picking buffer due to user-initiated query, e.g. calling `deck.pickObject`.
  + `'shadow'` - drawing to shadow map

Returns:

`true` if the layer should be drawn.

Notes:

- `layerFilter` does not override the visibility if the layer is disabled via `visible: false` or `pickable: false` props.
- All the lifecycle methods other than `draw` are still triggered even a if a layer is filtered out using this method.
- To select a layer's initial viewport, accept it in `layerFilter` with `isPicking: false` and `renderPass: 'screen'`. The first matching viewport supplies its initial projection context. The filter runs before initialization, so use layer props rather than initialized state. If none match, initialization uses the shared viewport context.

#### `views` (View | View[]) {#views}

* Default: `new MapView()`

A single [`View`](./view.md) instance, or an array of `View` instances.

`View`s represent the "camera(s)" (essentially viewport dimensions and projection matrices) that you look at your data with. deck.gl offers multiple view types for both geospatial and non-geospatial use cases. Read the [Views and Projections](../../developer-guide/views.md) guide for the concept and examples.


#### `viewState` (object) {#viewstate}

An object that describes the [view state](../../developer-guide/views.md#view-state) for each view in the `views` prop. For example, the default view's view state is described [here](./map-view.md#view-state):

```js
new Deck({
  // ...
  viewState: {
    longitude: -122.45,
    latitude: 37.78,
    zoom: 12,
    pitch: 30,
    bearing: 0
  }
})
```

When using multiple views, the `viewState` is a map from each view id to its respective view state object. See [example](../../developer-guide/views.md#using-multiple-views-with-view-states).

Transitions between two viewState objects can also be achieved by providing set of fields to `viewState` prop, for more details check [ViewState Transitions](../../developer-guide/animations-and-transitions.md#camera-transitions)).

Notes:

- If you supply this prop, you are responsible of managing the changes to the view state upon user interaction. This prop is therefore usually used together with the `onViewStateChange` callback ([example](../../developer-guide/interactivity.md#externally-manage-view-state)). For `Deck` to update view states automatically, use the `initialViewState` prop instead.

#### `initialViewState` (object) {#initialviewstate}

If `initialViewState` is provided, the `Deck` component will track view state changes from any attached `controller` using internal state, with `initialViewState` as its initial view state. This is the easiest way to [control the camera](../../developer-guide/interactivity.md).

If the `initialViewState` prop changes, the internally tracked view state will be updated to match the new "initial" view state.

Notes:

* The `onViewStateChange` callback will still be called, if provided.
* If the `viewState` prop is supplied by the application, the supplied `viewState` will always be used, overriding the `Deck` component's internal view state.
* In simple applications, use of the `initialViewState` prop can avoid the need to track the view state in the application.
* One drawback of using `initialViewState` for reactive/functional applications is that the `Deck` component becomes more stateful.

#### `effects` (Effect[]) {#effects}

The array of effects to be rendered. A lighting effect will be added if an empty array is supplied. Refer to effect's documentation to see details:

* [LightingEffect](./lighting-effect.md)
* [PostProcessEffect](./post-process-effect.md)

#### `_framebuffer` (object) {#_framebuffer}

(Experimental) Render to a custom frame buffer other than to screen.

#### `_animate` (boolean) {#_animate}

* Default: `false`

(Experimental) Forces deck.gl to redraw layers every animation frame. Normally deck.gl layers are only redrawn if any change is detected.


### Interaction Settings

#### `controller` (Function | Boolean | Object) {#controller}

* Default: `null`

Options for viewport interactivity, e.g. pan, rotate and zoom with mouse, touch and keyboard. This is a shorthand for defining interaction with the `views` prop if you are using the default view (i.e. a single `MapView`).

```js
new Deck({
  // ...
  views: [
    new MapView({
      controller: {touchRotate: true, doubleClickZoom: false}
    })
  ]
})
```

is equivalent to:

```js
new Deck({
  // ...
  // views: undefined
  controller: {touchRotate: true, doubleClickZoom: false}
})
```

`controller` can be one of the following types:

* `null` or `false`: the viewport is not interactive.
* `true`: initiates the default controller of the default view - e.g. a [MapController](./map-controller.md) if `MapView` is used.
* `Controller` class (not instance): initiates the provided controller with default options. Must be a subclass of [Controller](./controller.md).
* `Object`: controller options. This will be merged with the default controller options.
  + `controller.type`: the controller class, must be a subclass of [Controller](./controller.md).
  + Other options supported by the controller type. Consult the documentation of [Controller](./controller.md#options).


#### `getCursor` (Function) {#getcursor}

* Default: `({isDragging}) => isDragging ? 'grabbing' : 'grab'`

A custom callback to retrieve the cursor type.

Receives arguments:

- `interactiveState` (object)
  + `isDragging` (boolean) - whether the pointer is down and moving
  + `isHovering` (boolean) - whether the pointer is over a pickable object

Returns:

A valid [CSS cursor](https://developer.mozilla.org/en-US/docs/Web/CSS/cursor) string.

Remarks:

* It is worth noting that when supplying a custom image for the cursor icon, Chrome requires a fallback option to be supplied, otherwise the custom image will not be loaded; e.g. `getCursor={() => 'url(images/custom.png), auto'}`

#### `getTooltip` (Function) {#gettooltip}

Callback that takes a hovered-over point and renders a tooltip. If the prop is not specified, the tooltip is always hidden. A new `getTooltip` refreshes a shown tooltip.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being hovered.

Returns one of the following:

* `null` - the tooltip is hidden, with the CSS `display` property set to `none`.
* A string - the string is rendered in a tooltip with the default CSS styling described below.
* An object with the following fields:
  + `text` (string, optional) - Specifies the `innerText` attribute of the tooltip.
  + `html` (string, optional) - Specifies the `innerHTML` attribute of the tooltip. Note that this will override the specified `innerText`.
  + `element` (HTMLElement, optional) - An element to show in the tooltip, in place of `text` and `html`.
  + `className` (string, optional) - Class name to attach to the tooltip element. The element has the default class name of `deck-tooltip`.
  + `style` (object, optional) - An object of CSS styles to apply to the tooltip element, which can override the default styling.

By default, the tooltip has the following CSS style:

```css
z-index: 1;
position: absolute;
color: #a0a7b4;
background-color: #29323c;
padding: 10px;
```

#### `pickingRadius` (number) {#pickingradius}

Extra pixels around the pointer to include while picking. This is helpful when rendered objects are difficult to target, for example irregularly shaped icons, small moving circles or interaction by touch. Default `0`.


#### `touchAction` (string) {#touchaction}

* Default: `none`.

Allow browser default touch actions. See [hammer.js documentation](http://hammerjs.github.io/touch-action/).

By default, the deck canvas captures all touch interactions. This prop is useful for mobile applications to unblock default scrolling behavior. For example, use the combination `controller: {dragPan: false}` and `touchAction: 'pan-y'` to allow vertical page scroll when dragging over the canvas.

#### `eventRecognizerOptions` (object) {#eventrecognizeroptions}

- default: `{}`

Set options for gesture recognition. May contain the following fields:

- `pan` - an object that is [Pan](https://visgl.github.io/mjolnir.js/docs/api-reference/pan) options. This gesture is used for `onDrag` events, viewport panning (mouse/touch) and rotating (mouse+ctrl). Default `{threshold: 1}`.
- `pinch` - an object that is [Pinch](https://visgl.github.io/mjolnir.js/docs/api-reference/pinch) options. This gesture is used for multi-touch zooming/rotating and trackpad pinch. Default `{trackpad: true}`.
- `multipan` - an object that is [Pan](https://visgl.github.io/mjolnir.js/docs/api-reference/pan) options. This gesture is used for multi-touch and trackpad panning/rotation. Default `{threshold: 10, pointers: 2, trackpad: true}`.
- `click` - an object that is [Tap](https://visgl.github.io/mjolnir.js/docs/api-reference/tap) options. This gesture is used for the `onClick` event.
- `dblclick` - an object that is [Tap](https://visgl.github.io/mjolnir.js/docs/api-reference/tap) options. This gesture is used for double-click zooming.

For example, the following setting makes panning less sensitive and clicking easier on mobile:

```js
new Deck({
  // ...
  eventRecognizerOptions: isMobile ? {
    pan: {threshold: 10},
    tap: {threshold: 5}
  } : {}
})
```

#### `_pickable` (boolean) {#_pickable}

* Default: `true`

(Experimental) If set to `false`, force disables all picking features, disregarding the `pickable` prop set in any layer.


### Event Callbacks

#### `onDeviceInitialized` (Function) {#ondeviceinitialized}

Called once the [Device](https://luma.gl/docs/api-reference/core/device) context has been initiated.

Receives arguments:

* `device` (Device) - a `WebGLDevice` or `WebGPUDevice`.

#### `onViewStateChange` (Function) {#onviewstatechange}

Called when the user has interacted with the deck.gl canvas, e.g. using mouse, touch or keyboard.

`onViewStateChange({viewState, interactionState, oldViewState})`

Receives arguments:

* `viewState` - An updated [view state](../../developer-guide/views.md) object.
* `interactionState` - Describes the interaction that invoked the view state change. May include the following fields:
  + `inTransition` (boolean)
  + `isDragging` (boolean)
  + `isPanning` (boolean)
  + `isRotating` (boolean)
  + `isZooming` (boolean)
  + `rotationPivotPosition` ([number, number, number]) - World coordinate `[lng, lat, altitude]` of the rotation pivot point when rotating. Only present when the `rotationPivot` controller option is set to `'2d'` or `'3d'`.
* `oldViewState` - The previous [view state](../../developer-guide/views.md) object.

Returns:

A view state object that is used to update `Deck`'s internally tracked view state (see `initialViewState`). This can be used to intercept and modify the view state before the camera updates, see [add constraints to view state example](../../developer-guide/interactivity.md#add-constraints-to-view-state).

If no value is returned, it's equivalent to `(viewState) => viewState`.

#### `onInteractionStateChange` (Function) {#oninteractionstatechange}

Called when the user has interacted with the deck.gl canvas, e.g. using mouse, touch or keyboard.

`onInteractionStateChange(interactionState)`

Receives arguments:

* `interactionState` - Describes the current interaction. May include the following fields:
  + `inTransition` (boolean)
  + `isDragging` (boolean)
  + `isPanning` (boolean)
  + `isRotating` (boolean)
  + `isZooming` (boolean)
  + `rotationPivotPosition` ([number, number, number]) - World coordinate `[lng, lat, altitude]` of the rotation pivot point when rotating. Only present when the `rotationPivot` controller option is set to `'2d'` or `'3d'`.

Note:
* `onInteractionStateChange` may be fired without `onViewStateChange`. For example, when the pointer is released at the end of a drag-pan, `isDragging` is reset to `false`, without the viewport's `longitude` and `latitude` changing.


#### `onHover` (Function) {#onhover}

Called when the pointer moves over the canvas.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being hovered.
* `event` - the original gesture event

#### `onClick` (Function) {#onclick}

Called when clicking on the canvas.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being clicked.
* `event` - the original gesture event

#### `onDragStart` (Function) {#ondragstart}

Called when the user starts dragging on the canvas.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being dragged.
* `event` - the original gesture event

#### `onDrag` (Function) {#ondrag}

Called when dragging the canvas.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being dragged.
* `event` - the original gesture event

#### `onDragEnd` (Function) {#ondragend}

Called when the user releases from dragging the canvas.

Receives arguments:

* `info` - the [picking info](../../developer-guide/interactivity.md#the-pickinginfo-object) describing the object being dragged.
* `event` - the original gesture event


#### `onLoad` (Function) {#onload}

Called once after gl context and Deck components (`ViewManager`, `LayerManager`, etc) are created. It is safe to trigger viewport transitions after this event.


#### `onResize` (Function) {#onresize}

Called when the canvas resizes.

Receives arguments:

* `size`
  - `width` (number) - the new width of the deck canvas, in client pixels
  - `height` (number) - the new height of the deck canvas, in client pixels
* `canvasContext` ([CanvasContext](https://luma.gl/docs/api-reference/core/canvas-context), optional) - the luma.gl canvas context that reported the resize


#### `onBeforeRender` (Function) {#onbeforerender}

Called just before the canvas rerenders.

Receives a context object with:

* `device` - the luma.gl device used for rendering.
* `gl` (optional) - the WebGL2 context, available only on the WebGL2 backend.


#### `onAfterRender` (Function) {#onafterrender}

Called right after the canvas rerenders.

Receives a context object with:

* `device` - the luma.gl device used for rendering.
* `gl` (optional) - the WebGL2 context, available only on the WebGL2 backend.


#### `onError` (Function) {#onerror}

* Default: `console.error`

Called if deck.gl encounters an error. By default, deck logs the error to console and attempt to continue rendering the rest of the scene. If this callback is set to `null`, errors are silently ignored.

Receives arguments:

* `error` ([Error](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error))
* `layer` (Layer?) - the layer where the error is originated, if applicable


#### `_onMetrics` (Function) {#_onmetrics}

(Experimental) Called once every second with performance metrics.

Receives arguments:

- `metrics` - an object with fields specified [here](#metrics).


## Methods

#### `finalize` {#finalize}

Frees all resources associated with this `Deck` instance.

`deck.finalize()`

#### `getCanvas` {#getcanvas}

Get the canvas element attached to this `Deck` instance.

`deck.getCanvas()`

Returns:

* Either an `HTMLCanvasElement` or `null` if one isn't assigned.

Notes:

* See the [canvas](#canvas) prop for more information.
* In multi-canvas mode, this returns the first configured presentation canvas.

#### `getCanvasContext` {#getcanvascontext}

Get the canvas context associated with a view, or the default Deck canvas when no view id is supplied.

```js
deck.getCanvasContext(viewId)
```

Parameters:

* `viewId` (string, optional) - the id of the view whose presentation context to retrieve.

Returns:

* A luma.gl `CanvasContext` or `PresentationContext`, or `null` when no matching canvas is available.

In multi-canvas mode, the context is resolved from the view's `canvasId`. This lets view-bound
components use a view id without depending on presentation-target identifiers.

#### `getViews` {#getviews}

Get all views currently rendered by this `Deck` instance.

`deck.getViews()`

Returns:

* An array of [View](./view.md) instances.

#### `getView` {#getview}

Get a specific view by id.

```js
deck.getView(viewId)
```

Parameters:

* `viewId` (string) - the id of the view to retrieve

Returns:

* A [View](./view.md) instance, or `undefined` if no view with the given id exists.

#### `getViewports` {#getviewports}

Get all viewports currently rendered by this `Deck` instance.

```js
deck.getViewports(rect)
```

Parameters:

* `rect` (object, optional) - if provided, only returns viewports that contain the given rectangle. Has the following fields:
  + `x` (number) - left of the bounding box in pixels
  + `y` (number) - top of the bounding box in pixels
  + `width` (number, optional) - width of the bounding box in pixels
  + `height` (number, optional) - height of the bounding box in pixels
  + `canvasId` (string, optional) - limit the search to viewports rendered into the given presentation canvas

Returns:

* An array of [Viewport](./viewport.md) instances.

#### `_getTransitionTarget` {#_gettransitiontarget}

Experimental. Get the destination of the active view state transition of a view. Layers use it to load data for the destination before the camera arrives, as [`Tile2DLayer`](../proposals/tile-2d-layer.md#tile-options) does with `_preloadTransitionTarget`.

```js
deck._getTransitionTarget(viewId)
```

Parameters:

* `viewId` (string) - id of a view with a controller.

Returns:

* `null` if the view has no controller or no transition runs. Otherwise an object with these fields:
  + `viewState` (object) - the view state at the end of the transition, in the same form as the view states that `onViewStateChange` receives during it.
  + `viewport` ([Viewport](./viewport.md)) - the viewport of the view at the end of the transition.
  + `remainingTime` (number) - milliseconds of timeline time until the transition ends.

A transition stops when the user interacts with the view, or when a new view state starts a new transition. The returned target then changes or becomes `null`. Transitions that a base map runs (for example in the interleaved mode of a map integration) are not visible here.

#### `setProps` {#setprops}

Updates (partial) properties.

```js
deck.setProps({...});
```

Parameters:

* One or more properties to update, as described in the "Properties" section on this page.

#### `redraw` {#redraw}

Attempt to draw immediately, rather than waiting for the next draw cycle. By default, deck flushes all changes to the canvas on each animation frame. This behavior might cause the deck canvas to fall out of sync with other components if synchronous updates are required.

Redrawing frequently outside of rAF may cause performance problems. Only use this method if the render cycle must be managed manually.

```js
deck.redraw(true);
```

Parameters:

* `force` (boolean) - if `false`, only redraw if necessary (e.g. changes have been made to views or layers). If `true`, skip the check. Default `false`.


#### `pickObjectAsync` {#pickobjectasync}

Get the closest pickable and visible object at the given screen coordinate.

```ts
await deck.pickObjectAsync({x, y, canvasId, radius, layerIds, unproject3D})
```

Parameters:

* `x` (number) - x position in pixels
* `y` (number) - y position in pixels
* `canvasId` (string, optional) - query within the specified presentation canvas in multi-canvas mode
* `radius` (number, optional) - radius of tolerance in pixels. Default `0`.
* `layerIds` (string[], optional) - a list of layer ids to query from. If not specified, then all pickable and visible layers are queried.
* `unproject3D` (boolean, optional) - if `true`, `info.coordinate` will be a 3D point by unprojecting the `x, y` screen coordinates onto the picked geometry. Default `false`.

Returns:

* a single [`info`](../../developer-guide/interactivity.md#the-pickinginfo-object) object, or `null` if nothing is found.


#### `pickObjectsAsync` {#pickobjectsasync}

Get all pickable and visible objects within a bounding box.

```ts
await deck.pickObjectsAsync({x, y, width, height, canvasId, layerIds, maxObjects})
```

Parameters:

* `x` (number) - left of the bounding box in pixels
* `y` (number) - top of the bouding box in pixels
* `width` (number, optional) - width of the bouding box in pixels. Default `1`.
* `height` (number, optional) - height of the bouding box in pixels. Default `1`.
* `canvasId` (string, optional) - query within the specified presentation canvas in multi-canvas mode
* `layerIds` (string[], optional) - a list of layer ids to query from. If not specified, then all pickable and visible layers are queried.
* `maxObjects` (number, optional) - if specified, limits the number of objects that can be returned.

Returns:

* an array of unique [`info`](../../developer-guide/interactivity.md#the-pickinginfo-object) objects

Notes:

* The query methods are designed to quickly find objects by utilizing the picking buffer.
* The query methods offer more flexibility for developers to handle events compared to the built-in hover and click callbacks.

#### `pickObject` {#pickobject}

<img src="https://img.shields.io/badge/WebGPU-❌-brightgreen.svg?style=flat-square" />

Get the closest pickable and visible object at the given screen coordinate.

```js
deck.pickObject({x, y, canvasId, radius, layerIds, unproject3D})
```

Parameters:

* `x` (number) - x position in pixels
* `y` (number) - y position in pixels
* `canvasId` (string, optional) - query within the specified presentation canvas in multi-canvas mode
* `radius` (number, optional) - radius of tolerance in pixels. Default `0`.
* `layerIds` (string[], optional) - a list of layer ids to query from. If not specified, then all pickable and visible layers are queried.
* `unproject3D` (boolean, optional) - if `true`, `info.coordinate` will be a 3D point by unprojecting the `x, y` screen coordinates onto the picked geometry. Default `false`.

Returns:

* a single [`info`](../../developer-guide/interactivity.md#the-pickinginfo-object) object, or `null` if nothing is found.


#### `pickMultipleObjects` {#pickmultipleobjects}

<img src="https://img.shields.io/badge/WebGPU-❌-brightgreen.svg?style=flat-square" />

Performs deep picking. Finds all close pickable and visible object at the given screen coordinate, even if those objects are occluded by other objects.

```js
deck.pickMultipleObjects({x, y, canvasId, radius, layerIds, depth, unproject3D})
```

Parameters:

* `x` (number) - x position in pixels
* `y` (number) - y position in pixels
* `canvasId` (string, optional) - query within the specified presentation canvas in multi-canvas mode
* `radius` (number, optional) - radius of tolerance in pixels. Default `0`.
* `layerIds` (string[], optional) - a list of layer ids to query from. If not specified, then all pickable and visible layers are queried.
* `depth` - Specifies the max number of objects to return. Default `10`. For layers without explicit picking index buffers, only the default depth of 10 unique objects per layer is guaranteed; higher custom depths may return duplicate results for these layers.
* `unproject3D` (boolean, optional) - if `true`, `info.coordinate` will be a 3D point by unprojecting the `x, y` screen coordinates onto the picked geometry. Default `false`.

Returns:

* An array of [`info`](../../developer-guide/interactivity.md#the-pickinginfo-object) objects. The array will be empty if no object was picked.

Notes:

* Deep picking is implemented as a sequence of simpler picking operations and can have a performance impact. Should this become a concern, you can use the `depth` parameter to limit the number of matches that can be returned, and thus the maximum number of picking operations.
* Layers that provide explicit picking index buffers support buffer mutation between picking passes and are not subject to the default-depth unique-object guarantee.


#### `pickObjects` {#pickobjects}

<img src="https://img.shields.io/badge/WebGPU-❌-brightgreen.svg?style=flat-square" />

Get all pickable and visible objects within a bounding box.

```js
deck.pickObjects({x, y, width, height, canvasId, layerIds, maxObjects})
```

Parameters:

* `x` (number) - left of the bounding box in pixels
* `y` (number) - top of the bouding box in pixels
* `width` (number, optional) - width of the bouding box in pixels. Default `1`.
* `height` (number, optional) - height of the bouding box in pixels. Default `1`.
* `canvasId` (string, optional) - query within the specified presentation canvas in multi-canvas mode
* `layerIds` (string[], optional) - a list of layer ids to query from. If not specified, then all pickable and visible layers are queried.
* `maxObjects` (number, optional) - if specified, limits the number of objects that can be returned.

Returns:

* an array of unique [`info`](../../developer-guide/interactivity.md#the-pickinginfo-object) objects

Notes:

* The query methods are designed to quickly find objects by utilizing the picking buffer.
* The query methods offer more flexibility for developers to handle events compared to the built-in hover and click callbacks.


## Member Variables

#### `isInitialized` {#isinitialized}

Flag indicating that the Deck instance has initialized its resources. It is safe to call public methods when `isInitialized` is `true`.

#### `metrics` {#metrics}

A map of various performance statistics for the last 60 frames of rendering. Metrics gathered in deck.gl are the following:

- `fps` - average number of frames rendered per second
- `setPropsTime` - time spent setting deck properties
- `layersCount` - total number of layers created recursively
- `drawLayersCount` - number of layers drawn to screen in the last render pass
- `updateLayersCount` - number of times layer update lifecycle methods are run
- `updateAttributesCount` - number of times attribute buffers are updated
- `updateAttributesTime` - time spent updating layer attributes
- `framesRedrawn` - number of times the scene was rendered
- `pickTime` - total time spent on picking operations
- `pickCount` - number of times a pick operation was performed
- `pickLayersCount` - number of layers drawn to the picking buffer in the last picking operation
- `gpuTime` - total time spent on GPU processing
- `gpuTimePerFrame` - average time spent on GPU processing per frame
- `cpuTime` - total time spent on CPU processing
- `cpuTimePerFrame` - average time spent on CPU processing per frame
- `bufferMemory` - total GPU memory allocated for buffers
- `textureMemory` - total GPU memory allocated for textures
- `renderbufferMemory` - total GPU memory allocated for renderbuffers
- `gpuMemory` - total allocated GPU memory

Note that `gpuTime` and `gpuTimePerFrame` metrics are disabled by default for performance reasons. To enable the readings, set `deviceProps.debugGPUTime: true` in Deck's constructor:

```ts
new Deck({
  deviceProps: {debugGPUTime: true}
})
```

## Source

[modules/core/src/lib/deck.ts](https://github.com/visgl/deck.gl/blob/master/modules/core/src/lib/deck.ts)

### `_temporal` (object, optional) {#_temporal}

Experimental scene inputs for temporal post-processing. Default: `null` (disabled).
Requires at least one effect with a `postRender` method and at least one viewport.
Picking does not use temporal inputs.

- `jitter` (boolean, default `true`): Halton(2,3) sub-pixel projection jitter
- `velocity` (boolean, default `true`): velocity texture on WebGPU
- `objectVelocity` (boolean, default `true`): include opted-in object motion
- `renderScale` (number, default `1`): scene target scale in `(0, 1]`

```typescript
new Deck({
  _temporal: {renderScale: 0.5},
  effects: [temporalEffect]
});
```

The two scene buffers use rounded drawing-buffer dimensions, with a minimum of one
pixel per axis, and sampleable depth. The last post-process effect receives the
full-size output target and is responsible for temporal reconstruction and upscaling.
The experimental `_TemporalUpscaleEffect` does this with the luma.gl `TemporalUpscaler` on WebGPU.
Invalid scales fall back to `1`; values above `1` are clamped to `1`.

Effects receive `options.temporal`, typed as `TemporalFrame`, in `preRender` and
`postRender`. It contains `frameIndex`, `renderScale`, `renderSize`, `outputSize`,
`jitter` (render pixels), `jitterClip` (NDC), `currentJitter` and `previousJitter` (top-left UV units),
`phaseCount`, `targetId`, `objectVelocity`, and `resetHistory`.
`objectVelocity` reports whether the object pass ran.
`depthTexture` and `velocityTexture` are initially `null` in `preRender`, and populated
before `postRender`. Treat these textures as renderer-owned, valid for the current
frame only. `velocityTexture` remains `null` when disabled or unsupported (including
WebGL).

UV coordinates start at the top left, with positive X right and positive Y down.
Depth is non-reversed device depth: near = 0, far = 1. The render-size `rgba16float`
velocity texture stores unjittered `currentUV - previousUV` in XY (the luma.gl convention), one minus the expected
previous device depth in Z, and validity in W. Background pixels and pixels without history
have W = 0. Changing the projection coordinate system also requires a history reset.

History resets on activation, target resize, viewport set or rectangle changes, and
changes to `_temporal`. Supply a new `_temporal` object after a camera cut, even if
its settings are unchanged. Keep the same `_temporal` object across ordinary view state
updates. In React, use a constant or `useMemo`: a new inline object resets the history
on each render, even when its values are the same. Jitter affects shader projection
only; viewport projection/unprojection and picking remain unjittered. The jitter sequence uses the
FSR 2 phase-count rule, based on the actual rounded render width.

`TemporalProps` and `TemporalFrame` are exported from `@deck.gl/core`.

Set `_motionVectors: true` on `SimpleMeshLayer` or `ScenegraphLayer` to track
instance position changes on WebGPU. The default is `false`. Unset props leave
layer shader sources and scene draws unchanged. Set `objectVelocity: false` to
compare against camera-only motion. TripsLayer fades static path geometry; its
geometry has no object motion, so it does not offer this opt-in.

The object pass draws opted-in visible layers again with the scene jitter and scale.
It shares scene depth, tests less-or-equal, disables blending, and does not write depth.
The shader variant marks its position output invariant and preserves the scene
position expression. Separate unjittered matrices compute motion.
A separate pass avoids MRT: WebGPU pipelines must declare every render-pass colour
target, and every fragment shader must write it. MRT would change all layer shaders
and require luma.gl per-target write-mask support.

The intermediate target uses the device's preferred `rgba8unorm` or `bgra8unorm`
format. It packs each component into 16 bits, reserving zero X for empty pixels.
Motion clamps to ±0.5 viewport UV per frame, with a step of `0.5 / 32767`.
The merge converts viewport UV to texture UV. Object pixels store
`1 - current device depth` in Z as an approximation of previous depth.

This prototype tracks instance translation only. It reuses current instance
orientation, scale, mesh deformation, and scenegraph animation. It copies previous
positions on the GPU after all object views draw. Reallocation or layout changes
reset previous positions to current positions. Constant attributes use their
one-row GPU buffer. External buffers require `COPY_SRC` and a byte length divisible by four; otherwise previous
equals current. Column inputs and prebuilt `GroupNode` scenegraphs do not use object velocity.
Layers with any extensions or `opacity < 1` are skipped and use camera-only velocity.
Alpha-cutout materials are not tracked. Pixels with previous or current clip `w <= 0`
produce no object result and fall back to camera-only velocity.

Rigid layer transforms use an affine delta. METER_OFFSETS and CARTESIAN in Mercator
use the local linear distance scale; the second-order latitude term is ignored,
so this is an approximation. Longitude/latitude and longitude/latitude-offset
`modelMatrix` changes use identity delta. Globe and custom projections use camera-only velocity. A first observation or coordinate-system change also
uses identity delta. Transparent surfaces cannot be represented by one velocity
per pixel.

Each explicit framebuffer or canvas context has independent temporal history and
two scene buffers. Effects can key history by `targetId`. Resize resets only that
target. The renderer releases states after 120 unused render calls and releases all
states on finalization. Position history supports **one temporal target per layer**:
the first object target owns it; other targets use camera-only velocity for that layer.
Ownership is released when the target stops drawing the layer with object velocity.

Overlapping viewport rectangles disable temporal inputs for that target. The
renderer warns once per target and names the views. It renders without jitter,
scaling, or velocity and passes no `options.temporal` to effects. Touching edges
do not overlap. Removing overlap re-enables temporal inputs with `reset: true`.
