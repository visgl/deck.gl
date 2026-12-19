// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {clipInstancePlugin, clipGeometryPlugin, CLIP_POLYGON_SIZE} from './shader-module';
import {LayerExtension, log, project} from '@deck.gl/core';

import type {Layer, Viewport} from '@deck.gl/core';
import {
  spansAntimeridian,
  getBoundsCorners,
  projectBoundsToFlatCommon,
  projectToFlatCommon,
  TILE_SIZE
} from '../utils/projection-utils';

const defaultProps = {
  clipBounds: [0, 0, 1, 1],
  clipByInstance: undefined
};

export type ClipExtensionProps = {
  /** Rectangular bounds to be used for clipping the rendered region, in `[left, bottom, right, top]`.
   * If the bounds cross the antimeridian where a custom projection wraps, the extension
   * logs a warning and skips clipping.
   * In a custom projection, the extension drops outline vertices with non-finite coordinates.
   * If fewer than three vertices remain, the extension clips to their bounding rectangle.
   * If dropping vertices leaves no rectangle with positive area, the extension skips clipping.
   * @default [0, 0, 1, 1]
   */
  clipBounds?: Readonly<[number, number, number, number]>;
  /**
   * Controls whether an object is clipped by its anchor (e.g. icon, point) or by its geometry (e.g. path, polygon).
   * If not specified, it is automatically deduced from the layer.
   */
  clipByInstance?: boolean;
};

export type ClipModuleProps = {
  bounds: Readonly<[number, number, number, number]>;
  /** Projected outline of the bounds, two vertices per vec4, for a custom projection or transformed grid */
  polygon: Readonly<[number, number, number, number]>[];
  /** Width of one world copy in flat common space; 0 disables wrapping */
  worldWidth: number;
  /** Number of vertices in `polygon`. Use 0 to clip to `bounds` or -1 to skip clipping. */
  polygonSize: number;
};

/** Adds support for clipping rendered layers by rectangular bounds. */
export default class ClipExtension extends LayerExtension {
  static defaultProps = defaultProps;
  static extensionName = 'ClipExtension';

  getShaders(this: Layer<ClipExtensionProps>) {
    // If `clipByInstance: true`, the entire object is shown/hidden based on its anchor position (done by vertex shader)
    // Otherwise, the object is trimmed by the clip bounds (done by fragment shader)

    // Default behavior: consider a layer instanced if it has attribute `instancePositions`
    let clipByInstance = 'instancePositions' in this.getAttributeManager()!.attributes;
    // Users can override by setting the `clipByInstance` prop
    if (this.props.clipByInstance !== undefined) {
      clipByInstance = Boolean(this.props.clipByInstance);
    }
    this.state.clipByInstance = clipByInstance;

    return {plugins: [clipByInstance ? clipInstancePlugin : clipGeometryPlugin]};
  }

