// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ArrowAccessorFunction} from '@deck.gl/core';
import type {NumericArray} from '@math.gl/core/matrix';
import {createIterable} from '@deck.gl/core';
import type {AccessorFunction, Attribute, DefaultProps} from '@deck.gl/core';
import {PathLayer, PathLayerProps} from '@deck.gl/layers';

import {tripsUniforms, TripsProps} from './trips-layer-uniforms';
import {packTripTimestamps, tripsShaderPluginWGSL} from './trips-layer.wgsl';

const defaultProps: DefaultProps<TripsLayerProps> = {
  fadeTrail: true,
  trailLength: {type: 'number', value: 120, min: 0},
  currentTime: {type: 'number', value: 0, min: 0},
  getTimestamps: {type: 'accessor', arrow: 'row', value: (d: any) => d.timestamps}
};

const tripsShaderInjectionsGLSL = {
  'glsl:vs:#decl': `\
in float instanceTimestamps;
in float instanceNextTimestamps;
out float vTime;
`,
  // Timestamp of the vertex
  'glsl:vs:#main-end': `\
#ifdef DASH_ENABLED
// Camera clipping shortens the visible geometry, but trip time still follows the original segment.
float tripsPathProgress = vDashSegment.y > 0.0 ? vDashSegment.x / vDashSegment.y : 0.0;
#else
float tripsPathProgress = vPathLength > 0.0 ? vPathPosition.y / vPathLength : 0.0;
#endif
vTime = instanceTimestamps + (instanceNextTimestamps - instanceTimestamps) * tripsPathProgress;
`,
  'glsl:fs:#decl': `\
in float vTime;
`,
  // Drop segments only after PathLayer evaluates analytic-coverage derivatives, then
  // fade the color (currentTime - 100%, end of trail - 0%).
  'glsl:fs:DECKGL_FILTER_COLOR': `\
if(vTime > trips.currentTime || (trips.fadeTrail && (vTime < trips.currentTime - trips.trailLength))) {
  discard;
}
if(trips.fadeTrail) {
  color.a *= 1.0 - (trips.currentTime - vTime) / trips.trailLength;
}
`
} as const;

/** All properties supported by TripsLayer. */
export type TripsLayerProps<DataT = unknown> = _TripsLayerProps<DataT> & PathLayerProps<DataT>;

/** Properties added by TripsLayer. */
type _TripsLayerProps<DataT = unknown> = {
  /**
   * Whether or not the path fades out.
   * @default true
   */
  fadeTrail?: boolean;
  /**
   * Trail length.
   * @default 120
   */
  trailLength?: number;
  /**
   * The current time of the frame.
   * @default 0
   */
  currentTime?: number;
  /**
   * Timestamp accessor.
   */
  getTimestamps?: ArrowAccessorFunction<DataT, NumericArray>;
};

/** Render animated paths that represent vehicle trips. */
export default class TripsLayer<DataT = any, ExtraProps extends {} = {}> extends PathLayer<
  DataT,
  Required<_TripsLayerProps<DataT>> & ExtraProps
> {
  static layerName = 'TripsLayer';
  static defaultProps = defaultProps;

  getShaders() {
    const shaders = super.getShaders();
    const plugin =
      this.context.device.type === 'webgpu'
        ? tripsShaderPluginWGSL
        : {name: 'trips', module: tripsUniforms, injections: tripsShaderInjectionsGLSL};
    shaders.plugins = [...(shaders.plugins || []), plugin];
    return shaders;
  }

  initializeState() {
    super.initializeState();

    const attributeManager = this.getAttributeManager();
    attributeManager!.addInstanced({
      ...(this.context.device.type === 'webgpu'
        ? {
            instanceTimestamps: {
              size: 2,
              accessor: 'getTimestamps',
              // eslint-disable-next-line @typescript-eslint/unbound-method
              update: this.calculateWebGPUTimestamps,
              bufferGroup: 'path-instance-data'
            }
          }
        : {
            timestamps: {
              size: 1,
              accessor: 'getTimestamps',
              shaderAttributes: {
                instanceTimestamps: {
                  vertexOffset: 0
                },
                instanceNextTimestamps: {
                  vertexOffset: 1
                }
              }
            }
          })
    });
  }

  /** Materialize timestamps in the same per-path instance layout as the path tessellator. */
  protected calculateWebGPUTimestamps(
    attribute: Attribute,
    {data, props}: {data: TripsLayerProps<DataT>['data']; props: TripsLayerProps<DataT>}
  ): void {
    const {pathTesselator} = this.state;
    const {instanceCount, vertexStarts} = pathTesselator;
    const packedTimestamps = new Float32Array(instanceCount * 2);
    const {iterable, objectInfo} = createIterable(data);

    for (const object of iterable) {
      objectInfo.index++;

      const vertexStart = vertexStarts[objectInfo.index];
      const vertexEnd = vertexStarts[objectInfo.index + 1] ?? instanceCount;

      if (vertexEnd <= vertexStart) {
        continue;
      }

      const timestamps =
        (props.getTimestamps as AccessorFunction<DataT, NumericArray>)?.(object, objectInfo) ?? [];
      packedTimestamps.set(
        packTripTimestamps(timestamps, vertexEnd - vertexStart, props._pathType === 'loop'),
        vertexStart * 2
      );
    }

    attribute.startIndices = vertexStarts;
    attribute.value = packedTimestamps;
  }

  draw(params) {
    const {fadeTrail, trailLength, currentTime} = this.props;
    const tripsProps: TripsProps = {fadeTrail, trailLength, currentTime};

    const model = this.state.model!;
    model.shaderInputs.setProps({trips: tripsProps});
    super.draw(params);
  }
}
