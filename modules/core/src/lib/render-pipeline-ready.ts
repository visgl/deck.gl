// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Shortest time between two redraws that ready render pipelines request. */
export const RENDER_PIPELINE_READY_REDRAW_MS = 100;

/**
 * Adds a coalesced redraw request to device props that enable the experimental luma.gl
 * `_asyncRenderPipelines` prop.
 *
 * luma.gl calls `_onRenderPipelineReady` once for each render pipeline that it compiles in the
 * background. A model skips its draws until its pipeline is ready, so a redraw is necessary. A
 * redraw for each callback can make hundreds of full draws. This callback requests at most one
 * redraw each `RENDER_PIPELINE_READY_REDRAW_MS`, at the end of that time.
 *
 * The props do not change if `_asyncRenderPipelines` is off, or if the application supplies its
 * own `_onRenderPipelineReady`.
 */
export function addRenderPipelineReadyRedraw<PropsT extends object>(
  deviceProps: PropsT,
  requestRedraw: (reason: string) => void
): PropsT {
  const props = deviceProps as Record<string, unknown>;
  if (!props._asyncRenderPipelines || props._onRenderPipelineReady) {
    return deviceProps;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const onRenderPipelineReady = () => {
    if (timer === null) {
      timer = setTimeout(() => {
        timer = null;
        requestRedraw('Render pipeline ready');
      }, RENDER_PIPELINE_READY_REDRAW_MS);
    }
  };
  return {...deviceProps, _onRenderPipelineReady: onRenderPipelineReady};
}
