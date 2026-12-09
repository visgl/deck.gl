// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {LightingEffect, type Layer} from '@deck.gl/core';
import {phongMaterial, gouraudMaterial, type PhongMaterialProps} from '@luma.gl/shadertools';

/** Shader modules that receive a layer's material settings from LightingEffect. */
const materialModules = {phongMaterial, gouraudMaterial};

test.each(['phongMaterial', 'gouraudMaterial'] as const)(
  'LightingEffect applies material settings to %s',
  moduleName => {
    const lightingEffect = new LightingEffect();
    const layer: {props: {material: boolean | null | PhongMaterialProps}} = {
      props: {material: true}
    };

    /** Resolve the current material settings using luma.gl's uniform defaults. */
    const getUniforms = () => {
      const props = lightingEffect.getShaderModuleProps(layer as unknown as Layer, {});
      return materialModules[moduleName].getUniforms!(props[moduleName]);
    };

    expect(getUniforms().unlit, 'material: true').toBe(false);

    layer.props.material = null;
    expect(getUniforms().unlit, 'material: null').toBe(true);

    layer.props.material = false;
    expect(getUniforms().unlit, 'material: false').toBe(true);

    const customMaterial: PhongMaterialProps = {
      ambient: 0.2,
      diffuse: 0.4,
      shininess: 8,
      specularColor: [10, 20, 30]
    };
    layer.props.material = customMaterial;
    expect(getUniforms()).toMatchObject({...customMaterial, unlit: false});
  }
);
