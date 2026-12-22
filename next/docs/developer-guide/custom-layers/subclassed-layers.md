# Subclassed Layers

deck.gl layers are designed to be easy to extend in order to add features. Subclassing allows redefining both layer life cycle methods as well as the vertex and/or fragment shaders.

If a small feature is missing from a layer, subclassing can often be a good technique to add it.

## Overriding Attribute Calculation[​](#overriding-attribute-calculation "Direct link to Overriding Attribute Calculation")

Before overriding an attribute, check whether the layer already supports the data layout. For example, [PathLayer](https://deck.gl/next/docs/api-reference/layers/path-layer.md#getcolor) accepts one color per vertex. The layer tracks where each path starts, including the extra vertices it generates to join a closed loop. Writing colors consecutively into a shared array would shift the colors of the next path.

```
import {PathLayer} from '@deck.gl/layers';



const red = [255, 0, 0];

const blue = [0, 0, 255];



new PathLayer({

  data: [

    {path: [[0, 0], [1, 0], [1, 1], [0, 0]], colors: [red, blue, red, red]},

    {path: [[2, 0], [2, 1]], colors: [blue, blue]}

  ],

  getPath: d => d.path,

  getColor: d => d.colors

});
```

## Overriding Shaders[​](#overriding-shaders "Direct link to Overriding Shaders")

You can replace the shaders used in a layer by overriding the `getShaders()` method. Every core layer calls this method during initialization. It returns the shaders and modules used by the layer in an object:

* `vs`: string, GLSL source of the vertex shader
* `fs`: string, GLSL source of the fragment shader
* `modules`: Array, list of shader modules to be used
* `plugins`: Array of `ShaderPlugin` descriptors contributing modules and injection target injections

Read about [writing your own shaders](https://deck.gl/next/docs/developer-guide/custom-layers/writing-shaders.md).

When you are implementing your own custom layers, and want to change the shaders it is encouraged that you also define a `getShaders()` function and selectively overwrite required shader(s) with custom shaders. This makes it much easier for others to subclass your layer and make small changes to the shaders.

Note: When overwriting `getShaders()` you should pass down any unmodified shader(s) and `modules` as is. See code example below.

## Defining Additional Uniforms[​](#defining-additional-uniforms "Direct link to Defining Additional Uniforms")

Declare the uniform block in a shader module and set its values before drawing. This WebGL example tints each point toward red. The plugin adds a fragment shader injection while preserving the layer's existing shaders and plugins.

```
import {ScatterplotLayer} from '@deck.gl/layers';



const tint = {

  name: 'tint',

  fs: 'layout(std140) uniform tintUniforms { float amount; } tint;',

  uniformTypes: {amount: 'f32'}

};



class TintedScatterplotLayer extends ScatterplotLayer {

  static defaultProps = {tintAmount: {type: 'number', min: 0, max: 1, value: 0.5}};



  getShaders() {

    const shaders = super.getShaders();

    const plugin = {

      name: 'tint',

      module: tint,

      injections: {

        'glsl:fs:DECKGL_FILTER_COLOR': 'color.rgb = mix(color.rgb, vec3(1., 0., 0.), tint.amount);'

      }

    };

    return {...shaders, plugins: [...(shaders.plugins || []), plugin]};

  }



  draw(options) {

    this.setShaderModuleProps({tint: {amount: this.props.tintAmount}});

    super.draw(options);

  }

}
```

## Defining Additional Attributes[​](#defining-additional-attributes "Direct link to Defining Additional Attributes")

During initialization, you may define additional attributes by accessing the layer's [attribute manager](https://deck.gl/next/docs/developer-guide/custom-layers/attribute-management.md):

```
// my-point-cloud-layer.js

// Example to add per-point size to point cloud layer

import {PointCloudLayer} from 'deck.gl';

import vertexShader from 'my-point-cloud-layer-vertex';



export default class MyPointCloudLayer extends PointCloudLayer {



  initializeState() {

    super.initializeState();



    this.getAttributeManager().addInstanced({

      instanceRadiusPixels: {size: 1, accessor: 'getRadius'}

    });

  }



  getShaders() {

    return Object.assign({}, super.getShaders(), {

      vs: vertexShader,

    });

  }

}



MyPointCloudLayer.defaultProps = {

  // returns point radius in pixels

  getRadius: {type: 'accessor', value: 1}

};
```

Modified vertex shader that uses this attribute (learn more in [writing your own shaders](https://deck.gl/next/docs/developer-guide/custom-layers/writing-shaders.md)):

```
// my-point-cloud-layer-vertex.js

// This is copied and adapted from point-cloud-layer-vertext.glsl.js

// Modifications are annotated

export default `\

#define SHADER_NAME point-cloud-layer-vertex-shader



attribute vec3 positions;

attribute vec3 instanceNormals;

attribute vec4 instanceColors;

attribute vec3 instancePositions;

attribute vec3 instancePositions64Low;



/* New attribute */

attribute flat instanceRadiusPixels;



uniform float opacity;



varying vec4 vColor;

varying vec2 unitPosition;



void main(void) {

  unitPosition = positions.xy;



  vec4 position_commonspace;

  gl_Position = project_position_to_clipspace(instancePositions, instancePositions64Low, vec3(0.), position_commonspace);

  /* replaced uniform 'radiusPixels' with 'instanceRadiusPixels' */

  gl_Position.xy += project_pixel_size_to_clipspace(positions.xy * instanceRadiusPixels);



  vec3 lightColor = lighting_getLightColor(instanceColors.rgb, project.cameraPosition, position_commonspace.xyz, project_normal(instanceNormals));



  vColor = vec4(lightColor, instanceColors.a * opacity) / 255.0;



  picking_setPickingColorFromInstanceID();

}

`;
```

## Layer Extensions[​](#layer-extensions "Direct link to Layer Extensions")

Sometimes we need to subclass multiple layers to add similar functionalities. [Layer extension](https://deck.gl/next/docs/api-reference/extensions/overview.md) is a way to generalize, reuse, and share subclassed layer code. [Read on](https://deck.gl/next/docs/developer-guide/custom-layers/layer-extensions.md) about how to package up a subclassed layer code into a layer extension.