  /** Supply the same clip bounds to render and accumulation passes. */
  getAggregationShaderProps(this: Layer<Required<ClipExtensionProps>>): {clip: ClipModuleProps} {
    const {clipBounds, modelMatrix} = this.props;
    const {viewport} = this.context;
    const clipProps = {
      worldWidth: 0,
      polygon: EMPTY_POLYGON,
      polygonSize: 0
    } as ClipModuleProps;
    // WebGPU reductions project positions relative to the data center, independent of the camera.
    const reductionViewport =
      !this.state.clipByInstance && this.state.aggregatorType === 'webgpu'
        ? (this.state.aggregatorViewport as Viewport | undefined)
        : undefined;
    if (project.isCustomProjection(viewport)) {
      // A custom projection can rotate the bounds and bend their edges. Clip to a polygon on the
      // projected outline.
      const outline = getProjectedOutline(
        this,
        clipBounds,
        OUTLINE_TOLERANCE / (reductionViewport ?? viewport).scale,
        reductionViewport
      );
      const transform = this.usePositionTransforms().transform;
      setPolygon(
        clipProps,
        outline.map(({position, common}) => {
          if (!this.state.clipByInstance) return common;
          return transform ? transform.call(this, position) : position;
        })
      );
    } else if (this.state.clipByInstance) {
      // Instance shaders see packed attributes. Match their CPU conversion when
      // the layer source CRS needs preprojection (e.g. tile-local MVT positions).
      const transform = this.usePositionTransforms().transform;
      if (transform) {
        const corner0 = transform.call(this, [clipBounds[0], clipBounds[1], 0]);
        const corner1 = transform.call(this, [clipBounds[2], clipBounds[3], 0]);
        clipProps.bounds = [
          Math.min(corner0[0], corner1[0]),
          Math.min(corner0[1], corner1[1]),
          Math.max(corner0[0], corner1[0]),
          Math.max(corner0[1], corner1[1])
        ];
      } else {
        clipProps.bounds = clipBounds;
      }
    } else if (!viewport.isGeospatial && modelMatrix && (modelMatrix[1] || modelMatrix[4])) {
      // Rotation or shear can put opposite corners on the same axis. Preserve the full outline.
      setPolygon(
        clipProps,
        getBoundsCorners(this, clipBounds).map(corner =>
          reductionViewport
            ? this.projectPosition(corner, {viewport: reductionViewport})
            : projectToFlatCommon(this, corner)
        )
      );
    } else {
      // Pairs with project_common_position_to_flat_continuous() in the vertex shader
      clipProps.bounds = projectBoundsToFlatCommon(this, clipBounds);
      if (viewport.isGeospatial) {
        clipProps.worldWidth = TILE_SIZE;
      }
    }

    return {clip: clipProps};
  }

  /** Update the clip uniforms for ordinary layer draws. */
  draw(this: Layer<Required<ClipExtensionProps>>, params: unknown, extension: this): void {
    this.setShaderModuleProps(extension.getAggregationShaderProps.call(this));
  }
}

/** Zero-filled polygon uniform for rectangle clipping. */
const EMPTY_POLYGON: ClipModuleProps['polygon'] = Array.from(
  {length: CLIP_POLYGON_SIZE / 2},
  () => [0, 0, 0, 0]
);

/** Largest distance, in pixels at the view center, from the clip polygon to the projected bounds */
const OUTLINE_TOLERANCE = 0.5;

/** A vertex of the projected outline of the clip bounds */
type OutlineVertex = {
  /** In the source coordinates of the layer */
  position: number[];
  /** In flat common space */
  common: number[];
};

/** Detects a projected jump across 180° by comparing it with equal steps on either side. */
function wrapsAtAntimeridian(layer: Layer, south: number, north: number): boolean {
  const step = 1e-4;
  return [south, (south + north) / 2, north].some(latitude => {
    const [west, before, after, east] = [-3, -1, 1, 3].map(offset =>
      projectToFlatCommon(layer, [180 + offset * step, latitude, 0])
    );
    const across = Math.hypot(after[0] - before[0], after[1] - before[1]);
    const westStep = Math.hypot(before[0] - west[0], before[1] - west[1]);
    const eastStep = Math.hypot(east[0] - after[0], east[1] - after[1]);
    // A wrap is much larger than nearby steps of the same angular size.
    return Number.isFinite(across) && across > 4 * Math.max(westStep, eastStep);
  });
}

/**
 * Returns at most CLIP_POLYGON_SIZE vertices on the projected outline of the bounds. The segment
 * with the largest error is halved until all errors are less than `tolerance`. The error of a
 * segment is the largest distance from its quarter points and its midpoint to its chord, so an
 * S-shaped segment, whose midpoint is on the chord, is halved too. Whether a segment is halved
 * depends only on the segment, and the halves of a tile edge are the edges of the child tiles.
 * So, tiles of different levels have the same vertices on a shared edge, while the polygon has
 * space for them.
 */
