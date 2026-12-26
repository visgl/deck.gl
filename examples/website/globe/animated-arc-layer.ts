// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ArcLayer, ArcLayerProps} from '@deck.gl/layers';
import {createIterable} from '@deck.gl/core';
import type {Accessor, Attribute, DefaultProps} from '@deck.gl/core';

import type {ShaderModule} from '@luma.gl/shaders';

/** Time window uniform block for the GLSL shader stages. */
const uniformBlock = `\
uniform tripsUniforms {
  vec2 timeRange;
} trips;
`;

/** Time window uniform block for the WGSL shader stages. */
const uniformBlockWGSL = /* wgsl */ `\
struct TripsUniforms {
  timeRange: vec2<f32>,
};
@group(0) @binding(auto) var<uniform> trips: TripsUniforms;
`;

/** Shader module props that set the displayed time window. */
export type TripsProps = {
  /** Start and end of the displayed time window, in seconds. */
  timeRange: [number, number];
};

/** Time window uniforms shared by the WebGL and WebGPU shaders. */
export const tripsUniforms = {
  name: 'trips',
  vs: uniformBlock,
  fs: uniformBlock,
  source: uniformBlockWGSL,
  uniformTypes: {
    timeRange: 'vec2<f32>'
  }
} as const satisfies ShaderModule<TripsProps>;

/** All props of the AnimatedArcLayer. */
export type AnimatedArcLayerProps<DataT = any> = _AnimatedArcLayerProps<DataT> &
  ArcLayerProps<DataT>;

/** Props that AnimatedArcLayer adds to ArcLayer. */
type _AnimatedArcLayerProps<DataT = any> = {
  /** Time at which the arc leaves its source, in seconds. */
  getSourceTimestamp?: Accessor<DataT, number>;
  /** Time at which the arc reaches its target, in seconds. */
  getTargetTimestamp?: Accessor<DataT, number>;
  /** Time window in which arcs are drawn, in seconds. */
  timeRange?: [number, number];
};

/** Default timestamps and time window. */
const defaultProps: DefaultProps<AnimatedArcLayerProps> = {
  getSourceTimestamp: {type: 'accessor', value: 0},
  getTargetTimestamp: {type: 'accessor', value: 1},
  timeRange: {type: 'array', compare: true, value: [0, 1]}
};

/** Arc layer that draws only the part of each arc that falls inside a time window. */
export default class AnimatedArcLayer<DataT = any, ExtraProps = {}> extends ArcLayer<
  DataT,
  ExtraProps & Required<_AnimatedArcLayerProps>
> {
  /** Name of the layer in deck.gl logs. */
  static layerName = 'AnimatedArcLayer';
  /** Timestamp and time window defaults added to the ArcLayer defaults. */
  static defaultProps = defaultProps;

  /** Adds the interpolated timestamp, the time window clip and the fade to the arc shaders. */
  getShaders() {
    const shaders = super.getShaders();
    shaders.plugins = [
      ...(shaders.plugins || []),
      {
        name: 'animatedArc',
        module: tripsUniforms,
        vertexInputs: {instanceTimestamps: 'vec2<f32>'},
        interStageVariables: {vTimestamp: {type: 'f32'}},
        injections: {
          'glsl:vs:#main-end': `\
vTimestamp = mix(instanceTimestamps.x, instanceTimestamps.y, segmentRatio);
`,
          'glsl:fs:#main-start': `\
if (vTimestamp < trips.timeRange.x || vTimestamp > trips.timeRange.y) {
  discard;
}
`,
          'glsl:fs:DECKGL_FILTER_COLOR': `\
color.a *= (vTimestamp - trips.timeRange.x) / (trips.timeRange.y - trips.timeRange.x);
`,
          // geometry.uv.x holds the arc's segment ratio
          'wgsl:vs:DECKGL_FILTER_GL_POSITION': `\
vTimestamp = mix(instanceTimestamps.x, instanceTimestamps.y, geometry.uv.x);
`,
          'wgsl:fs:DECKGL_FILTER_COLOR': `\
if (vTimestamp < trips.timeRange.x || vTimestamp > trips.timeRange.y) {
  discard;
}
(*color).a *= (vTimestamp - trips.timeRange.x) / (trips.timeRange.y - trips.timeRange.x);
`
        }
      }
    ];
    return shaders;
  }

  /**
   * Adds the source and target timestamps as one two-component attribute. ArcLayer already uses
   * seven vertex buffers, and WebGPU devices guarantee only eight.
   */
  protected initializeAccessorAttributes() {
    super.initializeAccessorAttributes();
    this.getAttributeManager()!.addInstanced({
      instanceTimestamps: {
        size: 2,
        accessor: ['getSourceTimestamp', 'getTargetTimestamp'],
        // eslint-disable-next-line @typescript-eslint/unbound-method
        update: this.calculateInstanceTimestamps
      }
    });
  }

  /** Writes each arc's source and target timestamps into the `instanceTimestamps` attribute. */
  protected calculateInstanceTimestamps(
    attribute: Attribute,
    {
      data,
      startRow,
      endRow
    }: {data: AnimatedArcLayerProps<DataT>['data']; startRow: number; endRow: number}
  ): void {
    const {getSourceTimestamp, getTargetTimestamp} = this.props;
    const timestamps = attribute.value!;
    const {iterable, objectInfo} = createIterable(data, startRow, endRow);
    let i = startRow * 2;
    for (const object of iterable) {
      objectInfo.index++;
      timestamps[i++] =
        typeof getSourceTimestamp === 'function'
          ? getSourceTimestamp(object, objectInfo)
          : getSourceTimestamp;
      timestamps[i++] =
        typeof getTargetTimestamp === 'function'
          ? getTargetTimestamp(object, objectInfo)
          : getTargetTimestamp;
    }
  }

  /** Sets the time window before drawing. */
  draw(params) {
    const {timeRange} = this.props;
    const tripsProps: TripsProps = {timeRange};
    const model = this.state.model!;
    model.shaderInputs.setProps({trips: tripsProps});
    super.draw(params);
  }
}
