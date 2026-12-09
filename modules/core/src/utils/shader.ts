// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ShaderInjection} from '@luma.gl/shaders';

/** Named shader sources with optional ordering on each entry. */
type InjectionMap = Record<string, string | {injection: string; order: number}>;
/** The descriptor injection forms accepted by the luma.gl assembler. */
type Injections = InjectionMap | ShaderInjection[];

// Merge two luma.gl shader descriptors
export function mergeShaders(target, source) {
  if (!source) {
    return target;
  }
  const result = {...target, ...source};

  if ('defines' in source) {
    result.defines = {...target.defines, ...source.defines};
  }
  if ('modules' in source) {
    result.modules = (target.modules || []).concat(source.modules);

    // Hack: prject32 and project64 cannot co-exist
    if (source.modules.some(module => module.name === 'project64')) {
      const index = result.modules.findIndex(module => module.name === 'project32');
      if (index >= 0) {
        result.modules.splice(index, 1);
      }
    }
  }
  if ('plugins' in source) {
    result.plugins = [...new Set([...(target.plugins || []), ...(source.plugins || [])])];
  }
  if (target.inject && 'inject' in source) {
    result.inject = source.inject ? mergeInjections(target.inject, source.inject) : target.inject;
  }
  return result;
}

/** Keep string-map merges intact and use luma.gl's ordered entries for structured injections. */
function mergeInjections(target: Injections, source: Injections): Injections {
  if (Array.isArray(target) || Array.isArray(source)) {
    return [...toInjectionList(target), ...toInjectionList(source)];
  }
  const merged = {...target};
  for (const [key, value] of Object.entries(source)) {
    const previous = merged[key];
    if (previous === undefined) {
      merged[key] = value;
    } else if (typeof previous === 'string' && typeof value === 'string') {
      merged[key] = previous + value;
    } else {
      return [...toInjectionList(target), ...toInjectionList(source)];
    }
  }
  return merged;
}

/** Convert named descriptor injections to luma.gl's native ordered form. */
function toInjectionList(injections: Injections): ShaderInjection[] {
  if (Array.isArray(injections)) {
    return injections;
  }
  return Object.entries(injections).map(([key, value]) => {
    const match = /^(vs|fs):(#(?:decl|main-start|main-end)|[A-Za-z_][A-Za-z0-9_]*)$/.exec(key);
    if (!match) {
      throw new Error(
        `Cannot merge ordered shader injections with "${key}". Use named ShaderPlugin targets.`
      );
    }
    const code = typeof value === 'string' ? value : value?.injection;
    if (typeof code !== 'string') {
      throw new Error(`Invalid shader injection at "${key}". Use shader source text.`);
    }
    return {
      stage: match[1] === 'vs' ? 'vertex' : 'fragment',
      target: match[2],
      glsl: code,
      wgsl: code,
      order: typeof value === 'string' ? 0 : value.order
    };
  });
}
