// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type Layer from '../layer';
import type Viewport from '../../viewports/viewport';
import type {PickedPixel} from './query-object';

export type PickingInfo<DataT = any, ExtraInfo = {}> = ExtraInfo & {
  color: Uint8Array | null;
  layer: Layer | null;
  sourceLayer?: Layer | null;
  viewport?: Viewport;
  index: number;
  picked: boolean;
  object?: DataT;
  x: number;
  y: number;
  pixel?: [number, number];
  /** Position under the pointer, or null when the viewport cannot unproject it. */
  coordinate?: number[] | null;
  devicePixel?: [number, number];
  pixelRatio: number;
};

export interface GetPickingInfoParams<DataT = any, ExtraInfo = {}> {
  info: PickingInfo<DataT, ExtraInfo>;
  mode: string;
  sourceLayer: Layer | null;
}

/** Generates some basic information of the picking action: x, y, coordinates etc.
 * Regardless if anything is picked
 */
export function getEmptyPickingInfo({
  pickInfo,
  viewports,
  pixelRatio,
  x,
  y,
  z,
  depthPixel
}: {
  pickInfo?: PickedPixel;
  viewports: Viewport[];
  pixelRatio: number;
  x: number;
  y: number;
  z?: number;
  /**
   * CSS position of the device pixel center that `z` was sampled at.
   * Only the unprojection uses it: `x`, `y` and `viewport` stay those of the pointer.
   * The viewport that contains this pixel unprojects the depth.
   */
  depthPixel?: [number, number];
}): PickingInfo {
  // If more than one viewports are used in the picking pass, locate the viewport that
  // drew the picked pixel
  let pickedViewport = viewports[0];
  if (viewports.length > 1) {
    // Find the viewport that contain the picked pixel
    pickedViewport = getViewportFromCoordinates(pickInfo?.pickedViewports || viewports, {x, y});
  }
  // The depth belongs to the sampled pixel center, not to the pointer position. With a pick
  // radius, that pixel can be in a different viewport than the pointer.
  let unprojectViewport = pickedViewport;
  if (z !== undefined && depthPixel && viewports.length > 1) {
    unprojectViewport = getViewportAtPoint(pickInfo?.pickedViewports || viewports, depthPixel);
  }
  let coordinate: number[] | null | undefined;
  if (unprojectViewport) {
    const point = [x - unprojectViewport.x, y - unprojectViewport.y];
    if (z !== undefined) {
      if (depthPixel) {
        point[0] = depthPixel[0] - unprojectViewport.x;
        point[1] = depthPixel[1] - unprojectViewport.y;
      }
      point[2] = z;
    }
    try {
      coordinate = unprojectViewport.unproject(point);
      if (!coordinate.every(Number.isFinite)) coordinate = null;
    } catch {
      // A visible screen position can fall outside the projection's inverse domain.
      coordinate = null;
    }
  }

  return {
    color: null,
    layer: null,
    viewport: pickedViewport,
    index: -1,
    picked: false,
    x,
    y,
    pixel: [x, y],
    coordinate,
    devicePixel:
      pickInfo && 'pickedX' in pickInfo
        ? [pickInfo.pickedX as number, pickInfo.pickedY as number]
        : undefined,
    pixelRatio
  };
}

/** The device pixel that a depth pick reads, and the CSS position of its center. */
export type DepthSamplePixel = {
  /** Bottom-left-origin device pixel column that the depth pass reads */
  deviceX: number;
  /** Bottom-left-origin device pixel row that the depth pass reads */
  deviceY: number;
  /** Top-left-origin CSS position of the center of that device pixel */
  center: [number, number];
};

/**
 * Selects the device pixel for the depth pick and the CSS position to unproject its depth at.
 * The pixel is the pixel where the color pick found an object, or else the pointer pixel.
 * Sync and async picking both call this, so the depth read and the unprojection use the same pixel.
 */
export function getDepthSamplePixel({
  pickInfo,
  devicePixel,
  deviceHeight,
  pixelRatio
}: {
  pickInfo: PickedPixel;
  /** Bottom-left-origin device pixel under the pointer */
  devicePixel: number[];
  /** Height of the picking framebuffer in device pixels */
  deviceHeight: number;
  pixelRatio: number;
}): DepthSamplePixel {
  const deviceX = pickInfo.pickedX ?? devicePixel[0];
  const deviceY = pickInfo.pickedY ?? devicePixel[1];
  return {
    deviceX,
    deviceY,
    center: [(deviceX + 0.5) / pixelRatio, (deviceHeight - deviceY - 0.5) / pixelRatio]
  };
}

