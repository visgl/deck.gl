# Creating Layer Extensions

> It's recommended that you read [subclassing layers](https://deck.gl/next/docs/developer-guide/custom-layers/subclassed-layers.md) before proceeding

Sometimes we need to modify several deck.gl layers to add similar functionalities. If we create custom layer classes for each one of them, it will require multiple files that contain more or less the same code. [Layer extension](https://deck.gl/next/docs/api-reference/extensions/overview.md) is a way to generalize, reuse, and share subclassed layer code.

## Example: Subclassing Is Not Enough[​](#example-subclassing-is-not-enough "Direct link to Example: Subclassing Is Not Enough")

Consider a hypothetical use case: in a `ScatterplotLayer`, we inject a piece of custom code into the fragment shader to highlight every object that is red.

```
import {ScatterplotLayer} from '@deck.gl/layers';

import type {ShaderModule} from '@luma.gl/shaders';



// Declare uniform block & custom shader module

const uniformBlock = `\

uniform highlightUniforms {

  bool enabled;

} highlight;

`;



type HighlightProps = {enabled: boolean};



const highlightUniforms = {

  name: 'highlight',

  fs: uniformBlock, // Only need to add block to fragment stage in this example

  uniformTypes: {enabled: 'i32'}

} as const satisfies ShaderModule<HighlightProps>;



class FilteredScatterplotLayer extends ScatterplotLayer {

  getShaders() {

    const shaders = super.getShaders();

    shaders.plugins = [...(shaders.plugins || []), {

      name: 'highlight',

      module: highlightUniforms,

      injections: {

        // Standard injection injection target - see "Writing Shaders"

        'glsl:fs:DECKGL_FILTER_COLOR': `

        if (highlight.enabled) {

          if (color.r / max(color.g, 0.001) > 2. && color.r / max(color.b, 0.001) > 2.) {

            // is red

            color = vec4(1.0, 0.0, 0.0, 1.0);

          } else {

            discard;

          }

        }

      `

      }

    }];

    return shaders;

  }



  updateState({props, oldProps, changeFlags}) {

    super.updateState({props, oldProps, changeFlags});



    if (props.highlightRed !== oldProps.highlightRed) {

      // Set the custom uniform

      const highlightProps: HighlightProps = {enabled: props.highlightRed};

      this.setShaderModuleProps({highlight: highlightProps});

    }

  }

}



new FilteredScatterplotLayer({/* ... */});
```

If we want to do the same for `GeoJsonLayer`, it becomes more complicated. We will need to subclass all of `ScatterplotLayer`, `PathLayer` and `SolidPolygonLayer`, then tell the `GeoJsonLayer` to use our custom classes:

```
import {ScatterplotLayer, PathLayer, SolidPolygonLayer} from '@deck.gl/layers';



class FilteredScatterplotLayer extends ScatterplotLayer {

  // same code

}

class FilteredPathLayer extends PathLayer {

  // same code

}

class FilteredSolidPolygonLayer extends SolidPolygonLayer {

  // same code

}



new GeoJsonLayer({

  // ...

  _subLayerProps: {

    points: {type: FilteredScatterplotLayer},

    linestrings: {type: FilteredPathLayer},

    'polygons-stroke': {type: FilteredPathLayer},

    'polygons-fill': {type: FilteredSolidPolygonLayer}

  }

});
```

We end up with copying and pasting a lot of code.

The same functionality can be achieved by creating a layer extension. When we give an extension to a composite layer such as `GeoJsonLayer`, it's automatically passed down to all its sublayers, including `ScatterplotLayer`, `PathLayer` and `SolidPolygonLayer`.

```
import {LayerExtension} from '@deck.gl/core';

import type {ShaderModule} from '@luma.gl/shaders';



class RedFilter extends LayerExtension {

  // TODO - This is our reusable code

}



new GeoJsonLayer({

  // ...

  extensions: [new RedFilter()]

});
```

Now we can implement the red filter once and only once in the custom extension, and use it everywhere!

## LayerExtension Interface[​](#layerextension-interface "Direct link to LayerExtension Interface")

### Constructor[​](#constructor "Direct link to Constructor")

```
class RedFilter extends LayerExtension {}



const extension = new RedFilter({color: [1, 1, 0]});

console.log(extension.opts);
```

The base layer extension constructor optionally takes one argument `opts` and stores it in `this.opts`. This object will be accessible to lifecycle methods via `extension.opts`. Additional properties can also be attached to the extension instance in the constructor for future use.

Note that if two extension instances are of the same class and have the same `opts` object, they are considered equal during layer updates. Creating a new extension instance with different options can potentially lead to the layers that use this extension to recompile their shaders, which may be an expensive operation. `opts` is generally only used for options that require shader updates.

### Methods[​](#methods "Direct link to Methods")

When a layer extension is used, it injects itself into a layer. This means that you can implement most of the [layer lifecycle methods](https://deck.gl/next/docs/developer-guide/custom-layers/layer-lifecycle.md) as part of the extension, and they will be executed in addition to the layer's own.

##### `getShaders`[​](#getshaders "Direct link to getshaders")

Called to retrieve the *additional* shader parameters. Returns an object that will be merged with the layer's own `getShaders` result before sending to luma.gl's [shader assembly](https://github.com/visgl/luma.gl/blob/8.5-release/modules/shadertools/docs/api-reference/assemble-shaders.md). See [writing shaders](https://deck.gl/next/docs/developer-guide/custom-layers/writing-shaders.md) for deck.gl-specific modules and injection targets.

When this method is executed, `this` points to the layer.

Receives one argument:

* `extension` - the source extension instance.

##### `initializeState`[​](#initializestate "Direct link to initializestate")

Called after the layer's own `initializeState`.

When this method is executed, `this` points to the layer.

Arguments:

* `context` - same context object passed to `layer.initializeState`.
* `extension` - the source extension instance.

##### `updateState`[​](#updatestate "Direct link to updatestate")

Called after the layer's own `updateState`.

When this method is executed, `this` points to the layer.

Arguments:

* `params` - same object passed to `layer.updateState`.
* `extension` - the source extension instance.

##### `draw`[​](#draw "Direct link to draw")

Called before the layer's own `draw`.

When this method is executed, `this` points to the layer.

Arguments:

* `params` - same object passed to `layer.draw`.
* `extension` - the source extension instance.

##### `finalizeState`[​](#finalizestate "Direct link to finalizestate")

Called after the layer's own `finalizeState`.

When this method is executed, `this` points to the layer.

Arguments:

* `extension` - the source extension instance.

##### `getSubLayerProps`[​](#getsublayerprops "Direct link to getsublayerprops")

By default, a composite layer forwards the props declared in the extension's static `defaultProps` to its sublayers. For props declared with `type: 'accessor'`, it also forwards update triggers and wraps accessor functions for sublayer data. Override this method only for custom forwarding. To keep the default behavior, include `super.getSubLayerProps(extension)` in the returned object.

Arguments:

* `extension` - the source extension instance.

## Example: Layer Extension[​](#example-layer-extension "Direct link to Example: Layer Extension")

This WebGL extension declares `highlightRed` in `defaultProps` so that `GeoJsonLayer` forwards it to its sublayers. The plugin's `module` supplies a unique name, fragment shader source (`fs`) and `uniformTypes` for the uniform block. Use the same module name when calling `setShaderModuleProps`. Return the additional plugin directly. The base `LayerExtension.getShaders()` returns `null`.

```
import {LayerExtension} from '@deck.gl/core';

import {GeoJsonLayer} from '@deck.gl/layers';



const highlight = {

  name: 'highlight',

  fs: 'layout(std140) uniform highlightUniforms { bool enabled; } highlight;',

  uniformTypes: {enabled: 'i32'}

};



class RedFilter extends LayerExtension {

  static defaultProps = {highlightRed: true};



  getShaders() {

    return {

      plugins: [{

        name: 'highlight',

        module: highlight,

        injections: {

          'glsl:fs:DECKGL_FILTER_COLOR': `

            if (highlight.enabled) {

              if (color.r <= 2.0 * max(color.g, color.b)) discard;

              color = vec4(1.0, 0.0, 0.0, 1.0);

            }

          `

        }

      }]

    };

  }



  updateState({props}) {

    this.setShaderModuleProps({highlight: {enabled: props.highlightRed}});

  }

}



new GeoJsonLayer({

  data: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/bart.geo.json',

  getLineColor: [255, 0, 0],

  extensions: [new RedFilter()],

  highlightRed: true

});
```

## WebGPU shader plugins[​](#webgpu-shader-plugins "Direct link to WebGPU shader plugins")

Extensions can return `{plugins: [plugin]}` from `getShaders`. deck.gl preserves plugins contributed by the layer and other extensions, in order. Declare shader inputs in `ShaderPlugin.vertexInputs` and cross-stage values in `ShaderPlugin.interStageVariables`; luma.gl allocates locations and rewrites the WGSL entry-point interfaces. Keep accessors, attribute buffers, invalidation, and resource lifecycle in the extension.

Injections use explicit stages and language-specific source. For example:

```
const plugin: ShaderPlugin = {

  name: 'fade',

  injections: {

    'glsl:fs:DECKGL_FILTER_COLOR': 'color.a *= 0.5;',

    'wgsl:fs:DECKGL_FILTER_COLOR': '(*color).a *= 0.5;'

  }

};
```

The built-in rendering primitives expose these WGSL injection targets:

```
DECKGL_FILTER_SIZE(&size, geometry);

DECKGL_FILTER_GL_POSITION(&output.position, geometry);

DECKGL_FILTER_COLOR(&color, fragmentGeometry);
```

Call the position target after populating `geometry.worldPosition` and, when relevant, `geometry.worldPositionAlt`. Call the fragment color target on visible and picking return paths, after derivative-dependent calculations and before premultiplying color. Custom layer shaders should return a named vertex-output struct and accept a named fragment-input struct so luma.gl can transport plugin varyings. Do not add extension-specific attributes or varyings to those structs yourself.

GLSL and WGSL share injection target names, with language-specific signatures in one descriptor. Plugins select the shader language and stage through qualified injection keys. Luma.gl alpha.10 resolves vertex and fragment targets with the same name by stage. The WGSL layer call sites shown above apply color filters in the fragment stage.
