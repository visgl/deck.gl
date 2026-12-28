// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  Layer,
  picking,
  project32,
  type Color,
  type LayerContext,
  type LayerProps,
  type PickingInfo,
  type LayerDrawOptions,
  type UpdateParameters,
  type Viewport
} from '@deck.gl/core';
import {Buffer} from '@luma.gl/core';
import {Model} from '@luma.gl/engine';
import type {DrawCommandBuffer} from '@luma.gl/graph/api';

/** Properties accepted by {@link FilteredScatterplotLayer}. */
export type FilteredScatterplotLayerProps = Omit<LayerProps, 'data'> & {
  /** Caller-owned packed `vec2<f32>` rows in the layer's Deck coordinate system. */
  positions: Buffer;
  /**
   * Caller-owned `u32` row indices into {@link positions}, selected for rendering.
   *
   * Deck's RGB24 picking can represent indices through `16_777_214`. Larger indices still render,
   * but are not pickable.
   */
  pointIds: Buffer;
  /**
   * Caller-owned packed RGBA8 colors, one `u32` per {@link positions} row. Replaces {@link color}.
   */
  colors?: Buffer;
  /**
   * Caller-owned `f32` radii in device-independent pixels, one per {@link positions} row. Replaces
   * {@link radiusPixels}.
   */
  radii?: Buffer;
  /**
   * Caller-owned non-indexed draw records whose instance count is normally GPU-written.
   * The selected record must keep `vertexCount: 6` and `firstVertex: 0`.
   */
  drawCommands: DrawCommandBuffer;
  /** Indirect command record to replay. Defaults to `0`. */
  commandIndex?: number;
  /** Constant point color in Deck's byte-color convention. */
  color?: Color;
  /** Point radius in device-independent pixels. */
  radiusPixels?: number;
  /**
   * Per-draw multiplier for {@link radiusPixels} or {@link radii}. A callback can adapt density to
   * the current viewport without rebuilding the layer. Defaults to `1`.
   */
  radiusScale?: number | ((viewport: Viewport) => number);
  /** Radius multiplier for Deck's auto-highlighted point. Defaults to `1`. */
  highlightRadiusScale?: number;
  /**
   * Keeps initialized resources out of render and picking passes until
   * {@link FilteredScatterplotLayer.reveal} is called.
   */
  staged?: boolean;
  /** Called synchronously after this layer has created all of its owned render resources. */
  onResourcesReady?: () => void;
};

type FilteredScatterplotLayerState = {
  model: Model | null;
  styleUniforms: Buffer | null;
  staged: boolean;
};

const POINT_BLEND_PARAMETERS = {
  depthWriteEnabled: false,
  blend: true,
  blendColorOperation: 'add',
  blendAlphaOperation: 'add',
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one-minus-src-alpha',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one-minus-src-alpha'
} as const;

/** Float count of `PointStyleUniforms`, including its trailing padding. */
const POINT_STYLE_LENGTH = 12;

