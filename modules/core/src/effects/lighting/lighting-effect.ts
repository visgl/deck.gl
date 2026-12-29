// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  ShadowMapRenderer,
  type ShadowCamera,
  type ShadowShaderProps
} from '@luma.gl/engine/lighting';
import {Matrix4} from '@math.gl/core/matrix';
import {AmbientLight, DEFAULT_AMBIENT_LIGHT_COLOR} from './ambient-light';
import {DirectionalLight, DEFAULT_DIRECTIONAL_LIGHT_COLOR} from './directional-light';
import {PointLight, DEFAULT_POINT_LIGHT_COLOR} from './point-light';
import {
  CascadeCasterPass,
  getCommonSpace,
  getShadowCamera,
  getShadowNormalBias
} from './shadow-caster-pass';
import {shadowMapPlugin} from '../../shaderlib/shadow/shadow-map';
import log from '../../utils/log';

import {normalizeByteColor3} from '@luma.gl/shaders';
import type {Light, LightingProps} from '@luma.gl/shaders';
import type Layer from '../../lib/layer';
import type {Effect, EffectContext, PreRenderOptions} from '../../lib/effect';
import type Viewport from '../../viewports/viewport';

/** Ambient light used when no light is supplied. */
const DEFAULT_AMBIENT_LIGHT_PROPS = {
  intensity: 1.0
};
/** Directional lights used when no light is supplied. */
const DEFAULT_DIRECTIONAL_LIGHT_PROPS = [
  {
    intensity: 1.0,
    direction: [-1, 3, -1] as [number, number, number]
  },
  {
    intensity: 0.9,
    direction: [1, -8, -2.5] as [number, number, number]
  }
];
/** Default shadow tint as normalized RGBA. */
const DEFAULT_SHADOW_COLOR = [0, 0, 0, 200 / 255] as [number, number, number, number];
/** Most directional lights `ShadowMapRenderer` can render shadow maps for. */
const MAX_SHADOW_CASTING_LIGHTS = 4;

/** Shadow quality presets, from cheapest to most detailed. */
export type ShadowQuality = 'low' | 'balanced' | 'cinematic';

/** Lights of a `LightingEffect`, keyed by any name. */
export type LightingEffectProps = Record<string, PointLight | DirectionalLight | AmbientLight>;

/** Shadow maps rendered for the current frame, and the camera they were fitted to. */
type ShadowFrame = {
  /** Props for luma.gl's `shadow` module. */
  shadow: ShadowShaderProps;
  /** Camera the cascades were fitted to. */
  camera: ShadowCamera;
  /** Viewport the shadow positions are centered on. */
  viewport: Viewport;
};

/**
 * Whether layers drawn in `pass` show shadows: the screen pass, and terrain covers, whose color
 * is draped onto the terrain.
 */
function isShadowReceivingPass(pass: string): boolean {
  return (
    pass === 'screen' ||
    (pass.startsWith('terrain-cover-') && !pass.startsWith('terrain-cover-picking-'))
  );
}

/** Manages ambient, point and directional lights, and the shadows of directional lights. */
export default class LightingEffect implements Effect {
  id = 'lighting-effect';
  props!: LightingEffectProps;
  /** Shadow tint supplied as normalized RGBA in either Deck color mode. */
  shadowColor: [number, number, number, number] = DEFAULT_SHADOW_COLOR;
  /** Resolution and softness of the shadows of all lights. Lower quality draws faster. */
  shadowQuality: ShadowQuality = 'balanced';
  /** Effect context, set while the effect is attached to a Deck. */
  context?: EffectContext;

  /** Whether any directional light casts shadows. */
  private shadow: boolean = false;
  private ambientLight?: AmbientLight;
  private directionalLights: DirectionalLight[] = [];
  private pointLights: PointLight[] = [];
  /** Renders the shadow maps of the casting lights. */
  private shadowRenderer?: ShadowMapRenderer;
  /** Renders no lights. Supplies neutral shadow bindings for passes without shadow maps. */
  private emptyShadowRenderer?: ShadowMapRenderer;
  /** Neutral `shadow` module props from {@link emptyShadowRenderer}. */
  private emptyShadowProps?: ShadowShaderProps;
  /** Draws casters into each shadow map view. */
  private casterPass?: CascadeCasterPass;
  /** Shadow maps of the current frame, if any were rendered. */
  private shadowFrame?: ShadowFrame;

