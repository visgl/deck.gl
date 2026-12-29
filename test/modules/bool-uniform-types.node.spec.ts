// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {expect, test} from 'vitest';

import project from '@deck.gl/core/shaderlib/project/project';
import {pathUniforms} from '@deck.gl/core/shaderlib/path/path-uniforms';
import shadow from '@deck.gl/core/shaderlib/shadow/shadow';
import collision from '@deck.gl/extensions/collision-filter/shader-module';
import {dataFilter} from '@deck.gl/extensions/data-filter/shader-module';
import {patternShaders} from '@deck.gl/extensions/fill-style/shader-module';
import brushing from '@deck.gl/extensions/brushing/shader-module';
import mask from '@deck.gl/extensions/mask/shader-module';
import {
  dashInjections,
  pathStylePipelineInjections,
  scatterplotDashInjections,
  textBackgroundDashInjections
} from '@deck.gl/extensions/path-style/shaders.glsl';
import {getPathStylePlugin, getSDFDashPlugin} from '@deck.gl/extensions/path-style/shaders.wgsl';
import {tripsUniforms} from '@deck.gl/geo-layers/trips-layer/trips-layer-uniforms';
import {meshUniforms} from '@deck.gl/geo-layers/mesh-layer/mesh-layer-uniforms';
import {textUniforms} from '@deck.gl/layers/text-layer/text-uniforms';
import {textBackgroundUniforms} from '@deck.gl/layers/text-layer/text-background-layer/text-background-layer-uniforms';
import {sdfUniforms} from '@deck.gl/layers/text-layer/multi-icon-layer/sdf-uniforms';
import {columnUniforms} from '@deck.gl/layers/column-layer/column-layer-uniforms';
import {scatterplotUniforms} from '@deck.gl/layers/scatterplot-layer/scatterplot-layer-uniforms';
import {solidPolygonUniforms} from '@deck.gl/layers/solid-polygon-layer/solid-polygon-layer-uniforms';
import {arcUniforms} from '@deck.gl/layers/arc-layer/arc-layer-uniforms';
import {iconUniforms} from '@deck.gl/layers/icon-layer/icon-layer-uniforms';
import {simpleMeshUniforms} from '@deck.gl/mesh-layers/simple-mesh-layer/simple-mesh-layer-uniforms';
import {aggregatorTransformUniforms} from '@deck.gl/aggregation-layers/common/aggregator/gpu-aggregator/aggregation-transform-uniforms';

/** The GLSL source of a shader module or plugin, and the uniform types it declares. */
type Entry = {glsl: string; uniformTypes: Record<string, unknown>};

/** Builds an entry from a shader module's vertex and fragment shaders. */
const moduleEntry = (module: {
  vs?: string;
  fs?: string;
  uniformTypes?: Record<string, unknown>;
}) => ({
  glsl: `${module.vs || ''}\n${module.fs || ''}`,
  uniformTypes: module.uniformTypes || {}
});

/** Builds an entry from a shader plugin's GLSL injections and its module's uniform types. */
const pluginEntry = (plugin: {
  injections?: Record<string, string>;
  module?: {uniformTypes?: object};
}) => ({
  glsl: Object.values(plugin.injections || {}).join('\n'),
  uniformTypes: (plugin.module?.uniformTypes || {}) as Record<string, unknown>
});

