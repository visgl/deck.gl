// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {MapView, PostProcessEffect, Viewport} from '@deck.gl/core';
import DeckRenderer from '@deck.gl/core/lib/deck-renderer';
import LayerManager from '@deck.gl/core/lib/layer-manager';
import {ScatterplotLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {ssaoEffect, vignetteEffect} from '@luma.gl/engine/effects';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer, Texture} from '@luma.gl/core';
import {WebGLDevice} from '@luma.gl/core/webgl';
import {device} from '@deck.gl/test-utils/vitest';
import type {CanvasContext, Framebuffer} from '@luma.gl/core';
import type {Effect, EffectContext, PostRenderOptions} from '@deck.gl/core/lib/effect';

test('DeckRenderer#post processing renders to the supplied canvas framebuffer', () => {
  const framebuffer = device.createFramebuffer({
    width: 60,
    height: 40,
    colorAttachments: ['rgba8unorm']
  });
  const canvasContext = {
    getCurrentFramebuffer: () => framebuffer,
    getDrawingBufferSize: () => [60, 40],
    cssToDeviceRatio: () => 1
  } as CanvasContext;
  const postRenderTargets: (Framebuffer | null | undefined)[] = [];
  const createEffect = (id: string): Effect => ({
    id,
    props: {},
    setup() {},
    cleanup() {},
    preRender() {},
    postRender({target, swapBuffer}: PostRenderOptions) {
      postRenderTargets.push(target);
      return target || swapBuffer;
    }
  });
  const deckRenderer = new DeckRenderer(device);

  deckRenderer.renderLayers({
    pass: 'screen',
    layers: [],
    viewports: [new Viewport({id: 'canvas-context-view', width: 60, height: 40})],
    views: {},
    onViewportActive: () => {},
    effects: [createEffect('first-effect'), createEffect('last-effect')],
    target: null,
    canvasContext
  });

  expect(postRenderTargets).toEqual([undefined, framebuffer]);

  deckRenderer.finalize();
  framebuffer.destroy();
});

test.skipIf(device.type !== 'webgl')(
  'DeckRenderer resolves WebGL MSAA coverage before post-processing',
  ({skip}) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 24;
    document.body.appendChild(canvas);
    const webgl = new WebGLDevice({
      createCanvasContext: {canvas, useDevicePixels: false},
      webgl: {antialias: true}
    });
    const deckRenderer = new DeckRenderer(webgl);
    const view = new MapView();
    const layerManager = new LayerManager(webgl);
    let hasPartialCoverage = false;
    let expectedSize = 0;
    const effect: Effect = {
      id: 'inspect-resolved-color',
      props: {},
      setup() {},
      cleanup() {},
      preRender() {},
      postRender({inputBuffer, swapBuffer}: PostRenderOptions) {
        expect(inputBuffer.props.samples).toBe(1);
        expect(swapBuffer.props.samples).toBe(1);
        expect(inputBuffer.width).toBe(expectedSize);
        const pixels = webgl.readPixelsToArrayWebGL(inputBuffer, {
          sourceWidth: expectedSize,
          sourceHeight: expectedSize
        });
        expect(pixels.some((value, index) => index % 4 === 3 && value === 255)).toBe(true);
        hasPartialCoverage = pixels.some(
          (value, index) => index % 4 === 3 && value > 0 && value < 255
        );
        return swapBuffer;
      }
    };
    const target = webgl.createFramebuffer({colorAttachments: ['rgba8unorm']});

    try {
      if (!webgl.gl.getContextAttributes()?.antialias) return skip();
      const draw = (size: number, output?: Framebuffer) => {
        expectedSize = size;
        canvas.style.width = canvas.style.height = `${size}px`;
        webgl.canvasContext.setDrawingBufferSize(size, size);
        const viewport = view.makeViewport({
          width: size,
          height: size,
          viewState: {longitude: 0, latitude: 0, zoom: 0}
        });
        layerManager.activateViewport(viewport);
        layerManager.setLayers([
          new SolidPolygonLayer({
            data: [
              {
                polygon: [
                  [-5, -5],
                  [5, -5],
                  [-5, 5]
                ]
              }
            ],
            getPolygon: d => d.polygon,
            getFillColor: [255, 0, 0, 255]
          })
        ]);
        deckRenderer.renderLayers({
          pass: 'screen',
          layers: layerManager.getLayers(),
          viewports: [viewport],
          views: {[view.id]: view},
          onViewportActive: layerManager.activateViewport,
          effects: [effect],
          target: output
        });
      };

      draw(24);
      expect(hasPartialCoverage).toBe(true);
      draw(32);
      expect(hasPartialCoverage).toBe(true);
      draw(32, target);
      expect(hasPartialCoverage).toBe(false);
    } finally {
      target.destroy();
      deckRenderer.finalize();
      layerManager.finalize();
      webgl.destroy();
      canvas.remove();
    }
  }
);