/* eslint-disable max-depth */
/** Generates the picking info of a picking operation */
export function processPickInfo(opts: {
  pickInfo: PickedPixel;
  lastPickedInfo: {
    index: number;
    layerId: string | null;
    info: PickingInfo | null;
  };
  mode: string;
  layers: Layer[];
  viewports: Viewport[];
  pixelRatio: number;
  x: number;
  y: number;
  z?: number;
  /**
   * CSS position of the device pixel center that `z` was sampled at.
   * Only the unprojection uses it: `x`, `y` and `viewport` stay those of the pointer.
   * The viewport that contains this pixel unprojects the depth.
   */
  depthPixel?: [number, number];
}): Map<string | null, PickingInfo> {
  const {pickInfo, lastPickedInfo, mode, layers} = opts;
  const {pickedColor, pickedLayer, pickedObjectIndex} = pickInfo;

  const affectedLayers = pickedLayer ? [pickedLayer] : [];

  if (mode === 'hover') {
    // only invoke onHover events if picked object has changed
    const lastPickedPixelIndex = lastPickedInfo.index;
    const lastPickedLayerId = lastPickedInfo.layerId;
    const pickedLayerId = pickedLayer ? pickedLayer.props.id : null;

    // proceed only if picked object changed
    if (pickedLayerId !== lastPickedLayerId || pickedObjectIndex !== lastPickedPixelIndex) {
      if (pickedLayerId !== lastPickedLayerId) {
        // We cannot store a ref to lastPickedLayer in the context because
        // the state of an outdated layer is no longer valid
        // and the props may have changed
        const lastPickedLayer = layers.find(layer => layer.props.id === lastPickedLayerId);
        if (lastPickedLayer) {
          // Let leave event fire before enter event
          affectedLayers.unshift(lastPickedLayer);
        }
      }

      // Update layer manager context
      lastPickedInfo.layerId = pickedLayerId;
      lastPickedInfo.index = pickedObjectIndex;
      lastPickedInfo.info = null;
    }
  }

  const baseInfo = getEmptyPickingInfo(opts);

  // Use a Map to store all picking infos.
  // The following two forEach loops are the result of
  // https://github.com/visgl/deck.gl/issues/443
  // Please be very careful when changing this pattern
  const infos = new Map();

  // Make sure infos always contain something even if no layer is affected
  infos.set(null, baseInfo);

  affectedLayers.forEach(layer => {
    let info = {...baseInfo};

    if (layer === pickedLayer) {
      info.color = pickedColor;
      info.index = pickedObjectIndex;
      info.picked = true;
    }

    info = getLayerPickingInfo({layer, info, mode});
    const rootLayer = info.layer as Layer;

    if (layer === pickedLayer && mode === 'hover') {
      lastPickedInfo.info = info;
    }

    // This guarantees that there will be only one copy of info for
    // one composite layer
    infos.set(rootLayer.id, info);

    if (mode === 'hover') {
      rootLayer.updateAutoHighlight(info);
    }
  });

  return infos;
}

/** Walk up the layer composite chain to populate the info object */
export function getLayerPickingInfo({
  layer,
  info,
  mode
}: {
  layer: Layer;
  info: PickingInfo;
  mode: string;
}): PickingInfo {
  while (layer && info) {
    // For a composite layer, sourceLayer will point to the sublayer
    // where the event originates from.
    // It provides additional context for the composite layer's
    // getPickingInfo() method to populate the info object
    const sourceLayer = info.layer || null;
    info.sourceLayer = sourceLayer;
    info.layer = layer;
    // layer.pickLayer() function requires a non-null ```layer.state```
    // object to function properly. So the layer referenced here
    // must be the "current" layer, not an "out-dated" / "invalidated" layer
    info = layer.getPickingInfo({info, mode, sourceLayer});
    layer = layer.parent as Layer;
  }
  return info;
}

/** Indentifies which viewport, if any corresponds to x and y
   If multiple viewports contain the target pixel, last viewport drawn is returend
   Returns first viewport if no match */
function getViewportFromCoordinates(
  viewports: Viewport[],
  pixel: {x: number; y: number}
): Viewport {
  // find the last viewport that contains the pixel
  for (let i = viewports.length - 1; i >= 0; i--) {
    const viewport = viewports[i];
    if (viewport.containsPixel(pixel)) {
      return viewport;
    }
  }
  return viewports[0];
}

/**
 * Returns the last viewport that contains a point, or the first viewport if none contains it.
 * A viewport contains its left and top edges, but not its right and bottom edges.
 * A draw writes a pixel only when the pixel center is in its viewport. So a test of the center
 * gives the viewport that drew a depth sample, also when a view edge cuts the pixel.
 */
function getViewportAtPoint(viewports: Viewport[], point: [number, number]): Viewport {
  const [px, py] = point;
  for (let i = viewports.length - 1; i >= 0; i--) {
    const {x, y, width, height} = viewports[i];
    if (px >= x && px < x + width && py >= y && py < y + height) {
      return viewports[i];
    }
  }
  return viewports[0];
}