function getProjectedOutline(
  layer: Layer,
  bounds: Readonly<[number, number, number, number]>,
  tolerance: number,
  reductionViewport?: Viewport
): OutlineVertex[] {
  if (spansAntimeridian(layer, bounds) && wrapsAtAntimeridian(layer, bounds[1], bounds[3])) {
    log.warn(
      'ClipExtension skips clipping when clipBounds cross the antimeridian of a wrapping CRS'
    )();
    return [];
  }

  /** Projects a source position to flat common space. */
  const getVertex = (position: number[]): OutlineVertex => ({
    position,
    common: reductionViewport
      ? layer.projectPosition(position, {viewport: reductionViewport})
      : projectToFlatCommon(layer, position)
  });
  /** Finds the midpoint in source coordinates and projects it. */
  const getMidpoint = (a: OutlineVertex, b: OutlineVertex): OutlineVertex =>
    getVertex(a.position.map((value, i) => (value + b.position[i]) / 2));
  /** Interior sample vertices for measuring a segment's projection error. */
  type Segment = {
    /** Vertex one quarter of the way along the segment. */
    quarter: OutlineVertex;
    /** Vertex halfway along the segment. */
    midpoint: OutlineVertex;
    /** Vertex three quarters of the way along the segment. */
    threeQuarter: OutlineVertex;
  };
  /** Samples a segment. When a segment splits, its quarter points become the new midpoints. */
  const getSegment = (
    a: OutlineVertex,
    b: OutlineVertex,
    midpoint = getMidpoint(a, b)
  ): Segment => ({
    quarter: getMidpoint(a, midpoint),
    midpoint,
    threeQuarter: getMidpoint(midpoint, b)
  });
  /** Measures the largest distance from the projected samples to the chord. */
  const getError = (a: OutlineVertex, b: OutlineVertex, segment: Segment): number =>
    Math.max(
      getDistanceToLine(segment.quarter.common, a.common, b.common),
      getDistanceToLine(segment.midpoint.common, a.common, b.common),
      getDistanceToLine(segment.threeQuarter.common, a.common, b.common)
    );

  const outline = getBoundsCorners(layer, bounds).map(getVertex);
  // segments[i] goes from outline[i] to the next vertex
  const segments = outline.map((vertex, i) => getSegment(vertex, outline[(i + 1) % 4]));
  const errors = segments.map((segment, i) => getError(outline[i], outline[(i + 1) % 4], segment));
  while (outline.length < CLIP_POLYGON_SIZE) {
    let index = -1;
    let maxError = tolerance;
    for (let i = 0; i < outline.length; i++) {
      if (errors[i] > maxError) {
        index = i;
        maxError = errors[i];
      }
    }
    if (index < 0) {
      break;
    }
    const start = outline[index];
    const end = outline[(index + 1) % outline.length];
    const {quarter, midpoint, threeQuarter} = segments[index];
    const first = getSegment(start, midpoint, quarter);
    const second = getSegment(midpoint, end, threeQuarter);
    outline.splice(index + 1, 0, midpoint);
    segments.splice(index, 1, first, second);
    errors.splice(index, 1, getError(start, midpoint, first), getError(midpoint, end, second));
  }
  return outline;
}

/** Distance from `point` to the line through `a` and `b` */
function getDistanceToLine(point: number[], a: number[], b: number[]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return Math.hypot(point[0] - a[0], point[1] - a[1]);
  }
  return Math.abs((point[0] - a[0]) * dy - (point[1] - a[1]) * dx) / length;
}

/** Packs the finite outline vertices and sets their bounding rectangle. */
function setPolygon(clipProps: ClipModuleProps, outline: number[][]): void {
  const finiteOutline = outline.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (finiteOutline.length === 0) {
    clipProps.bounds = [0, 0, 0, 0];
    clipProps.polygonSize = -1;
    return;
  }

  const xs = finiteOutline.map(position => position[0]);
  const ys = finiteOutline.map(position => position[1]);
  const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  clipProps.bounds = bounds;
  if (
    finiteOutline.length < outline.length &&
    (bounds[0] === bounds[2] || bounds[1] === bounds[3])
  ) {
    clipProps.polygonSize = -1;
  } else if (finiteOutline.length >= 3) {
    clipProps.polygon = EMPTY_POLYGON.map((_, i) => [
      xs[2 * i] ?? 0,
      ys[2 * i] ?? 0,
      xs[2 * i + 1] ?? 0,
      ys[2 * i + 1] ?? 0
    ]);
    clipProps.polygonSize = finiteOutline.length;
  }
}