test('DeckRenderer feeds WebGPU scene depth to SSAO and later effects', async ({skip}) => {
  const gpu = await getWebGPUTestDevice();
  if (!gpu) return skip();

  const width = 32;
  const height = 32;
  const view = new MapView({repeat: true});
  const viewport = view.makeViewport({
    width,
    height,
    viewState: {longitude: 179, latitude: 0, zoom: 0}
  });
  expect(viewport.subViewports!.length).toBeGreaterThan(1);
  const texture = gpu.createTexture({
    width,
    height,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = gpu.createFramebuffer({
    width,
    height,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  const canvasContext = {
    getCurrentFramebuffer: () => framebuffer,
    getDrawingBufferSize: () => [width, height],
    cssToDeviceRatio: () => 1
  } as CanvasContext;
  const readback = gpu.createBuffer({
    byteLength: texture.computeMemoryLayout().byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const layerManager = new LayerManager(gpu, {viewport});
  const deckRenderer = new DeckRenderer(gpu);
  const ssao = new PostProcessEffect(ssaoEffect);
  const vignette = new PostProcessEffect(vignetteEffect);
  const visualizeDepth = new PostProcessEffect({
    name: 'visualizeDepth',
    passes: [
      {
        kind: 'sample',
        module: {
          name: 'visualizeDepth',
          bindingLayout: [{name: 'depthTexture', group: 0}],
          uniformTypes: {nearPlane: 'f32', farPlane: 'f32'},
          source: `
struct visualizeDepthUniforms {
  nearPlane: f32,
  farPlane: f32,
}
@group(0) @binding(auto) var<uniform> visualizeDepth: visualizeDepthUniforms;
@group(0) @binding(auto) var depthTexture: texture_depth_2d;
fn visualizeDepth_sampleColor(source: texture_2d<f32>, sourceSampler: sampler, size: vec2f, uv: vec2f) -> vec4f {
  let pixel = vec2i(uv * vec2f(textureDimensions(depthTexture)));
  let occupied = select(0.0, 1.0, textureLoad(depthTexture, pixel, 0) < 1.0);
  let cameraValid = select(0.0, 1.0, visualizeDepth.nearPlane > 0.0 && visualizeDepth.farPlane > visualizeDepth.nearPlane);
  return vec4f(occupied, cameraValid, 0.0, 1.0);
}
`
        }
      }
    ]
  });

  try {
    layerManager.setLayers([
      new ScatterplotLayer({
        data: [{position: [179, 0]}],
        getPosition: d => d.position,
        getFillColor: [255, 0, 0, 255],
        radiusMinPixels: 5
      })
    ]);
    ssao.setup({device: gpu} as EffectContext);
    vignette.setup({device: gpu} as EffectContext);
    visualizeDepth.setup({device: gpu} as EffectContext);

    const draw = async (effects: PostProcessEffect[]) => {
      deckRenderer.renderLayers({
        pass: 'screen',
        layers: layerManager.getLayers(),
        viewports: [viewport],
        views: {[view.id]: view},
        onViewportActive: layerManager.activateViewport,
        effects,
        canvasContext
      });
      texture.readBuffer({}, readback);
      return await readback.readAsync();
    };

    const center = Math.floor(height / 2) * texture.computeMemoryLayout().bytesPerRow + width * 2;
    expect((await draw([ssao]))[center]).toBeGreaterThan(0);
    const pixels = await draw([ssao, vignette, visualizeDepth]);
    expect(pixels[center]).toBe(255);
    expect(pixels[center + 1]).toBe(255);
    expect(pixels[0]).toBe(0);
  } finally {
    ssao.cleanup();
    vignette.cleanup();
    visualizeDepth.cleanup();
    deckRenderer.finalize();
    layerManager.finalize();
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
  }
});
