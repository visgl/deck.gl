// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Maximum time to wait for one benchmark query result in milliseconds. */
const QUERY_TIMEOUT_MS = 5000;

/** Times the first render pass of an explicit Deck redraw on a single-viewport benchmark. */
export function createGpuTimer(device) {
  const querySet = device.createQuerySet({type: 'timestamp', count: 2});
  const beginRenderPass = device.beginRenderPass;
  let measuredPass = false;

  return {
    /** Resolves the first pass duration in milliseconds, or rejects after the query timeout. */
    async measure(draw) {
      measuredPass = false;
      device.beginRenderPass = props => {
        if (measuredPass) {
          return beginRenderPass.call(device, props);
        }
        measuredPass = true;
        return beginRenderPass.call(device, {
          ...props,
          timestampQuerySet: querySet,
          beginTimestampIndex: 0,
          endTimestampIndex: 1
        });
      };
      try {
        draw();
      } finally {
        device.beginRenderPass = beginRenderPass;
      }
      if (!measuredPass) {
        throw new Error('Deck did not open a render pass for the benchmark frame.');
      }
      let timeout;
      try {
        const deadline = new Promise((_, reject) => {
          timeout = setTimeout(() => {
            reject(new Error('Timed out waiting for a GPU timestamp query.'));
          }, QUERY_TIMEOUT_MS);
        });
        return await Promise.race([querySet.readTimestampDuration(0, 1), deadline]);
      } finally {
        clearTimeout(timeout);
      }
    },
    /** Releases the timestamp query set owned by this timer. */
    destroy() {
      querySet.destroy();
    }
  };
}
