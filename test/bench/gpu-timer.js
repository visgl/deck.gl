// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

const QUERY_TIMEOUT = 5000;

/** Times explicit Deck redraws after the benchmark has stopped its animation loop. */
export function createGpuTimer(device) {
  const querySet = device.createQuerySet({type: 'timestamp', count: 256});
  const encoder = device.commandEncoder;
  device.commandEncoder = device.createCommandEncoder({
    id: encoder.props.id,
    timeProfilingQuerySet: querySet
  });
  encoder.destroy();

  return {
    async measure(draw) {
      device.commandEncoder._gpuTimeMs = undefined;
      draw();
      const start = performance.now();
      while (performance.now() - start < QUERY_TIMEOUT) {
        const time = device.commandEncoder._gpuTimeMs;
        if (Number.isFinite(time)) {
          return time;
        }
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      throw new Error('Timed out waiting for a GPU timestamp query.');
    },
    destroy() {
      const activeEncoder = device.commandEncoder;
      device.commandEncoder = device.createCommandEncoder({id: activeEncoder.props.id});
      activeEncoder.destroy();
      querySet.destroy();
    }
  };
}