  constructor(props: LightingEffectProps = {}) {
    this.setProps(props);
  }

  /** Shadow receivers must be neutral in picking, so the effect joins picking while it casts. */
  get useInPicking(): boolean {
    return this.shadow;
  }

  setup(context: EffectContext) {
    this.context = context;
    const {device, deck} = context;

    if (this.shadow && !this.shadowRenderer) {
      this.shadowRenderer = new ShadowMapRenderer(device, {
        quality: this.shadowQuality,
        directionalLightCapacity: this._getCastingLights().length,
        spotLightCapacity: 0,
        pointLightCapacity: 0,
        spotMapSize: 1,
        pointMapSize: 1
      });
      this.emptyShadowRenderer = new ShadowMapRenderer(device, {
        directionalMapSize: 1,
        directionalLightCapacity: 0,
        spotLightCapacity: 0,
        pointLightCapacity: 0,
        spotMapSize: 1,
        pointMapSize: 1
      });
      this.emptyShadowProps = this.emptyShadowRenderer.render({
        camera: {viewMatrix: new Matrix4(), projectionMatrix: new Matrix4(), near: 0.1, far: 1},
        drawShadowCasters: () => {}
      });
      this.casterPass = new CascadeCasterPass(device);
      deck._addDefaultShaderPlugin(shadowMapPlugin);
    }
  }

  setProps(props: LightingEffectProps) {
    this.ambientLight = undefined;
    this.directionalLights = [];
    this.pointLights = [];

    for (const key in props) {
      const lightSource = props[key];

      switch (lightSource.type) {
        case 'ambient':
          this.ambientLight = lightSource;
          break;

        case 'directional':
          this.directionalLights.push(lightSource);
          break;

        case 'point':
          this.pointLights.push(lightSource);
          break;
        default:
      }
    }
    this._applyDefaultLights();

    this.shadow = this.directionalLights.some(light => light.castShadows);
    this.shadowFrame = undefined;
    if (this.context) {
      if (!this.shadow) {
        // Release shadow resources and the shadow module. Otherwise layers keep the module
        // without shadow map bindings and skip drawing.
        this.cleanup(this.context);
      }
      // Create resources if necessary
      this.setup(this.context);
    }
    this.props = props;
  }

  preRender(options: PreRenderOptions) {
    if (!this.shadow && this.context && this.directionalLights.some(light => light.castShadows)) {
      // A light started casting without `setProps`. Adding the shader plugin rebuilds layers on
      // the next update, which also redraws. This frame's layers cannot cast or receive yet.
      this.shadow = true;
      this.setup(this.context);
      return;
    }
    if (!this.shadow || options.isPicking || !this.shadowRenderer) return;
    this.shadowFrame = undefined;

    // Like the legacy shadow path, the shadow camera follows the first viewport. Receivers in
    // other views sample the same maps and are fully lit outside them.
    const viewport = options.viewports[0];
    if (!viewport) return;
    const camera = getShadowCamera(viewport);
    if (!camera) return;

    const {device} = this.shadowRenderer;
    const castingLights = this._getCastingLights();
    // Lights can start or stop casting, and quality can change, without `setProps`. The renderer
    // rebuilds its maps only when the count or map size changes. Shadow resources stay after the
    // last light stops, since this frame's layers still bind them; `setProps` releases them.
    this.shadowRenderer.setProps({
      directionalLightCapacity: castingLights.length,
      quality: this.shadowQuality
    });
    const normalBias = getShadowNormalBias(viewport);
    const directionalLights = castingLights.map(light => {
      // Shadow lights point from the light toward the scene.
      const [x, y, z] = light.getProjectedDirection(viewport);
      return {
        direction: [-x, -y, -z] as [number, number, number],
        normalBias,
        // Shadows reach the camera far plane, which Deck places just past the ground in
        // top-down views. A fade before it would remove most ground shadows.
        farFadeFraction: 0
      };
    });
    const shadowProps = this.shadowRenderer.render({
      camera,
      directionalLights,
      drawShadowCasters: view => {
        this.casterPass!.draw(view, viewport, options, this.emptyShadowProps!);
        // Submit before the next cascade updates the same layer uniform buffers.
        // The renderer also ends the pass, which is safe after it has ended here.
        view.renderPass.end();
        device.submit();
      }
    });
    this.casterPass!.resetCasterState(this.emptyShadowProps!);
    this.shadowFrame = {shadow: shadowProps, camera, viewport};
  }

