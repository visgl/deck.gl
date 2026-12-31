// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default `\
#version 300 es

#define SHADER_NAME scenegraph-layer-fragment-shader

// Varying
in vec4 vColor;
#ifdef LIGHTING_PBR
  in vec3 pbrViewDirection;
  #ifdef USE_IBL
    flat in mat3 pbrEnvironmentBasis;
  #endif
#endif

out vec4 fragColor;

// pbrMaterial contains all the varying definitions needed
#ifndef LIGHTING_PBR
  #if defined(HAS_UV) && defined(HAS_BASECOLORMAP)
    in vec2 vTEXCOORD_0;
  #endif
#endif

void main(void) {
  #ifdef LIGHTING_PBR
    // Vertex color is part of the material base color and must be applied before lighting.
    #ifdef USE_IBL
      fragColor = pbr_filterColorWithView(vColor, pbrViewDirection, pbrEnvironmentBasis);
    #else
      fragColor = pbr_filterColorWithView(vColor, pbrViewDirection, mat3(1.0));
    #endif
    geometry.uv = pbr_vUV0;
  #else
    #if defined(HAS_UV) && defined(HAS_BASECOLORMAP)
      fragColor = vColor * texture(pbr_baseColorSampler, vTEXCOORD_0);
      geometry.uv = vTEXCOORD_0;
    #else
      fragColor = vColor;
    #endif
    fragColor.a *= pbrMaterial.baseColorFactor.a;
    #ifdef ALPHA_CUTOFF
      pbr_applyAlphaCutoff(fragColor.a);
    #endif
    #if defined(ALPHA_VARIANTS) || defined(ALPHA_CUTOFF)
      if (!pbrMaterial.alphaBlendEnabled) {
        fragColor.a = vColor.a;
      }
    #endif
    #ifdef ALPHA_OPAQUE
      fragColor.a = vColor.a;
    #endif
  #endif

  fragColor.a *= layer.opacity;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;
