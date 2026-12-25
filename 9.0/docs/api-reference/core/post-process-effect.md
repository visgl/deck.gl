# PostProcessEffect

deck.gl 9.0

The `PostProcessEffect` applies screen space pixel manipulation effects to deck.gl layers.

  [deck.gl PostProcessEffect Demo](https://codepen.io/vis-gl/embed/YbRGvv/?height=450&theme-id=light&default-tab=result)

## Constructor

```js
new PostProcessEffect(shaderModule, props);
```

Parameters:
* `shaderModule`(object) - a shader module wraps a screen space effect. For supported effects see [luma.gl shader modules](https://luma.gl/docs/api-reference/shadertools/shader-passes/image-processing).
* `props`(object) - parameters to replace the default values in shader module.

## Example

```js
import {brightnessContrast} from '@luma.gl/shadertools';
import {PostProcessEffect} from '@deck.gl/core';

const postProcessEffect = new PostProcessEffect(brightnessContrast, {
  brightness: 1.0,
  contrast: 1.0
});

const deckgl = new Deck({
  canvas: 'my-deck-canvas',
  initialViewState,
  controller: true,
  // add effect to deck
  effects: [postProcessEffect],
  layers: [new GeoJsonLayer({
    ...
  })]
});
```

## Source

[/modules/core/src/effects/post-process-effect.ts](https://github.com/visgl/deck.gl/tree/9.0-release/modules/core/src/effects/post-process-effect.ts)
