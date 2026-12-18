// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createTestViewport} from '../viewports/test-crs';
import {test, expect, vi} from 'vitest';
import {
  Layer,
  LayerExtension,
  AttributeManager,
  MapView,
  OrbitView,
  pickingPlugin
} from '@deck.gl/core';
import type {LayerProps} from '@deck.gl/core';
import {testInitializeLayer, testLayer, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {equals, Matrix4} from '@math.gl/core/matrix';
import {Timeline, Model} from '@luma.gl/engine';

import {sleep, testAsyncData} from './async-iterator-test-utils';

const dataVariants = [{data: ['a', 'b', 'c'], size: 3}];

const LAYER_PROPS = {
  id: 'testLayer',
  data: [],
  updateTriggers: {}
};

const LAYER_CONSTRUCT_TEST_CASES = [
  {
    title: 'Default id',
    props: {data: null},
    id: 'Layer'
  },
  {
    title: 'Null data',
    props: {id: 'testLayer', data: null}
  },
  {
    title: 'Empty data',
    props: {id: 'testLayer', data: []}
  },
  {
    title: 'With data object',
    props: {id: 'testLayer', data: {a: 'a', b: 'b', c: 'c'}}
  },
  {
    title: 'With data map',
    props: {
      id: 'testLayer',
      data: new Map([
        ['a', 'a'],
        ['b', 'b'],
        ['c', 'c']
      ])
    }
  }
];

const LAYER_CONSTRUCT_MULTIPROP_TEST_CASES = [
  {
    title: 'With multiple prop objects',
    props: [{data: {a: 'a', b: 'b', c: 'c'}}, {id: 'testLayer'}]
  }
];

class SubLayer extends Layer {
  initializeState() {
    this.getAttributeManager().addInstanced({
      time: {size: 1, accessor: 'getTime', defaultValue: 0, update: this.calculateTime}
    });
  }
}

SubLayer.layerName = 'SubLayer';
SubLayer.defaultProps = {
  getTime: {type: 'accessor', value: x => x.time},
  getColor: {type: 'accessor', value: [0, 0, 0, 255]},
  sizeScale: {type: 'function', value: x => 1, optional: true}
};

class SubLayer2 extends Layer {
  initializeState() {}
}

SubLayer2.layerName = 'SubLayer2';

class SubLayer3 extends Layer {
  initializeState() {}
}

SubLayer3.layerName = 'SubLayer2';

class Extension extends LayerExtension {}
Extension.extensionName = 'LayerExtension';
Extension.defaultProps = {
  extEnabled: true,
  getExtValue: {type: 'accessor', value: 1}
};

test('Layer#constructor', () => {
  for (const tc of LAYER_CONSTRUCT_TEST_CASES) {
    const layer = Array.isArray(tc.props) ? new Layer(...tc.props) : new Layer(tc.props);
    expect(layer, `Layer created ${tc.title}`).toBeTruthy();
    const props = Array.isArray(tc.props) ? tc.props[0] : tc.props;
    const expectedId = props.id || tc.id;
    expect(layer.id, 'Layer id set correctly').toBe(expectedId);
    expect(layer.props, 'Layer props not null').toBeTruthy();
  }
});

test('Layer#clone', () => {
  const layer = new SubLayer({id: 'test-layer', data: [0, 1]});
  const newLayer = layer.clone({pickable: true});

  expect(newLayer.constructor.name, 'cloned layer has correct type').toBe('SubLayer');
  expect(newLayer.props.id, 'cloned layer has correct id').toBe('test-layer');
  expect(newLayer.props.data, 'cloned layer has correct data').toEqual([0, 1]);
});

test('Layer#constructor(multi prop objects)', () => {
  for (const tc of LAYER_CONSTRUCT_MULTIPROP_TEST_CASES) {
    const layer = new Layer(...tc.props);
    expect(layer, `Layer created ${tc.title}`).toBeTruthy();
    const props = Object.assign({}, ...tc.props);
    const expectedId = props.id || tc.id;
    expect(layer.id, 'Layer id set correctly').toBe(expectedId);
    expect(layer.props, 'Layer props not null').toBeTruthy();
  }
});

test('SubLayer#constructor', () => {
  const layer = new SubLayer(LAYER_PROPS);
  expect(layer, 'SubLayer created').toBeTruthy();
  const defaultProps = SubLayer._mergedDefaultProps;
  expect(layer.props.onHover, 'Layer defaultProps found').toBe(defaultProps.onHover);
  expect(layer.props.getColor, 'SubLayer defaultProps found').toBe(defaultProps.getColor);
});

test('SubLayer2#constructor (no defaultProps)', () => {
  const layer = new SubLayer2(LAYER_PROPS);
  expect(layer, 'SubLayer2 created').toBeTruthy();
});

test('SubLayer3#constructor (no layerName, no defaultProps)', () => {
  const layer = new SubLayer3(LAYER_PROPS);
  expect(layer, 'SubLayer3 created').toBeTruthy();
});

test('Layer#getNumInstances', () => {
  for (const dataVariant of dataVariants) {
    const layer = new Layer(LAYER_PROPS, {data: dataVariant.data});
    expect(layer.getNumInstances()).toBe(dataVariant.size);
  }
});

test('Layer#validateProps', () => {
  let layer = new SubLayer(LAYER_PROPS);
  layer.validateProps();
  console.log('Layer props are valid');

  layer = new SubLayer(LAYER_PROPS, {sizeScale: 1});
  expect(() => layer.validateProps(), 'throws on invalid function prop').toThrow(/sizeScale/);

  layer = new SubLayer(LAYER_PROPS, {opacity: 'transparent'});
  expect(() => layer.validateProps(), 'throws on invalid numberic prop').toThrow(/opacity/);

  layer = new SubLayer(LAYER_PROPS, {opacity: 2});
  expect(() => layer.validateProps(), 'throws on numberic prop out of range').toThrow(/opacity/);

  layer = new SubLayer(LAYER_PROPS, {getColor: [255, 0, 0]});
  layer.validateProps();
  console.log('Layer props are valid');

  layer = new SubLayer(LAYER_PROPS, {getColor: d => d.color});
  layer.validateProps();
  console.log('Layer props are valid');

  layer = new SubLayer(LAYER_PROPS, {getColor: 3});
  expect(() => layer.validateProps(), 'throws on invalid accessor prop').toThrow(/getColor/);

  layer = new SubLayer(LAYER_PROPS, {sizeScale: null});
  layer.validateProps();
  console.log('Layer props are valid');

  layer = new SubLayer(LAYER_PROPS, {sizeScale: [1, 10]});
  expect(() => layer.validateProps(), 'throws on invalid function prop').toThrow(/sizeScale/);
});

/** Transfers state to a replacement layer and returns the resulting change flags. */
function getChangeFlags(
  oldProps: LayerProps & Record<string, unknown>,
  nextProps: LayerProps & Record<string, unknown>
) {
  const oldLayer = new SubLayer(LAYER_PROPS, oldProps);
  const nextLayer = new SubLayer(LAYER_PROPS, nextProps);
  const fixture = testInitializeLayer({
    layer: oldLayer,
    onError: error => expect(error).toBeFalsy(),
    finalize: false
  });

  try {
    nextLayer.context = oldLayer.context;
    nextLayer._transferState(oldLayer);
    return nextLayer.getChangeFlags();
  } finally {
    fixture?.finalize();
  }
}

test('Layer#diffProps', () => {
  expect(getChangeFlags({}, {}).somethingChanged, 'same props').toBeFalsy();
  expect(getChangeFlags({}, {data: dataVariants[0]}).dataChanged, 'data changed').toBeTruthy();
  expect(getChangeFlags({}, {size: 0}).propsChanged, 'props changed').toBeTruthy();

  const spy = vi.spyOn(AttributeManager.prototype, 'invalidate');
  try {
    const changeFlags = getChangeFlags({}, {updateTriggers: {time: {version: 0}}});
    expect(changeFlags.propsOrDataChanged, 'updateTriggers changed').toBeTruthy();
    expect(spy, 'updateTriggers invalidate the attribute').toHaveBeenCalledWith('time');
  } finally {
    spy.mockRestore();
  }

  const oldProps = {updateTriggers: {time: 0}};
  expect(getChangeFlags(oldProps, oldProps).updateTriggersChanged).toBeFalsy();
  for (const time of [1, null, undefined]) {
    expect(getChangeFlags(oldProps, {updateTriggers: {time}}).updateTriggersChanged).toBeTruthy();
  }
});

test('Layer#diffProps#extensions', () => {
  const oldProps = {getExtValue: () => 1, extensions: [new Extension()]};
  expect(getChangeFlags({}, oldProps).extensionsChanged).toBeTruthy();
  expect(
    getChangeFlags(oldProps, {randomProp: () => 2, extensions: [new Extension()]}).propsChanged,
    'undefined prop changed'
  ).toBeTruthy();
  expect(
    getChangeFlags(oldProps, {getExtValue: () => 2, extensions: [new Extension()]})
      .somethingChanged,
    'extension accessor change ignored'
  ).toBeFalsy();
});

test('Layer#use64bitPositions', () => {
  let layer = new SubLayer({});
  expect(layer.use64bitPositions(), 'returns true for default settings').toBeTruthy();

  layer = new SubLayer({coordinateSystem: 'lnglat'});
  expect(layer.use64bitPositions(), 'returns true for lnglat').toBeTruthy();

  layer = new SubLayer({coordinateSystem: 'cartesian'});
  expect(layer.use64bitPositions(), 'returns true for cartesian').toBeTruthy();

  layer = new SubLayer({coordinateSystem: 'meter-offsets'});
  expect(layer.use64bitPositions(), 'returns false for meter-offsets').toBeFalsy();
});

test('Layer#project', () => {
  let layer = new SubLayer({});
  testInitializeLayer({layer, onError: err => expect(err).toBeFalsy()});
  layer.context.viewport = new MapView().makeViewport({
    width: 400,
    height: 300,
    viewState: {longitude: 0, latitude: 0, zoom: 10}
  });
  layer.activateViewport(layer.context.viewport);
  expect(
    () => layer.project([0, 0, 100]),
    'default coordinate system does not throw'
  ).not.toThrow();
  expect(
    equals(layer.project([0, 0, 100]), [200, 150, 0.9981698636949582]),
    'returns correct value for default coordinate system'
  ).toBeTruthy();

  layer = new SubLayer({coordinateSystem: 'lnglat'});
  testInitializeLayer({layer, onError: err => expect(err).toBeFalsy()});
  layer.context.viewport = new MapView().makeViewport({
    width: 400,
    height: 300,
    viewState: {longitude: 0, latitude: 0, zoom: 10}
  });
  layer.activateViewport(layer.context.viewport);
  expect(
    equals(layer.project([0, 0, 100]), [200, 150, 0.9981698636949582]),
    'returns correct value'
  ).toBeTruthy();

  layer = new SubLayer({
    coordinateSystem: 'meter-offsets',
    coordinateOrigin: [0.01, 0.01]
  });
  testInitializeLayer({layer, onError: err => expect(err).toBeFalsy()});
  layer.context.viewport = new MapView().makeViewport({
    width: 400,
    height: 300,
    viewState: {longitude: 0, latitude: 0, zoom: 10}
  });
  layer.activateViewport(layer.context.viewport);
  expect(
    equals(
      layer.project([100, 100, 100]),
      [215.9196278025254, 134.08037212692722, 0.9981698636873962]
    ),
    'returns correct value'
  ).toBeTruthy();

  layer = new SubLayer({
    coordinateSystem: 'cartesian',
    modelMatrix: new Matrix4().rotateZ(Math.PI / 2)
  });
  testInitializeLayer({layer, onError: err => expect(err).toBeFalsy()});
  layer.context.viewport = new OrbitView().makeViewport({
    width: 400,
    height: 300,
    viewState: {zoom: 0, rotationOrbit: 30}
  });
  layer.activateViewport(layer.context.viewport);

  expect(
    equals(
      layer.project([100, 100, 100]),
      [77.35308047269142, 60.21622351419864, 0.8327158213685135]
    ),
    'returns correct value'
  ).toBeTruthy();
});

test('Layer#projectPosition overrides projection props without mutating them', () => {
  const modelMatrix = new Matrix4().translate([10, 20, 30]);
  const coordinateOrigin: [number, number, number] = [100, 200, 300];
  const layer = new SubLayer({modelMatrix, coordinateOrigin});
  testInitializeLayer({layer, onError: err => expect(err).toBeFalsy()});
  const viewport = createTestViewport({
    converter: {
      forward: ([x, y, z = 0]) => [x * 2, y * 3, z],
      inverse: ([x, y, z = 0]) => [x / 2, y / 3, z]
    },
    distanceScale: () => [1, 1, 1]
  });
  const position = [1, 2, 3];
  expect(layer.projectPosition(position, {viewport, autoOffset: false})).toEqual(
    viewport.projectPosition(
      modelMatrix.transformAsPoint(position).map((value, axis) => value + coordinateOrigin[axis])
    )
  );
  const projectParams = {
    viewport,
    autoOffset: false,
    coordinateSystem: 'cartesian' as const,
    coordinateOrigin: [4, 5, 6] as [number, number, number],
    modelMatrix: null
  };
  const scale = viewport.distanceScales.unitsPerWorldUnit;
  expect(layer.projectPosition(position, projectParams)).toEqual(
    [5, 7, 9].map((value, axis) => value * scale[axis])
  );
  expect(
    layer.projectPosition(position, {...projectParams, modelMatrix: new Matrix4().scale([2, 3, 4])})
  ).toEqual([6, 11, 18].map((value, axis) => value * scale[axis]));
  expect(layer.props.modelMatrix).toBe(modelMatrix);
  expect(layer.props.coordinateOrigin).toBe(coordinateOrigin);
  expect(layer.props.coordinateSystem).toBe('default');
  expect(position).toEqual([1, 2, 3]);
});

test('Layer#Async Iterable Data', async () => {
  async function getData() {
    await sleep(50);
    return [0, 1, 2, 3, 4, 5, 6, 7];
  }

  async function* getDataIterator() {
    await sleep(50);
    yield [0, 1, 2];
    await sleep(50);
    yield [3, 4];
    yield [5];
    await sleep(50);
    yield [6, 7];
  }

  let data = await testAsyncData(getData());
  expect(data, 'data is fully loaded').toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

  data = await testAsyncData(getDataIterator());
  expect(data, 'data is fully loaded').toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

test('Layer#uniformTransitions', () => {
  const drawCalls: {opacity: number; modelMatrix: number[]}[] = [];
  const timeline = new Timeline();

  class TestLayer extends Layer {
    initializeState() {}

    setShaderModuleProps(props) {
      super.setShaderModuleProps(props);
      this.state.shaderModuleProps = props;
    }

    draw() {
      let {layer, project} = this.state.shaderModuleProps as any;
      drawCalls.push({opacity: layer.opacity, modelMatrix: project.modelMatrix});
    }
  }

  const identityMat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const scale2Mat4 = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1];
  const scale3Mat4 = [3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1];

  const testCases = [
    {
      props: {
        id: 'testLayer',
        data: [],
        opacity: 0,
        modelMatrix: identityMat4
      },
      onBeforeUpdate: () => timeline.setTime(0),
      onAfterUpdate: () =>
        expect(drawCalls.pop(), 'layer drawn with opacity').toEqual({
          opacity: 0,
          modelMatrix: identityMat4
        })
    },
    {
      updateProps: {
        opacity: 1,
        modelMatrix: scale3Mat4
      },
      onBeforeUpdate: () => timeline.setTime(100),
      onAfterUpdate: () =>
        expect(drawCalls.pop(), 'layer drawn with opacity').toEqual({
          opacity: 1,
          modelMatrix: scale3Mat4
        })
    },
    {
      updateProps: {
        opacity: 0,
        modelMatrix: identityMat4,
        transitions: {
          opacity: 200,
          modelMatrix: 200
        }
      },
      onBeforeUpdate: () => timeline.setTime(200),
      onAfterUpdate: () =>
        expect(drawCalls.pop(), 'layer drawn with opacity in transition').toEqual({
          opacity: 1,
          modelMatrix: scale3Mat4
        })
    },
    {
      updateProps: {
        opacity: 0
      },
      onBeforeUpdate: () => timeline.setTime(300),
      onAfterUpdate: () =>
        expect(drawCalls.pop(), 'layer drawn with opacity in transition').toEqual({
          opacity: 0.5,
          modelMatrix: scale2Mat4
        })
    },
    {
      updateProps: {
        opacity: 0
      },
      onBeforeUpdate: () => timeline.setTime(400),
      onAfterUpdate: () =>
        expect(drawCalls.pop(), 'layer drawn with opacity in transition').toEqual({
          opacity: 0,
          modelMatrix: identityMat4
        })
    }
  ];

  testLayer({Layer: TestLayer, timeline, testCases, onError: err => expect(err).toBeFalsy()});
});

test('Layer#builtin instance picking does not allocate instancePickingColors', () => {
  const testCases = [
    {
      props: {
        data: new Array(2).fill(0)
      },
      onAfterUpdate: ({layer}) => {
        const {instancePickingColors} = layer.getAttributeManager().getAttributes();
        expect(instancePickingColors, 'instancePickingColors is not registered').toBeUndefined();
      }
    },
    {
      updateProps: {
        pickable: true
      },
      onAfterUpdate: ({layer}) => {
        const {instancePickingColors} = layer.getAttributeManager().getAttributes();
        expect(instancePickingColors, 'instancePickingColors remains absent').toBeUndefined();
      }
    },
    {
      updateProps: {
        data: new Array(3).fill(0)
      },
      onBeforeUpdate: ({layer}) => {
        layer.disablePickingIndex(1);
        expect(layer.internalState.disabledPickingIndices, 'disabled index is tracked').toEqual([
          1
        ]);
        layer.restorePickingColors();
      },
      onAfterUpdate: ({layer}) => {
        expect(layer.internalState.disabledPickingIndices, 'disabled indices are restored').toEqual(
          []
        );
      }
    }
  ];

  testLayer({Layer: SubLayer2, testCases, onError: err => expect(err).toBeFalsy()});
});

test('Layer#isLoaded', async () => {
  let updateCount = 0;

  await testLayerAsync({
    Layer: SubLayer,
    testCases: [
      {
        props: {
          data: Promise.resolve([])
        },

        onAfterUpdate: ({layer}) => {
          updateCount++;
          if (updateCount === 1) {
            expect(layer.isLoaded, 'first update: layer is not loaded').toBe(false);
          }
          if (updateCount === 2) {
            expect(layer.isLoaded, 'second update: layer is loaded').toBe(true);
          }
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('Layer#updateModules', async () => {
  class LayerWithModel extends Layer {
    initializeState() {}

    updateState(params) {
      super.updateState(params);

      const {props, oldProps} = params;
      if (props.modelId !== oldProps.modelId) {
        this.state.model?.destroy();
        this.setState({model: this._getModel()});
      }
    }

    _getModel() {
      return new Model(this.context.device, {
        shaderAssembler: this.context.shaderAssembler,
        vs: `\
  #version 300 es
  void main() {
    gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  }
        `,
        fs: `\
  #version 300 es
  precision highp float;
  out vec4 fragColor;
  void main(void) {
    fragColor = vec4(1.0);
  }
        `,
        plugins: [pickingPlugin]
      });
    }
  }

  const HALF_BYTE = 128 / 255;
  let callbackLayer: Layer | null = null;

  await testLayerAsync({
    Layer: LayerWithModel,
    testCases: [
      {
        title: 'Default props',

        props: {
          data: null,
          modelId: 0
        },

        onAfterUpdate: ({layer}) => {
          let modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.highlightColor,
            'model highlightColor uniform is populated'
          ).toEqual([0, 0, HALF_BYTE, HALF_BYTE]);
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is disabled'
          ).toBe(false);

          // Simulate mouse hover
          layer.updateAutoHighlight({
            picked: true,
            color: [3, 0, 0]
          });

          modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is disabled (autoHighlight: false)'
          ).toBe(false);
        }
      },
      {
        title: 'Normalized highlights preserve the default color',

        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({layer}) => {
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(picking.highlightColor).toEqual([0, 0, HALF_BYTE, HALF_BYTE]);
        }
      },
      {
        title: 'Normalized highlight constant does not change byte picking IDs',

        updateProps: {highlightColor: [1, 0.5, 0, 0], highlightedObjectIndex: 1},
        onAfterUpdate: ({layer}) => {
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(picking.highlightColor).toEqual([1, 0.5, 0, 0]);
          expect(picking.highlightedObjectColor).toEqual([2, 0, 0]);
          expect(picking.useByteColors).toBe(true);
        }
      },
      {
        title: 'Normalized hover callback supplies opaque alpha',

        updateProps: {
          autoHighlight: true,
          highlightedObjectIndex: null,
          highlightColor: () => [1, 0.5, 0]
        },
        onAfterUpdate: ({layer}) => {
          layer.updateAutoHighlight({picked: true, color: [3, 0, 0], layer});
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(picking.highlightColor).toEqual([1, 0.5, 0, 1]);
          expect(picking.highlightedObjectColor).toEqual([3, 0, 0]);
        }
      },
      {
        title: 'Deck convention changes update a stationary hover',

        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: false});
        },
        onAfterUpdate: ({layer}) => {
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(picking.highlightColor).toEqual([1 / 255, 0.5 / 255, 0, 1]);
          expect(picking.highlightedObjectColor).toEqual([3, 0, 0]);
        }
      },
      {
        title: 'Deck convention changes update a replacement hover callback',

        updateProps: {
          highlightColor: ({layer}) => {
            callbackLayer = layer;
            return [0, 0.5, 1, 0];
          }
        },
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({layer}) => {
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(callbackLayer).toBe(layer);
          expect(picking.highlightColor).toEqual([0, 0.5, 1, 0]);
          expect(picking.highlightedObjectColor).toEqual([3, 0, 0]);
        }
      },
      {
        title: 'Data replacement discards the stale hover',

        updateProps: {
          data: [{}],
          highlightColor: () => {
            throw new Error('stale highlight callback');
          }
        },
        onAfterUpdate: ({layer}) => {
          const {picking} = layer.state.model.shaderInputs.getUniformValues();
          expect(picking.isHighlightActive).toBe(false);
        }
      },
      {
        title: 'only highlightedObjectIndex',

        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: false});
        },
        updateProps: {
          autoHighlight: false,
          highlightColor: [255, 0, 0, 128],
          highlightedObjectIndex: 1
        },

        onAfterUpdate: ({layer}) => {
          let modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.highlightColor,
            'model highlightColor uniform is populated'
          ).toEqual([1, 0, 0, HALF_BYTE]);
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is enabled'
          ).toBe(true);
          expect(
            modelUniforms.picking.highlightedObjectColor,
            'model selectedColor uniform is set from highlightedObjectIndex'
          ).toEqual([2, 0, 0]);

          // Simulate mouse hover
          layer.updateAutoHighlight({
            picked: true,
            color: [3, 0, 0]
          });

          modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is enabled'
          ).toBe(true);
          expect(
            modelUniforms.picking.highlightedObjectColor,
            'model selectedColor uniform is set from highlightedObjectIndex'
          ).toEqual([2, 0, 0]);
        }
      },
      {
        title: 'autoHighlight & highlightedObjectIndex',

        updateProps: {
          autoHighlight: true,
          highlightedObjectIndex: 1
        },

        onAfterUpdate: ({layer}) => {
          let modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is enabled'
          ).toBe(true);
          expect(
            modelUniforms.picking.highlightedObjectColor,
            'model selectedColor uniform is set from highlightedObjectIndex'
          ).toEqual([2, 0, 0]);

          // Simulate mouse hover
          layer.updateAutoHighlight({
            picked: true,
            color: [3, 0, 0]
          });

          modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is enabled'
          ).toBe(true);
          expect(
            modelUniforms.picking.highlightedObjectColor,
            'model selectedColor uniform is set from highlightedObjectIndex'
          ).toEqual([2, 0, 0]);
        }
      },
      {
        title: 'only autoHighlight',

        updateProps: {
          autoHighlight: true,
          highlightedObjectIndex: null
        },

        onAfterUpdate: ({layer}) => {
          let modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is unset (highlightedObjectIndex changed)'
          ).toBe(false);

          // Simulate mouse hover
          layer.updateAutoHighlight({
            picked: true,
            color: [3, 0, 0]
          });

          modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is enabled'
          ).toBe(true);
          expect(
            modelUniforms.picking.highlightedObjectColor,
            'model selectedColor uniform is set from hovered object index'
          ).toEqual([3, 0, 0]);
        }
      },
      {
        title: 'Data replacement clears constant hover highlights',

        updateProps: {
          data: []
        },

        onAfterUpdate: ({layer}) => {
          const modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(modelUniforms.picking.isHighlightActive).toBe(false);
        }
      },
      {
        title: 'Model regeneration',

        updateProps: {
          modelId: 1
        },

        onAfterUpdate: ({layer}) => {
          const modelUniforms = layer.state.model.shaderInputs.getUniformValues();
          expect(
            modelUniforms.picking.highlightColor,
            'model highlightColor uniform is populated'
          ).toEqual([1, 0, 0, HALF_BYTE]);
          expect(
            modelUniforms.picking.isHighlightActive,
            'model selectedColor uniform is disabled (model reset)'
          ).toBe(false);
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('Layer#derivedProps overrides effective props without mutating user props', () => {
  const updates: number[] = [];
  const draws: number[] = [];

  /** Records effective values during updates and draws. */
  class DerivedLayer extends Layer {
    /** Starts with the caller’s opacity. */
    initializeState() {}

    /** Applies or clears the opacity override. */
    setComputedOpacity(opacity: number | null) {
      this._setDerivedProps(opacity === null ? null : {opacity});
    }

    /** Records the value exposed to updateState. */
    updateState() {
      updates.push(this.props.opacity);
    }

    /** Records the rendered opacity. */
    draw() {
      draws.push(this.props.opacity);
    }
  }

  testLayer({
    Layer: DerivedLayer,
    testCases: [
      {
        title: 'use declarative values',
        props: {id: 'derived', data: [], opacity: 0.25},
        onAfterUpdate: ({layer}) => {
          expect(layer.props.opacity).toBe(0.25);
          expect(updates.at(-1)).toBe(0.25);
          expect(draws.at(-1)).toBe(0.25);
        }
      },
      {
        title: 'apply the override',
        updateProps: {},
        onBeforeUpdate: ({layer}) => (layer as DerivedLayer).setComputedOpacity(0.75),
        onAfterUpdate: ({layer}) => {
          expect(layer.props.opacity).toBe(0.25);
          expect(updates.at(-1)).toBe(0.75);
          expect(draws.at(-1)).toBe(0.75);
        }
      },
      {
        title: 'clear the override',
        updateProps: {},
        onBeforeUpdate: ({layer}) => (layer as DerivedLayer).setComputedOpacity(null),
        onAfterUpdate: ({layer}) => {
          expect(layer.props.opacity).toBe(0.25);
          expect(updates.at(-1)).toBe(0.25);
          expect(draws.at(-1)).toBe(0.25);
        }
      }
    ],
    onError: error => {
      throw error;
    }
  });
});

test('Layer#derivedProps numeric values participate in uniform transitions', () => {
  const timeline = new Timeline();
  const draws: number[] = [];
  const onStart = vi.fn();
  const onInterrupt = vi.fn();

  /** Exercises transitions between derived values. */
  class DerivedLayer extends Layer {
    /** Sets the initial opacity before transitions start. */
    initializeState() {
      this.setComputedOpacity(0);
    }

    /** Publishes a new transition target. */
    setComputedOpacity(value: number | null) {
      this._setDerivedProps(value === null ? null : {opacity: value});
    }

    /** Records the interpolated opacity. */
    draw() {
      draws.push(this.props.opacity);
    }
  }

  testLayer({
    Layer: DerivedLayer,
    timeline,
    testCases: [
      {
        title: 'initialize without a transition',
        props: {
          id: 'derived-transition',
          data: [],
          opacity: 0.5,
          transitions: {opacity: {duration: 200, onStart, onInterrupt}}
        },
        onBeforeUpdate: () => timeline.setTime(0),
        onAfterUpdate: () => {
          expect(draws.at(-1)).toBe(0);
          expect(onStart).not.toHaveBeenCalled();
        }
      },
      {
        title: 'start once on replacement',
        updateProps: {},
        onBeforeUpdate: ({layer}) => {
          timeline.setTime(100);
          (layer as DerivedLayer).setComputedOpacity(1);
        },
        onAfterUpdate: () => {
          expect(draws.at(-1)).toBe(0);
          expect(onStart).toHaveBeenCalledOnce();
          expect(onInterrupt).not.toHaveBeenCalled();
        }
      },
      {
        title: 'interpolate halfway',
        updateProps: {},
        onBeforeUpdate: () => timeline.setTime(200),
        onAfterUpdate: () => expect(draws.at(-1)).toBeCloseTo(0.5)
      },
      {
        title: 'reach the target',
        updateProps: {},
        onBeforeUpdate: () => timeline.setTime(300),
        onAfterUpdate: () => expect(draws.at(-1)).toBe(1)
      },
      {
        title: 'clear the override before a caller change',
        updateProps: {},
        onBeforeUpdate: ({layer}) => {
          timeline.setTime(400);
          (layer as DerivedLayer).setComputedOpacity(null);
        },
        onAfterUpdate: () => expect(onStart).toHaveBeenCalledTimes(2)
      },
      {
        title: 'finish the transition to the caller value',
        updateProps: {},
        onBeforeUpdate: () => timeline.setTime(600),
        onAfterUpdate: () => expect(draws.at(-1)).toBe(0.5)
      },
      {
        title: 'apply synchronous onDataLoad once',
        updateProps: {
          data: [1],
          opacity: 0.8,
          onDataLoad: (_data, {layer}) => (layer as DerivedLayer).setComputedOpacity(0.25)
        },
        onAfterUpdate: () => {
          expect(onStart).toHaveBeenCalledTimes(3);
          expect(onInterrupt).not.toHaveBeenCalled();
        }
      }
    ],
    onError: error => {
      throw error;
    }
  });
});

test('derived props published during update survive cleanup and respect caller changes', () => {
  const seen: number[] = [];
  /** Exercises deferred writes during layer updates. */
  class DerivedLayer extends Layer {
    /** Leaves the initial value unchanged. */
    initializeState() {}
    /** Records the current opacity before publishing the next value. */
    updateState() {
      seen.push(this.props.opacity);
      this._setDerivedProps({opacity: 0.75});
    }
  }
  testLayer({
    Layer: DerivedLayer,
    testCases: [
      {
        title: 'publish during update',
        props: {id: 'during-update', data: [], opacity: 0.25},
        onAfterUpdate: ({layer}) => {
          expect(layer.props.opacity).toBe(0.25);
          expect(() => layer.internalState!._setDerivedProps({visible: false})).toThrow(
            'Only numeric props'
          );
          expect(() => layer.internalState!._setDerivedProps({pickable: true})).toThrow(
            'Only numeric props'
          );
        }
      },
      {
        title: 'consume the deferred value',
        updateProps: {},
        onAfterUpdate: ({layer}) => {
          expect(seen.at(-1)).toBe(0.75);
          expect(layer.internalState!.needsUpdate).toBe(false);
          seen.length = 0;
        }
      },
      {
        title: 'refresh a masked input',
        updateProps: {opacity: 0.5},
        onAfterUpdate: ({layer}) => {
          expect(seen).toEqual([0.75]);
          expect(layer.props.opacity).toBe(0.5);
        }
      }
    ],
    onError: error => {
      throw error;
    }
  });
});