const FILTERED_SCATTERPLOT_SHADER = /* wgsl */ `
struct PointStyleUniforms {
  color: vec4<f32>,
  radiusPixels: f32,
  radiusScale: f32,
  opacity: f32,
  highlightRadiusScale: f32,
  useRadii: f32,
  useColors: f32,
};

@group(0) @binding(auto) var<storage, read> positions: array<vec2<f32>>;
@group(0) @binding(auto) var<storage, read> pointIds: array<u32>;
@group(0) @binding(auto) var<storage, read> radii: array<f32>;
@group(0) @binding(auto) var<storage, read> colors: array<u32>;
@group(0) @binding(auto) var<uniform> pointStyle: PointStyleUniforms;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) pointCoordinate: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) @interpolate(flat) pickingColor: vec3<f32>,
  @location(3) @interpolate(flat) highlighted: f32,
};

fn getPointCorner(vertexIndex: u32) -> vec2<f32> {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  return corners[vertexIndex];
}

fn blendHighlightColor(color: vec4<f32>) -> vec4<f32> {
  let highlightAlpha = picking.highlightColor.a;
  let blendedAlpha = highlightAlpha + color.a * (1.0 - highlightAlpha);
  if (blendedAlpha <= 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }
  let highlightRatio = highlightAlpha / blendedAlpha;
  return vec4<f32>(mix(color.rgb, picking.highlightColor.rgb, highlightRatio), blendedAlpha);
}

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> VertexOutput {
  let sourceIndex = pointIds[instanceIndex];
  let sourcePosition = positions[sourceIndex];
  let pointCorner = getPointCorner(vertexIndex);
  let pickingColor = picking_getPickingColorFromIndex(sourceIndex);
  let highlightedObjectColor = picking_normalizeColor(picking.highlightedObjectColor);
  let highlighted = picking.isHighlightActive > 0.5 &&
    distance(pickingColor, highlightedObjectColor) < 0.00001;
  var radius = pointStyle.radiusPixels;
  if (pointStyle.useRadii > 0.5) {
    radius = radii[sourceIndex];
  }
  radius *= pointStyle.radiusScale * select(1.0, pointStyle.highlightRadiusScale, highlighted);
  var color = pointStyle.color;
  if (pointStyle.useColors > 0.5) {
    color = unpack4x8unorm(colors[sourceIndex]);
  }

  geometry.worldPosition = vec3<f32>(sourcePosition, 0.0);
  geometry.pickingColor = pickingColor;
  var clipPosition = project_position_to_clipspace(
    vec3<f32>(sourcePosition, 0.0),
    vec3<f32>(0.0),
    vec3<f32>(0.0)
  );
  let clipOffset = project_pixel_size_to_clipspace(pointCorner * radius);
  clipPosition = vec4<f32>(clipPosition.xy + clipOffset, clipPosition.z, clipPosition.w);

  var output: VertexOutput;
  output.position = clipPosition;
  output.pointCoordinate = pointCorner;
  output.color = color;
  output.pickingColor = pickingColor;
  output.highlighted = select(0.0, 1.0, highlighted);
  return output;
}

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  let radiusSquared = dot(input.pointCoordinate, input.pointCoordinate);
  if (radiusSquared > 1.0) {
    discard;
  }
  if (picking.isActive > 0.5) {
    if (!picking_isColorValid(input.pickingColor)) {
      discard;
    }
    return picking_getFragmentOutput(input.pickingColor, input.position);
  }
  let coverage = 1.0 - smoothstep(0.18, 1.0, radiusSquared);
  var color = vec4<f32>(input.color.rgb, input.color.a * pointStyle.opacity * coverage);
  if (input.highlighted > 0.5) {
    color = blendHighlightColor(color);
  }
  return color;
}`;

/**
 * WebGPU-only Deck layer that renders GPU-selected position-row indices with an indirect draw.
 *
 * Positions, colors, radii and picking are all indexed by source row, so a filter only has to write
 * the selected IDs and their count. The CPU never reads the count.
 *
 * All input buffers are borrowed. Finalizing the layer never destroys them.
 */
export class FilteredScatterplotLayer extends Layer<FilteredScatterplotLayerProps> {
  static override layerName = 'FilteredScatterplotLayer';

  /** The point model, style uniforms, and staging state. */
  declare state: FilteredScatterplotLayerState;
  static override defaultProps = {
    commandIndex: 0,
    color: {type: 'color', value: [255, 255, 255, 255]},
    radiusPixels: {type: 'number', value: 1, min: 0},
    radiusScale: {type: 'accessor', value: 1},
    highlightRadiusScale: {type: 'number', value: 1, min: 0},
    parameters: POINT_BLEND_PARAMETERS
  };

  override getAttributeManager() {
    return null;
  }