  getShaderModuleProps(
    layer: Layer,
    otherShaderModuleProps: Record<string, any>,
    pass: string = 'screen'
  ) {
    const shadowProps = this.shadow ? this._getShadowModuleProps(pass) : {};
    if (pass.startsWith('picking')) {
      // Lighting does not take part in picking. Only neutralize the shadow receivers.
      return shadowProps;
    }

    const lightingProps: LightingProps = {
      enabled: true,
      useByteColors: false,
      lights: this._getLights(layer)
    };
    // @ts-expect-error material is not a Layer prop
    const material = layer.props.material;
    // luma.gl uses lit defaults unless the material explicitly sets unlit.
    const materialProps = material === false || material === null ? {unlit: true} : material;

    return {
      ...shadowProps,
      lighting: lightingProps,
      phongMaterial: materialProps,
      gouraudMaterial: materialProps
    };
  }

  cleanup(context: EffectContext): void {
    if (this.shadowRenderer) {
      this.shadowRenderer.destroy();
      this.emptyShadowRenderer?.destroy();
      context.deck._removeDefaultShaderPlugin(shadowMapPlugin);
    }
    this.shadowRenderer = undefined;
    this.emptyShadowRenderer = undefined;
    this.emptyShadowProps = undefined;
    this.casterPass = undefined;
    this.shadowFrame = undefined;
  }

  /**
   * Returns shadow module props: this frame's maps in passes whose color is shown, and neutral
   * maps in picking, mask and collision passes.
   */
  private _getShadowModuleProps(pass: string) {
    const frame = isShadowReceivingPass(pass) ? this.shadowFrame : undefined;
    return {
      shadow: frame?.shadow ?? this.emptyShadowProps,
      deckShadowMap: {
        caster: 0,
        viewMatrix: frame?.camera.viewMatrix,
        color: this.shadowColor,
        ...getCommonSpace(frame?.viewport)
      }
    };
  }

  /** Returns the directional lights that cast shadows, in the order they were supplied. */
  private _getCastingLights(): DirectionalLight[] {
    const castingLights = this.directionalLights.filter(light => light.castShadows);
    if (castingLights.length > MAX_SHADOW_CASTING_LIGHTS) {
      log.warn(`LightingEffect: only ${MAX_SHADOW_CASTING_LIGHTS} lights can cast shadows`)();
      castingLights.length = MAX_SHADOW_CASTING_LIGHTS;
    }
    return castingLights;
  }

  private _applyDefaultLights(): void {
    const {ambientLight, pointLights, directionalLights} = this;
    if (!ambientLight && pointLights.length === 0 && directionalLights.length === 0) {
      this.ambientLight = new AmbientLight(DEFAULT_AMBIENT_LIGHT_PROPS);
      this.directionalLights.push(
        new DirectionalLight(DEFAULT_DIRECTIONAL_LIGHT_PROPS[0]),
        new DirectionalLight(DEFAULT_DIRECTIONAL_LIGHT_PROPS[1])
      );
    }
  }

  private _getLights(layer: Layer): Light[] {
    const lights: Light[] = [];

    if (this.ambientLight) {
      lights.push(this.ambientLight);
    }

    for (const pointLight of this.pointLights) {
      lights.push(pointLight.getProjectedLight({layer}));
    }

    for (const directionalLight of this.directionalLights) {
      lights.push(directionalLight.getProjectedLight({layer}));
    }

    /** Whether application-supplied light colors already use normalized channels. */
    const normalized = layer.context?.normalizedColors;
    return lights.map(light => ({
      ...light,
      color:
        normalized &&
        Array.isArray(light.color) &&
        light.color !== DEFAULT_AMBIENT_LIGHT_COLOR &&
        light.color !== DEFAULT_DIRECTIONAL_LIGHT_COLOR &&
        light.color !== DEFAULT_POINT_LIGHT_COLOR
          ? light.color
          : normalizeByteColor3(light.color)
    }));
  }
}
