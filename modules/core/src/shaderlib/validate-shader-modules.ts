// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ShaderModule} from '@luma.gl/shaders';

/** Rejects legacy injections on shader modules and their dependencies. */
export function validateShaderModuleInjections(modules: readonly ShaderModule[] = []): void {
  const shaderModules = new Set(modules);
  let moduleNames: Set<string> | undefined;
  // Set iteration also visits dependencies added during the loop.
  for (const shaderModule of shaderModules) {
    if ((shaderModule as {inject?: unknown}).inject !== undefined) {
      (moduleNames ??= new Set()).add(shaderModule.name);
    }
    if (shaderModule.dependencies) {
      for (const dependency of shaderModule.dependencies) {
        shaderModules.add(dependency);
      }
    }
  }
  if (moduleNames) {
    const modulesWithInjections = Array.from(moduleNames, name => `"${name}"`).join(', ');
    const moduleLabel = moduleNames.size === 1 ? 'module' : 'modules';
    throw new Error(
      `Move injections from the removed "inject" field on shader ${moduleLabel} ${modulesWithInjections} to ShaderPlugin descriptors (see the deck.gl v10 upgrade guide, "Shader injections").`
    );
  }
}
