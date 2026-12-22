# View Class

> For detailed explanations and code examples about deck.gl's views system, visit the [Views and Projections](https://deck.gl/next/docs/developer-guide/views.md) article.

The `View` class and its subclasses are used to specify where and how your deck.gl layers should be rendered. Applications typically instantiate at least one `View` subclass.

Views allow you to specify:

* A unique `id`.
* An optional `canvasId` that selects which presentation canvas renders the view in multi-canvas mode.
* The position and extent of the view on the canvas: `x`, `y`, `width`, and `height`.
* Certain camera parameters specifying how your data should be projected into this view, e.g. field of view, near/far planes, perspective vs. orthographic, etc.
* The [controller](https://deck.gl/next/docs/api-reference/core/controller.md) to be used for this view. A controller listens to pointer events and touch gestures, and translates user input into changes in the view state. If enabled, the camera becomes interactive.

deck.gl offers a set of `View` classes that package the camera and controller logic that you need to visualize and interact with your data. You may choose one or multiple `View` classes based on the type of data (e.g. geospatial, 2D chart) and the desired perspective (top down, first-person, etc).

## Constructor[​](#constructor "Direct link to Constructor")

```
const view = new View({id, x, y, width, height, /* ... */});
```

Parameters:

#### `id` (string, optional)[​](#id "Direct link to id")

A unique id of the view. In a multi-view use case, this is important for matching view states and place contents into this view.

#### `canvasId` (string, optional)[​](#canvasid "Direct link to canvasid")

When [`Deck._canvases`](https://deck.gl/next/docs/api-reference/core/deck.md#_canvases) is supplied, selects which presentation canvas renders this view. If omitted, the view renders into the first configured canvas.

#### `x` (string | number, optional)[​](#x "Direct link to x")

A relative (e.g. `'50%'`) or absolute position. Accepts CSS-like expressions that mix numbers, `%`, `px`, whitespace/parentheses, and `calc()` with `+`/`-` to combine units. Default `0`.

#### `y` (string | number, optional)[​](#y "Direct link to y")

A relative (e.g. `'50%'`) or absolute position. Accepts CSS-like expressions that mix numbers, `%`, `px`, whitespace/parentheses, and `calc()` with `+`/`-` to combine units. Default `0`.

#### `width` (string | number, optional)[​](#width "Direct link to width")

A relative (e.g. `'50%'`) or absolute extent. Accepts CSS-like expressions that mix numbers, `%`, `px`, whitespace/parentheses, and `calc()` with `+`/`-` to combine units. Default `'100%'`.

#### `height` (string | number, optional)[​](#height "Direct link to height")

A relative (e.g. `'50%'`) or absolute extent. Accepts CSS-like expressions that mix numbers, `%`, `px`, whitespace/parentheses, and `calc()` with `+`/`-` to combine units. Default `'100%'`.

#### `padding` (object, optional)[​](#padding "Direct link to padding")

Padding around the viewport, in the shape of `{left, right, top, bottom}` where each value is either a relative (e.g. `'50%'`) or absolute pixels. These values support the same CSS-style expressions (numbers/percentages/`px` with parentheses and `calc()` addition/subtraction) as `x`, `y`, `width`, and `height`. This can be used to move the "look at"/target/vanishing point away from the center of the viewport rectangle.

#### `resolution` (number, optional)[​](#resolution "Direct link to resolution")

Divide long straight lines in paths, polygons or meshes into smaller segments so that they closely follow the shape of the target CRS. Higher values produce finer geometry details but requires more processing and memory. Default `0` disables subdivision. See [geometry approximation](https://deck.gl/next/docs/api-reference/core/viewport.md#geometry-approximation).

#### `controller` (Function | boolean | object, optional)[​](#controller "Direct link to controller")

Options for viewport interactivity.

* `null` or `false`: this view is not interactive.

* `true`: initiates the default controller with default options.

* `Controller` class (not instance): initiates the provided controller with default options.

* `Object`: controller options. This will be merged with the default controller options.

  <!-- -->

  * `controller.type`: the controller class
  * For other options, consult the documentation of [Controller](https://deck.gl/next/docs/api-reference/core/controller.md).

Default `null`.

#### `viewState` (string | object, optional)[​](#viewstate "Direct link to viewstate")

The optional `viewState` property enables a `View` to specify, select or select-and-modify its view state.

`viewState` is an overloaded property that can take either just a view state id string, or an object specifying view state parameters and optionally a view state id string:

* `null` (default): Will select a view state based on `view.id`, falling back to using the first view state.
* `String`: Will attempt to match the indicated view state.
* `Object` (with `id` field): if the object contains an `id` field which matches a dynamic view state, the remaining fields in `View.viewState` will extend (be merged into a copy of) the selected dynamic view state.
* `Object` (with no `id` field): If no `id` is provided, the `View.viewState` object will be used directly as the view state, essentially representing a fixed or constant view state.

Note that specifying `viewState` as an object with an `id` field effectively allows the View to modify a dynamic view state by overriding some of its fields. This is useful in multiview situations where it enables having one view that fixes some parameters (eg. zoom, pitch and bearing to show an overview map).

The `viewState` property is intended to support a number of use cases:

* Sharing view states between multiple views - If a `View` id is different from the designed view state's id.
* specify a complete, constant (fixed) view state directly in the view
* Overriding a partial set of view state properties from a selected view state.

#### `clear` (boolean, optional)[​](#clear "Direct link to clear")

Clears the contents (pixels) of the viewport. If `true` clears color, depth, and stencil buffers. Behavior is controlled with the `clearColor`, `clearDepth`, and `clearStencil` properties.

Note that deck.gl always clears the screen before each render, and clearing, while cheap, is not totally free. This means that viewports should only clear the viewport if they need additional clearing, e.g. because they are rendering on top of another viewport, or want to have a different background color etc.

Default `false`.

#### `clearColor` (number\[] | false, optional)[​](#clearcolor "Direct link to clearcolor")

Specifies the color to clear the viewport with as `[r, g, b, a?]`. By default, channels use 0–255 (for example, `[255, 0, 0, 255]` for opaque red). With Deck's [`normalizedColors`](https://deck.gl/next/docs/api-reference/core/deck.md#normalizedcolors), channels use 0–1.

An omitted alpha is opaque, and an explicit zero alpha is transparent. Set `clearColor: false` to skip clearing the color buffer. This property only applies when `clear` is enabled.

Default `[0, 0, 0, 0]` (transparent).

#### `clearDepth` (number | false, optional)[​](#cleardepth "Direct link to cleardepth")

Specifies the depth buffer value to clear the viewport with, as number between `0.0` and `1.0`. If `clearDepth` is `false`, the depth buffer will not be cleared. If `clear` is set to `false`, this property will be ignored.

Default `1.0` (far plane).

#### `clearStencil` (number | false, optional)[​](#clearstencil "Direct link to clearstencil")

Specifies the stencil buffer value to clear the viewport with, as number between `0` and `255`. If `clearStencil` is `false`, the depth buffer will not be cleared. If `clear` is set to `false`, this property will be ignored.

Default `0` (clear).

#### `parameters` (object, optional)[​](#parameters "Direct link to parameters")

Override the GPU parameters used to draw layers in this view. See the luma.gl [GPU parameters](https://luma.gl/docs/api-reference/core/parameters) documentation for supported parameters and values.

View parameters override the `Deck.parameters` defaults for layers rendered in this view. Layer `parameters` still take precedence over both.

**Examples:**

* Clearing to a solid color: `new View({clear: true, clearColor: [80, 120, 200, 255]})`
* Clearing color and stencil but not depth: `new View({clear: true, clearColor: [50, 50, 50, 255], clearDepth: false})`
* No clearing at all: `new View({})` or `new View({clear: false})`

## Methods[​](#methods "Direct link to Methods")

Note: most applications just create Views with the appropriate props and do not need to call the following View methods directly.

#### `equals`[​](#equals "Direct link to equals")

Returns `true` if deck.gl can determine that the supplied `View` instance is identical (equivalent) with this view.

`view.equals(otherView)`

* `otherView` (`View`) - Another view instance to compare with.

Returns:

* `true` - the given view is identical to the current one.

Note: For speed, deck.gl uses shallow equality. This means that a value of `false` does not guarantee that the views are not equivalent.

#### `clone`[​](#clone "Direct link to clone")

![from v9.2](https://img.shields.io/badge/from-v9.2-green.svg?style=flat-square)

```
view.clone(newProps)
```

Creates a new `View` instance by merging the existing view's props with the provided `newProps`.

Parameters:

* `newProps` (Object) - Partial view props to override on the cloned view.

Returns:

* `View` - A new view instance with merged props.

#### `makeViewport`[​](#makeviewport "Direct link to makeviewport")

```
view.makeViewport({width, height, viewState})
```

Parameters:

* `width` (`Number`) - Dimension in pixels of the target viewport.
* `height` (`Number`) - Dimension in pixels of the target viewport.
* `viewState` (`Object`) - [view state](https://deck.gl/next/docs/developer-guide/views.md) compatible with the current `View` subclass in use. Note that any prop provided to the `View` constructor will override that inside the `viewState`.

Returns a [Viewport](https://deck.gl/next/docs/api-reference/core/viewport.md) using the viewport type, props in the `View` and provided dimensions and view state.

#### `getDimensions`[​](#getdimensions "Direct link to getdimensions")

Returns the actual pixel position and size that this `View` will occupy in a given "canvas" size.

```
const {x, y, width, height} = view.getDimensions({width, height});
```

Parameters:

* `width` (`Number`) - Dimension in CSS pixels of the deck.gl "canvas".
* `height` (`Number`) - Dimension in CSS pixels of the deck.gl "canvas".

Returns an object containing the following fields:

* `x` (`Number`) - x position in CSS pixels
* `y` (`Number`) - y position in CSS pixels
* `width` (`Number`) - width in CSS pixels
* `height` (`Number`) - height in CSS pixels

## Remarks[​](#remarks "Direct link to Remarks")

* The `View` class and its subclasses are perhaps best thought of as geospatially enabled counterparts of the typical `Camera` classes found in most 3D libraries.

## Source[​](#source "Direct link to Source")

[modules/core/src/views/view.ts](https://github.com/visgl/deck.gl/blob/master/modules/core/src/views/view.ts)
