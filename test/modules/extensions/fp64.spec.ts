// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Fp64Extension} from '@deck.gl/extensions';

import {PathLayer, ScatterplotLayer} from '@deck.gl/layers';
import {device, getLayerUniforms, testLayer} from '@deck.gl/test-utils/vitest';

/** Compiles and links a GLSL program, and returns the info logs of failed steps. */
function getLinkErrors(vs: string, fs: string): string {
  const gl = (device as unknown as {gl: WebGL2RenderingContext}).gl;
  const vertexShader = gl.createShader(gl.VERTEX_SHADER)!;
  const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER)!;
  const program = gl.createProgram()!;
  gl.shaderSource(vertexShader, vs);
  gl.compileShader(vertexShader);
  gl.shaderSource(fragmentShader, fs);
  gl.compileShader(fragmentShader);
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  const errors = gl.getProgramParameter(program, gl.LINK_STATUS)
    ? ''
    : `${gl.getShaderInfoLog(vertexShader)}${gl.getProgramInfoLog(program)}`;
  gl.deleteProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  return errors;
}

test('Fp64Extension', () => {
  const testCases = [
    {
      props: {
        id: 'fp64-test',
        data: [
          {position: [-122.453, 37.782], timestamp: 120, entry: 13567, exit: 4802},
          {position: [-122.454, 37.781], timestamp: 140, entry: 14475, exit: 5493}
        ],
        getPosition: d => d.position
      }
    },
    {
      updateProps: {
        coordinateSystem: 'lnglat',
        extensions: [new Fp64Extension()]
      },
      onAfterUpdate: ({layer}) => {
        const uniforms = getLayerUniforms(layer);
        expect(uniforms.viewProjectionMatrix, 'has fp64 uniforms').toBeTruthy();
        expect(uniforms.viewProjectionMatrix64Low, 'has fp64 uniforms').toBeTruthy();
      }
    }
  ];

  testLayer({Layer: ScatterplotLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('Fp64Extension#PathLayer keeps the fp64 billboard projection', () => {
  if (device.type !== 'webgl') {
    return;
  }
  const checkShaders = ({layer}) => {
    const model = layer.getModels()[0];
    expect(model.vs, 'project64 defines PROJECT64').toMatch(/#define PROJECT64 1/);
    expect(getLinkErrors(model.vs, model.fs)).toBe('');
  };
  const testCases = [
    {
      props: {
        id: 'fp64-path-test',
        data: [
          {
            path: [
              [-122.453, 37.782],
              [-122.454, 37.781],
              [-122.455, 37.783]
            ]
          }
        ],
        getPath: d => d.path,
        coordinateSystem: 'lnglat',
        extensions: [new Fp64Extension()]
      },
      onAfterUpdate: checkShaders
    },
    {
      updateProps: {billboard: true},
      onAfterUpdate: checkShaders
    }
  ];

  testLayer({Layer: PathLayer, testCases, onError: err => expect(err).toBeFalsy()});
});
