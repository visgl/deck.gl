// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable no-invalid-this */

import type {Device, Texture, Framebuffer} from '@luma.gl/core';
import {Deck, _getDeviceProps} from '@deck.gl/core';
import {Model, Geometry} from '@luma.gl/engine';
import {webgl2Adapter, WebGLDevice, withDeviceParameters} from '@luma.gl/core/webgl';

interface Renderer {
  redraw: () => void;
}

/** The style of an ArcGIS canvas that Decks overwrite, saved by its first Deck and put back by its last. */
type SavedCanvasStyle = {
  /** The canvas's `style.width` before its first Deck was made. */
  width: string;
  /** The canvas's `style.height` before its first Deck was made. */
  height: string;
  /** The canvas's `style.position` before its first Deck was made. */
  position: string;
  /** How many Decks draw into the canvas, such as one per `DeckLayer` in a `MapView`. */
  deckCount: number;
};

/** The saved style of each ArcGIS canvas that a Deck draws into. */
const SAVED_CANVAS_STYLES = new WeakMap<HTMLCanvasElement, SavedCanvasStyle>();

/** Saves the canvas style before its first Deck writes to it, and counts the Decks that share it. */
function saveCanvasStyle(canvas: HTMLCanvasElement): void {
  const savedStyle = SAVED_CANVAS_STYLES.get(canvas);
  if (savedStyle) {
    savedStyle.deckCount++;
    return;
  }
  const {width, height, position} = canvas.style;
  SAVED_CANVAS_STYLES.set(canvas, {width, height, position, deckCount: 1});
}

/** Puts back the saved canvas style once the last Deck that draws into the canvas is finalized. */
function restoreCanvasStyle(canvas: HTMLCanvasElement): void {
  const savedStyle = SAVED_CANVAS_STYLES.get(canvas);
  if (!savedStyle) {
    return;
  }
  savedStyle.deckCount--;
  if (savedStyle.deckCount === 0) {
    canvas.style.width = savedStyle.width;
    canvas.style.height = savedStyle.height;
    canvas.style.position = savedStyle.position;
    SAVED_CANVAS_STYLES.delete(canvas);
  }
}

export type RenderResources = {
  deck: Deck;
  texture: Texture;
  model: Model;
  fbo: Framebuffer;
  /** The ArcGIS canvas whose style is put back on teardown, or `null` for a canvas without a style. */
  canvas: HTMLCanvasElement | null;
};

async function createDeckInstance(gl: WebGL2RenderingContext): Promise<{
  deckInstance: Deck;
  device: Device;
}> {
  return new Promise(resolve => {
    const deckInstance = new Deck({
      // Input is handled by the ArcGIS API for JavaScript.
      controller: false,

      // We use the same WebGL context as the ArcGIS API for JavaScript.
      device: webgl2Adapter.attach(gl, _getDeviceProps()),

      // We need depth testing in general; we don't know what layers might be added to the deck.
      parameters: {
        depthCompare: 'less-equal'
      },

      // To disable canvas resizing, since the FBO is owned by the ArcGIS API for JavaScript.
      width: null,
      height: null,

      onDeviceInitialized: (device: Device) => {
        resolve({deckInstance, device});
      }
    });
  });
}

export async function initializeResources(
  this: Renderer,
  gl: WebGL2RenderingContext
): Promise<RenderResources> {
  const {deckInstance, device} = await createDeckInstance(gl);
  let texture: Texture | null = null;
  let model: Model | null = null;
  let fbo: Framebuffer | null = null;
  try {
    texture = device.createTexture({
      format: 'rgba8unorm',
      width: 1,
      height: 1,
      sampler: {
        minFilter: 'linear',
        magFilter: 'linear',
        addressModeU: 'clamp-to-edge',
        addressModeV: 'clamp-to-edge'
      }
    });

    model = new Model(device, {
      vs: `\
#version 300 es
in vec2 pos;
out vec2 v_texcoord;
void main(void) {
    gl_Position = vec4(pos, 0.0, 1.0);
    v_texcoord = (pos + 1.0) / 2.0;
}
    `,
      fs: `\
#version 300 es
precision mediump float;
uniform sampler2D deckglTexture;
in vec2 v_texcoord;
out vec4 fragColor;

void main(void) {
    vec4 imageColor = texture(deckglTexture, v_texcoord);
    // FBO stores premultiplied RGBA (rgb already multiplied by alpha).
    // The composite blend (ONE, ONE_MINUS_SRC_ALPHA) handles premultiplied
    // input correctly; multiplying again here would darken overlays.
    fragColor = imageColor;
}
    `,
      bindings: {
        deckglTexture: texture
      },
      parameters: {
        depthWriteEnabled: false,
        depthCompare: 'always',
        blend: true,
        blendColorSrcFactor: 'one',
        blendColorDstFactor: 'one-minus-src-alpha',
        blendAlphaSrcFactor: 'one',
        blendAlphaDstFactor: 'one-minus-src-alpha',
        blendColorOperation: 'add',
        blendAlphaOperation: 'add'
      },
      geometry: new Geometry({
        topology: 'triangle-strip',
        attributes: {
          pos: {size: 2, value: new Int8Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, 1, 1, -1])}
        }
      }),
      vertexCount: 6,
      disableWarnings: true
    });

    fbo = device.createFramebuffer({
      id: 'deckfbo',
      width: 1,
      height: 1,
      colorAttachments: [texture],
      depthStencilAttachment: 'depth16unorm'
    });

    deckInstance.setProps({
      // This deck renders into an auxiliary framebuffer.
      _framebuffer: fbo,

      _customRender: redrawReason => {
        if (redrawReason === 'arcgis') {
          // ArcGIS renders with alphaSrc=ZERO (preserves destination alpha for its
          // own compositing pipeline). Without resetting this, deck layers inherit
          // that blend state and write alpha=0 into the FBO, making the composite
          // shader output (0,0,0,0) everywhere. Reset to standard premultiplied-alpha
          // blend so the FBO stores correct RGBA for the composite pass.
          // ArcGIS also calls render nodes with depth writes off. WebGL's clear respects the
          // depth write mask, so the FBO's depth would never be cleared and each frame would be
          // depth-tested against the last one. Enable depth writes for the clear and the layers.
          withDeviceParameters(
            device,
            {
              depthWriteEnabled: true,
              blendColorOperation: 'add',
              blendColorSrcFactor: 'one',
              blendColorDstFactor: 'one-minus-src-alpha',
              blendAlphaOperation: 'add',
              blendAlphaSrcFactor: 'one',
              blendAlphaDstFactor: 'one-minus-src-alpha'
            },
            () => deckInstance._drawLayers(redrawReason)
          );
        } else {
          this.redraw();
        }
      }
    });

    // The Deck writes its size into the style of the canvas it draws into, which is the ArcGIS
    // canvas. Save the style before the Deck's first frame, so teardown can give ArcGIS back a canvas
    // that follows its container. Save it last, so a failure above leaves no Deck counted.
    const canvas = 'style' in gl.canvas ? gl.canvas : null;
    if (canvas) {
      saveCanvasStyle(canvas);
    }

    return {deck: deckInstance, texture, fbo, model, canvas};
  } catch (error) {
    // Free what this call made, so a failed setup leaves no Deck running.
    model?.destroy();
    fbo?.destroy();
    texture?.destroy();
    deckInstance.finalize();
    throw error;
  }
}

