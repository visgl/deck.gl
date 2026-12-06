// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Times the first render pass of an explicit Deck redraw on a single-viewport benchmark. */
export function createGpuTimer(device) {
  const querySet = device.createQuerySet({type: 'timestamp', count: 2});
  const beginRenderPass = device.beginRenderPass;
  let measuredPass = false;

  return {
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
      return await querySet.readTimestampDuration(0, 1);
    },
    destroy() {
      querySet.destroy();
    }
  };
}
