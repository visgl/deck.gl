# GlobeController

Inherits from [Base Controller](./controller.md).

The `GlobeController` class can be passed to either the `Deck` class's [controller](./deck.md#controller) prop or a `View` class's [controller](./view.md#controller) prop to specify that viewport interaction should be enabled.

`GlobeController` is the default controller for [GlobeView](./globe-view.md).

## Usage

Use with the default view:

```js
import {Deck, GlobeView} from '@deck.gl/core';

new Deck({
  views: new GlobeView(),
  controller: {keyboard: false, inertia: true},
  initialViewState: viewState
});
```

is equivalent to:

```js
import {Deck, GlobeView} from '@deck.gl/core';

new Deck({
  views: new GlobeView({
    controller: {keyboard: false, inertia: true}
  }),
  initialViewState: viewState
})
```

## Options

Supports all [Controller options](./controller.md#options) with the following default behavior:

- `dragPan`: default `'pan'` (drag to pan)
- `dragRotate`: shift+drag or right-click drag to change bearing and pitch
- `multiTouchDrag`: two-pointer translation can pan or change bearing and pitch
- `keyboard`: arrow keys to pan, +/- to zoom
- `navigation`: default `'map'`. Preserve bearing while navigating, or use `'ball'` for free rotation through the poles.
- `zoomAround`: default `'pointer'`. Keep the zoom anchored near the pointer, subject to the navigation mode and bounds. Use `'center'` to change scale without steering.
- `inertia`: when set to a number (milliseconds), the globe continues spinning after a fling gesture with exponential decay
- `maxBounds` - constrains the viewport to the specified bounding box `[[minLng, minLat], [maxLng, maxLat]]`
- `maxBoundsPadding` - padding inside the viewport when fitting `maxBounds`, using the same `{left, right, top, bottom}` format as view padding. Numeric values are pixels; strings may be percentages or layout expressions such as `calc(10% - 4px)`. Each side is measured from the projected globe center. Default `0`.
- `rubberBand` - default `false`. Lets a drag or pinch pull past `maxBounds` and the zoom limits with increasing resistance, then eases back on release. Longitude bounds may cross the antimeridian, for example `[[170, -10], [190, 10]]`.

### `navigation` (string) {#navigation}

Select how the globe moves independently of the input gesture bindings:

- `'map'` (default): dragging, keyboard panning, pointer-anchored zoom, and pan inertia preserve the current bearing. North stays up when `bearing` is `0`. Latitude is constrained to approximately `±85.051°` to prevent crossing the poles. Explicit rotation gestures, such as shift+drag or right-click drag, can still change bearing and pitch.
- `'ball'`: dragging and pointer-anchored zoom rotate the full camera frame. Bearing evolves naturally through the poles, even when it starts at `0`. Pan inertia continues rotating around a fixed sphere axis.

```js
new GlobeView({
  controller: {
    navigation: 'ball', // 'map' | 'ball'
    zoomAround: 'pointer',
    inertia: true
  }
});
```

`navigation` does not switch automatically based on bearing or zoom. Changing it cancels the previous
gesture's anchors and inertia. `dragMode` still selects the primary drag gesture; `zoomAround: 'center'`
zooms without steering in either navigation mode. `maxBounds` can impose additional geographic limits.

## Custom GlobeController

You can further customize the `GlobeController`'s behavior by extending the class:

```js
import {Deck, GlobeView, GlobeController} from '@deck.gl/core';

class MyGlobeController extends GlobeController {

  handleEvent(event) {
    if (event.type === 'pan') {
      // do something
    } else {
      super.handleEvent(event);
    }
  }
}

new Deck({
  views: new GlobeView(),
  controller: {type: MyGlobeController},
  initialViewState: viewState
})
```

See the `Controller` class [documentation](./controller.md#methods) for the methods that you can use and/or override.


## Source

[modules/core/src/controllers/globe-controller.ts](https://github.com/visgl/deck.gl/blob/master/modules/core/src/controllers/globe-controller.ts)