export function render(
  resources: RenderResources,
  viewport: {
    width: number;
    height: number;
    longitude: number;
    latitude: number;
    zoom: number;
    altitude?: number;
    pitch: number;
    bearing: number;
    views?: unknown;
    viewState?: unknown;
  }
) {
  const {model, deck, fbo} = resources;
  const device = model.device;
  if (device instanceof WebGLDevice) {
    // @ts-ignore device.getParametersWebGL should return `any` not `void`?
    const rawScreenFbo: WebGLFramebuffer | null = device.getParametersWebGL(
      device.gl.FRAMEBUFFER_BINDING
    );
    const {width, height, views, viewState, ...defaultViewState} = viewport;

    /* global window */
    const dpr = window.devicePixelRatio;
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);

    fbo.resize({width: pixelWidth, height: pixelHeight});

    // luma's Framebuffer.resize() clones and destroys the color attachment texture when
    // dimensions change, leaving the cached texture reference and the model sampler binding
    // pointing at a destroyed GPU handle. Re-sync if the attachment was replaced.
    const currentTexture =
      (fbo.colorAttachments[0] as any).texture ?? (fbo.colorAttachments[0] as unknown as Texture);
    if (currentTexture !== resources.texture) {
      resources.texture = currentTexture;
      (model as any).setBindings({deckglTexture: currentTexture});
    }

    // Pass CSS pixel dimensions — deck handles DPR internally. Passing physical
    // pixels would double-apply DPR and project layer geometry off-screen.
    // Without width/height, deck's viewport aspect diverges from ArcGIS's,
    // causing the overlay to drift off the ground plane under tilt/rotation.
    const deckProps: any = {
      width,
      height,
      viewState: viewState || defaultViewState
    };
    if (views) {
      deckProps.views = views;
    }
    deck.setProps(deckProps);
    // redraw deck immediately into deckFbo
    deck.redraw('arcgis');

    // luma's WEBGLRenderPass duck-types the framebuffer prop, reading `.handle`, `.width`,
    // `.height`, and `.colorAttachments`. A raw WebGLFramebuffer has none of those, which
    // breaks viewport auto-setup and draw-buffer selection. Build a minimal adapter that
    // luma's state tracker accepts; `'handle' in obj` is true, so the raw FBO is bound.
    const screenFboAdapter = {
      handle: rawScreenFbo,
      width: pixelWidth,
      height: pixelHeight,
      colorAttachments: [null],
      /** ArcGIS owns the render target and resolves its multisample buffers. */
      resolveMultisampleColors() {}
    };

    // The render pass selects draw buffers for the currently bound framebuffer.
    device.withParametersWebGL({framebuffer: screenFboAdapter}, () => {
      const textureToScreenPass = device.beginRenderPass({
        framebuffer: screenFboAdapter as unknown as Framebuffer,
        parameters: {viewport: [0, 0, pixelWidth, pixelHeight]},
        clearColor: false,
        clearDepth: false
      });
      try {
        model.draw(textureToScreenPass);
      } finally {
        textureToScreenPass.end();
      }
    });
  }
}

export function finalizeResources(resources: RenderResources) {
  resources.deck.finalize();
  resources.model.destroy();
  resources.fbo.destroy();
  resources.texture.destroy();
  if (resources.canvas) {
    restoreCanvasStyle(resources.canvas);
  }
}