/** Every shader module and plugin with a GLSL uniform block, with the uniform types it declares. */
const ENTRIES: Record<string, Entry> = {
  project: moduleEntry(project as any),
  path: moduleEntry(pathUniforms as any),
  shadow: moduleEntry(shadow as any),
  collision: moduleEntry(collision as any),
  dataFilter: {
    glsl: moduleEntry(dataFilter as any).glsl,
    uniformTypes: (dataFilter as any).uniformTypesFromOptions({filterSize: 1, categorySize: 0})
  },
  fillStyle: moduleEntry(patternShaders as any),
  brushing: moduleEntry(brushing as any),
  mask: moduleEntry(mask as any),
  pathStyle: pluginEntry(
    getPathStylePlugin(
      {DASH_ENABLED: true, PATH_STYLE_OFFSET: true, DASH_MODE_PATH: true},
      {...pathStylePipelineInjections, ...dashInjections}
    ) as any
  ),
  scatterplotDash: pluginEntry(getSDFDashPlugin(false, scatterplotDashInjections) as any),
  textBackgroundDash: pluginEntry(getSDFDashPlugin(true, textBackgroundDashInjections) as any),
  trips: moduleEntry(tripsUniforms as any),
  mesh: moduleEntry(meshUniforms as any),
  text: moduleEntry(textUniforms as any),
  textBackground: moduleEntry(textBackgroundUniforms as any),
  sdf: moduleEntry(sdfUniforms as any),
  column: moduleEntry(columnUniforms as any),
  scatterplot: moduleEntry(scatterplotUniforms as any),
  solidPolygon: moduleEntry(solidPolygonUniforms as any),
  arc: moduleEntry(arcUniforms as any),
  icon: moduleEntry(iconUniforms as any),
  simpleMesh: moduleEntry(simpleMeshUniforms as any),
  aggregatorTransform: moduleEntry(aggregatorTransformUniforms as any)
};

/** The uniform type that luma.gl reflects for each GLSL boolean type on WebGL. */
const EXPECTED_TYPES: Record<string, string> = {
  bool: 'i32',
  bvec2: 'vec2<i32>',
  bvec3: 'vec3<i32>',
  bvec4: 'vec4<i32>'
};

/** A boolean field of a GLSL uniform block. */
type BoolField = {name: string; glslType: string};

/** The `bool` and `bvec` fields of each GLSL uniform block in `glsl`, by block name. */
function getBoolFields(glsl: string): Map<string, BoolField[]> {
  const blocks = new Map<string, BoolField[]>();
  for (const [, name, body] of glsl.matchAll(/uniform\s+(\w+)\s*\{([^}]*)\}/g)) {
    const fields = [
      ...body.matchAll(/^\s*(?:(?:highp|mediump|lowp)\s+)?(bool|bvec[234])\s+(\w+)\s*;/gm)
    ].map(match => ({glslType: match[1], name: match[2]}));
    if (fields.length > 0) {
      blocks.set(name, [...(blocks.get(name) || []), ...fields]);
    }
  }
  return blocks;
}

/** All `.ts` files under `dir`, without `node_modules` and `dist`. */
function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === 'node_modules' || name === 'dist' ? [] : listSourceFiles(path);
    }
    return path.endsWith('.ts') ? [path] : [];
  });
}

// luma.gl reflects a GLSL `bool` uniform as `i32` (and `bvecN` as `vecN<i32>`) on WebGL. A
// different type in `uniformTypes` makes the uniform block reflection check fail and log a warning.
test('every GLSL bool uniform is declared as i32 in uniformTypes', () => {
  const mismatches: string[] = [];
  for (const [entryName, {glsl, uniformTypes}] of Object.entries(ENTRIES)) {
    for (const [block, fields] of getBoolFields(glsl)) {
      for (const {name, glslType} of fields) {
        if (uniformTypes[name] !== EXPECTED_TYPES[glslType]) {
          mismatches.push(`${entryName} (${block}).${name}: ${String(uniformTypes[name])}`);
        }
      }
    }
  }
  expect(mismatches).toEqual([]);
});

test('the bool uniform test covers every GLSL uniform block with a bool field', () => {
  const covered = new Set(
    Object.values(ENTRIES).flatMap(({glsl}) => [...getBoolFields(glsl).keys()])
  );
  const modulesDir = resolve(__dirname, '../../modules');
  const missing: string[] = [];
  for (const pkg of readdirSync(modulesDir)) {
    const srcDir = join(modulesDir, pkg, 'src');
    if (!statSync(join(modulesDir, pkg)).isDirectory() || !safeExists(srcDir)) {
      continue;
    }
    for (const file of listSourceFiles(srcDir)) {
      for (const block of getBoolFields(readFileSync(file, 'utf8')).keys()) {
        if (!covered.has(block)) {
          missing.push(`${block} in ${file.slice(modulesDir.length + 1)}`);
        }
      }
    }
  }
  expect(missing, 'Add the module or plugin of each block to ENTRIES').toEqual([]);
});

/** Whether `path` is an existing directory. */
function safeExists(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
