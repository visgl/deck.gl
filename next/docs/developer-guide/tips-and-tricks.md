# Tips and Tricks

## Rendering Tips[​](#rendering-tips "Direct link to Rendering Tips")

### Per Layer Control of GPU parameters[​](#per-layer-control-of-gpu-parameters "Direct link to Per Layer Control of GPU parameters")

The base `Layer` class (which is inherited by all layers) supports a `parameters` property that allows applications to specify the state of GPU parameters such as blending mode, depth testing etc. This can provide significant extra control over rendering.

```
const layer = new ScatterplotLayer({

  // ...

  parameters: {depthCompare: 'always'}

});
```

### z-fighting and Depth Testing[​](#z-fighting-and-depth-testing "Direct link to z-fighting and Depth Testing")

A common problem faced by 3D application developers is known as "z fighting". It relates to multiple objects being drawn at the same depth in the 3D scene, and due to rounding artifacts in the so called z buffer the GPU cannot accurately determine whether a pixel has already been drawn in a specific place.

If you are not using 3D extrusions, the easiest way to get rid of z fighting is typically just to turn off depth testing. It can be done globally or per-layer.

```
new ScatterplotLayer({

  // ...

  parameters: {

    depthCompare: 'always'

  }

});
```

Also, if the z-fighting occurs between layers (rather than between elements within a single layers), deck.gl offers a slightly more sophisticated `polygonOffset` property.

### Browser Blending Modes[​](#browser-blending-modes "Direct link to Browser Blending Modes")

> Occasionally, the default blending in the browser does not give ideal results. In that case you may want to test the tips in this section.

To understand why browser blending modes can matter, consider that deck.gl renders in a separate transparent div on top of the map div, so the final composition of the image a user see on the monitor is controlled by the browser according to CSS settings instead of the WebGL settings.

One way to control this blending effect is by specifying the CSS property `mix-blend-mode` in modern browsers to be `multiply`:

```
.overlays canvas {

  mix-blend-mode: multiply;

}
```

`multiply` blend mode usually gives the expected results, as it only darkens. This blend mode keeps the overlay colors, but lets map legends underneath remain black and legible.

**Note:** that there is a caveat with setting `mix-blend-mode`, as it can affect other peer HTML elements, especially other map children (perhaps controls or legends that are being rendered on top of the map). If this is an issue, set the `isolation` CSS prop on the `DeckGL` parent element.

```
.deckgl-parent-class {

  isolation: 'isolate';

}
```

## Optimization for Mobile[​](#optimization-for-mobile "Direct link to Optimization for Mobile")

### Mobile Browser Touch UI[​](#mobile-browser-touch-ui "Direct link to Mobile Browser Touch UI")

For mobile experiences using a deck.gl [Controller](https://deck.gl/next/docs/api-reference/core/controller.md), use CSS guards on the Deck canvas/root element so repeated touch gestures do not trigger browser selection, tap highlight, or WebKit touch callouts:

```
#deck-root,

#deck-root canvas {

  touch-action: none;

  user-select: none;

  -webkit-user-select: none;

  -webkit-touch-callout: none;

  -webkit-tap-highlight-color: transparent;

}
```

Some iOS embeds may still surface native callout UI during long-press or rapid double-tap gestures. In those cases, prevent the browser-native UI events that originate from the canvas without stopping pointer event propagation. The controller still needs deck.gl's pointer events to receive the gesture sequence.

```
const root = document.getElementById('deck-root');

const preventCanvasBrowserUI = event => {

  if (event.target instanceof HTMLCanvasElement) {

    event.preventDefault();

  }

};



for (const type of ['contextmenu', 'selectstart', 'gesturestart', 'gesturechange', 'gestureend']) {

  root.addEventListener(type, preventCanvasBrowserUI, {passive: false});

}
```

### Experimental Memory Usage Controls[​](#experimental-memory-usage-controls "Direct link to Experimental Memory Usage Controls")

The `Deck` class supports the following experimental props to aggressively reduce memory usage on memory-restricted devices:

* [\_pickable](https://deck.gl/next/docs/api-reference/core/deck.md#_pickable)
* [\_typedArrayManagerProps](https://deck.gl/next/docs/api-reference/core/deck.md#_typedarraymanagerprops)

The app can sacrifice certain features and/or runtime performance in exchange for a smaller memory footprint:

```
new Deck({

  // ...

  _pickable: false,

  _typedArrayManagerProps: isMobile ? {overAlloc: 1, poolSize: 0} : null

})
```