  override initializeState({device}: LayerContext): void {
    if (device.type !== 'webgpu') {
      throw new Error('FilteredScatterplotLayer requires WebGPU');
    }
    assertNonIndexedDrawCommands(this.props.drawCommands);

    let styleUniforms: Buffer | null = null;
    let model: Model | null = null;
    try {
      styleUniforms = device.createBuffer({
        id: `${this.id}-style-uniforms`,
        byteLength: POINT_STYLE_LENGTH * Float32Array.BYTES_PER_ELEMENT,
        usage: Buffer.UNIFORM | Buffer.COPY_DST
      });
      model = new Model(device, {
        ...this.getShaders({modules: [project32, picking], source: FILTERED_SCATTERPLOT_SHADER}),
        id: `${this.id}-model`,
        topology: 'triangle-list',
        isInstanced: true,
        vertexCount: 6,
        instanceCount: 0,
        bufferLayout: [],
        bindings: {
          ...getSourceBindings(this.props),
          pointStyle: styleUniforms
        },
        parameters: POINT_BLEND_PARAMETERS
      });
      this.setState({
        model,
        styleUniforms,
        staged: Boolean(this.props.staged)
      } satisfies FilteredScatterplotLayerState);
    } catch (error) {
      model?.destroy();
      styleUniforms?.destroy();
      throw error;
    }

    this.props.onResourcesReady?.();
  }

  override updateState({props, oldProps}: UpdateParameters<this>): void {
    if (props.drawCommands !== oldProps.drawCommands) {
      assertNonIndexedDrawCommands(props.drawCommands);
    }
    const {model} = this.state;
    if (
      model &&
      (props.positions !== oldProps.positions ||
        props.pointIds !== oldProps.pointIds ||
        props.colors !== oldProps.colors ||
        props.radii !== oldProps.radii)
    ) {
      model.setBindings(getSourceBindings(props));
    }
    if (props.staged !== oldProps.staged) {
      if (props.staged) {
        this.setState({staged: true});
      } else {
        this.reveal();
      }
    }
  }

  /** Reveals a staged layer after every layer in a related resource revision is ready. */
  reveal(): void {
    if (!this.state.staged) {
      return;
    }
    this.setState({staged: false});
    this.setNeedsRedraw();
  }

  override getModels(): Model[] {
    const model = this.state.model;
    return model ? [model] : [];
  }

  override draw(opts: LayerDrawOptions): void {
    const {renderPass} = opts;
    const {model, styleUniforms, staged} = this.state;
    if (staged) {
      return;
    }
    if (!model || !styleUniforms) {
      return;
    }

    const [red, green, blue, alpha = 255] = this.props.color ?? [255, 255, 255, 255];
    const radiusScale =
      typeof this.props.radiusScale === 'function'
        ? this.props.radiusScale(this.context.viewport)
        : (this.props.radiusScale ?? 1);
    const style = new Float32Array(POINT_STYLE_LENGTH);
    style.set([
      red / 255,
      green / 255,
      blue / 255,
      alpha / 255,
      this.props.radiusPixels ?? 1,
      radiusScale,
      this.props.opacity ?? 1,
      this.props.highlightRadiusScale ?? 1,
      this.props.radii ? 1 : 0,
      this.props.colors ? 1 : 0
    ]);
    styleUniforms.write(style);
    model.drawCommand(
      renderPass,
      this.props.drawCommands,
      this.props.commandIndex ?? 0,
      this.getModelDrawOptions(model, opts)
    );
  }

  override getPickingInfo({info}: {info: PickingInfo}): PickingInfo {
    return info;
  }

  override finalizeState(context: LayerContext): void {
    const state = this.state;
    state.model?.destroy();
    state.styleUniforms?.destroy();
    this.setState({
      model: null,
      styleUniforms: null,
      staged: false
    } satisfies FilteredScatterplotLayerState);
    super.finalizeState(context);
  }
}

/**
 * Every declared storage binding needs a buffer. An omitted column borrows `pointIds`, which the
 * shader never reads through that binding.
 */
function getSourceBindings({
  positions,
  pointIds,
  radii = pointIds,
  colors = pointIds
}: FilteredScatterplotLayerProps): Record<'positions' | 'pointIds' | 'radii' | 'colors', Buffer> {
  return {positions, pointIds, radii, colors};
}

function assertNonIndexedDrawCommands(drawCommands: DrawCommandBuffer): void {
  if (drawCommands.type !== 'draw') {
    throw new Error('FilteredScatterplotLayer requires non-indexed draw commands');
  }
}
