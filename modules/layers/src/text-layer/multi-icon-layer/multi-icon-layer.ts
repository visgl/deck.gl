// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {log, createIterable} from '@deck.gl/core';
import {normalizeByteColor4} from '@luma.gl/shaders';
import IconLayer from '../../icon-layer/icon-layer';

import {SdfProps, sdfUniforms} from './sdf-uniforms';
import {TextModuleProps, textUniforms, ContentAlignModes} from '../text-uniforms';

import vs from './multi-icon-layer-vertex.glsl';
import fs from './multi-icon-layer-fragment.glsl';
import {shaderWGSL as source} from './multi-icon-layer.wgsl';

import type {IconLayerProps} from '../../icon-layer/icon-layer';
import type {
  Attribute,
  Accessor,
  AccessorFunction,
  Color,
  UpdateParameters,
  DefaultProps
} from '@deck.gl/core';
import type {Model} from '@luma.gl/engine';

// TODO expose as layer properties
const DEFAULT_BUFFER = 192.0 / 256;
const EMPTY_ARRAY = [];

type _MultiIconLayerProps<DataT> = {
  /** Internal label bounds shared by every glyph, in font-atlas pixels. */
  getCollisionRect?: Accessor<DataT, Readonly<[number, number, number, number]>>;
  getIconOffsets?: AccessorFunction<DataT, number[]>;
  getContentBox?: Accessor<DataT, [x: number, y: number, width: number, height: number]>;

  fontSize?: number;
  sdf?: boolean;
  smoothing?: number;
  outlineWidth?: number;
  outlineColor?: Color;
  /** @internal Byte convention to use for plain arrays forwarded by TextLayer. */
  outlineColorUseByteColors?: boolean;

  /** Hides labels whose content box is cut off, in pixels. */
  contentCutoffPixels?: [width: number, height: number];
  contentAlignHorizontal?: ContentAlignModes;
  contentAlignVertical?: ContentAlignModes;
};

export type MultiIconLayerProps<DataT = unknown> = _MultiIconLayerProps<DataT> &
  IconLayerProps<DataT>;

const defaultProps: DefaultProps<MultiIconLayerProps> = {
  getCollisionRect: {type: 'accessor', value: [0, 0, 0, 0]},
  getIconOffsets: {type: 'accessor', value: (x: any) => x.offsets},
  getContentBox: {type: 'accessor', value: [0, 0, -1, -1]},
  fontSize: 1,
  alphaCutoff: 0.001,
  smoothing: 0.1,
  outlineWidth: 0,
  outlineColor: {type: 'color', value: [0, 0, 0, 255]},
  outlineColorUseByteColors: true,
  contentCutoffPixels: {type: 'array', value: [0, 0]},
  contentAlignHorizontal: 'none',
  contentAlignVertical: 'none'
};

export default class MultiIconLayer<DataT, ExtraPropsT extends {} = {}> extends IconLayer<
  DataT,
  ExtraPropsT & Required<_MultiIconLayerProps<DataT>>
