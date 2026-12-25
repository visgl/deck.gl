// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi, afterEach} from 'vitest';
import {
  addRenderPipelineReadyRedraw,
  RENDER_PIPELINE_READY_REDRAW_MS
} from '@deck.gl/core/lib/render-pipeline-ready';

type ReadyProps = {
  _asyncRenderPipelines?: boolean;
  _onRenderPipelineReady?: (pipeline: unknown) => unknown;
  debug?: boolean;
};

afterEach(() => {
  vi.useRealTimers();
});

test('addRenderPipelineReadyRedraw#keeps props without async render pipelines', () => {
  const requestRedraw = vi.fn();
  const props: ReadyProps = {debug: true};
  expect(addRenderPipelineReadyRedraw(props, requestRedraw)).toBe(props);
  const off: ReadyProps = {_asyncRenderPipelines: false};
  expect(addRenderPipelineReadyRedraw(off, requestRedraw)).toBe(off);
});

test('addRenderPipelineReadyRedraw#keeps the callback of the application', () => {
  const requestRedraw = vi.fn();
  const onReady = vi.fn();
  const props: ReadyProps = {_asyncRenderPipelines: true, _onRenderPipelineReady: onReady};
  expect(addRenderPipelineReadyRedraw(props, requestRedraw)).toBe(props);
});

test('addRenderPipelineReadyRedraw#requests one redraw for many ready pipelines', () => {
  vi.useFakeTimers();
  const requestRedraw = vi.fn();
  const props = addRenderPipelineReadyRedraw<ReadyProps>(
    {_asyncRenderPipelines: true, debug: false},
    requestRedraw
  );
  expect(props._asyncRenderPipelines).toBe(true);
  expect(props.debug).toBe(false);
  const onReady = props._onRenderPipelineReady!;

  for (let i = 0; i < 50; i++) {
    onReady({});
  }
  expect(requestRedraw).not.toHaveBeenCalled();
  vi.advanceTimersByTime(RENDER_PIPELINE_READY_REDRAW_MS - 1);
  expect(requestRedraw).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(requestRedraw).toHaveBeenCalledTimes(1);
  expect(requestRedraw).toHaveBeenCalledWith('Render pipeline ready');

  // A pipeline that is ready after the redraw request starts a new interval.
  onReady({});
  onReady({});
  vi.advanceTimersByTime(RENDER_PIPELINE_READY_REDRAW_MS);
  expect(requestRedraw).toHaveBeenCalledTimes(2);

  // No pipeline is ready: no redraw request.
  vi.advanceTimersByTime(10 * RENDER_PIPELINE_READY_REDRAW_MS);
  expect(requestRedraw).toHaveBeenCalledTimes(2);
});