> {
  static defaultProps = defaultProps;
  static layerName = 'MultiIconLayer';

  state!: IconLayer['state'] & {
    outlineColor: [number, number, number, number];
    fillModel?: Model;
    models?: Model[];
  };

  getShaders() {
    const shaders = super.getShaders();
    return {
      ...shaders,
      modules: [...shaders.modules, textUniforms, sdfUniforms],
      vs,
      fs,
      source
    };
  }

  initializeState() {
    super.initializeState();

    const attributeManager = this.getAttributeManager();
    const instanceIconDefs = attributeManager!.attributes.instanceIconDefs;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    instanceIconDefs.settings.update = this.calculateInstanceIconDefs;
    attributeManager!.addInstanced({
      /** Source text row for each generated character instance. */
      rowIndexes: {
        type: 'uint32',
        size: 1,
        bufferGroup: 'icon-instance-data',
        accessor: (object, {index}) => index
      },
      instanceClipRect: {
        size: 4,
        bufferGroup: 'icon-instance-data',
        accessor: 'getContentBox',
        defaultValue: [0, 0, -1, -1]
      }
    });
  }

  updateState(params: UpdateParameters<this>) {
    super.updateState(params);
    const {props, oldProps, changeFlags} = params;
    const {outlineColor, outlineColorUseByteColors} = props;

    if (changeFlags.extensionsChanged) {
      this.state.fillModel?.destroy();

      // WebGPU records both passes before submitting them. Separate models keep each pass's
      // SDF uniforms in a distinct buffer so the fill update cannot overwrite the outline pass.
      const fillModel =
        this.context.device.type === 'webgpu' ? this._getModel(`${this.props.id}-fill`) : undefined;
      this.setState({
        fillModel,
        models: fillModel ? [this.state.model!, fillModel] : [this.state.model!]
      });
    }

    if (
      changeFlags.updateTriggersChanged &&
      (changeFlags.updateTriggersChanged.getIcon ||
        changeFlags.updateTriggersChanged.getIconOffsets)
    ) {
      this.getAttributeManager()!.invalidate('instanceIconDefs');
    }
    if (
      outlineColor !== oldProps.outlineColor ||
      outlineColorUseByteColors !== oldProps.outlineColorUseByteColors
    ) {
      this.setState({outlineColor: normalizeByteColor4(outlineColor, outlineColorUseByteColors)});
    }
    if (!props.sdf && props.outlineWidth) {
      log.warn(`${this.id}: fontSettings.sdf is required to render outline`)();
    }
  }

  draw(params) {
    const {
      sdf,
      smoothing,
      fontSize,
      outlineWidth,
      contentCutoffPixels,
      contentAlignHorizontal,
      contentAlignVertical
    } = this.props;
    const {outlineColor} = this.state;
    const outlineBuffer = outlineWidth
      ? Math.max(smoothing, DEFAULT_BUFFER * (1 - outlineWidth))
      : -1;

    const model = this.state.model!;
    const sdfProps: SdfProps = {
      buffer: DEFAULT_BUFFER,
      outlineBuffer,
      gamma: smoothing,
      enabled: Boolean(sdf),
      outlineColor
    };
    const textProps: TextModuleProps = {
      contentCutoffPixels,
      contentAlignHorizontal,
      contentAlignVertical,
      fontSize,
      viewport: this.context.viewport
    };
    model.shaderInputs.setProps({sdf: sdfProps, text: textProps});
    super.draw(params);

    // draw text without outline on top to ensure a thick outline won't occlude other characters
    if (
      sdf &&
      outlineWidth &&
      !params.shaderModuleProps?.collision?.drawToCollisionMap &&
      !params.shaderModuleProps?.collision?.drawToCollisionVisibility
    ) {
      const {iconManager} = this.state;
      const iconsTexture = iconManager.getTexture();

      if (iconsTexture) {
        const fillModel = this.state.fillModel || model;
        fillModel.shaderInputs.setProps({
          sdf: {...sdfProps, outlineBuffer: DEFAULT_BUFFER},
          text: textProps
        });
        this._drawModel(fillModel, params);
      }
    }
  }

  protected calculateInstanceIconDefs(
    attribute: Attribute,
    {startRow, endRow}: {startRow: number; endRow: number}
  ) {
    const {data, getIcon, getIconOffsets} = this.props;
    let i = attribute.getVertexOffset(startRow);
    const output = attribute.value as Float32Array;
    const {iterable, objectInfo} = createIterable(data, startRow, endRow);
    for (const object of iterable) {
      objectInfo.index++;
      const text = (getIcon as AccessorFunction<DataT, string>)(object, objectInfo); // forwarded getText
      const offsets = getIconOffsets(object, objectInfo); // text length x 2
      if (text) {
        let j = 0;
        for (const char of Array.from(text)) {
          const def = super.getInstanceIconDef(char);
          def[0] = offsets[j * 2];
          def[1] += offsets[j * 2 + 1];
          def[6] = 1; // mask
          output.set(def, i);
          i += attribute.size;
          j++;
        }
      }
    }
  }
}
