// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import OnDemandFrameProvider from '../../../../modules/core/src/lib/on-demand-frame-provider';

test('OnDemandFrameProvider#requestFrame during a frame schedules the next frame', async () => {
  let needsFrame = true;
  const provider = new OnDemandFrameProvider({
    needsFrame: () => needsFrame,
    onIdle: () => {},
    onResume: () => {}
  });
  let frames = 0;
  const loop = () => {
    frames++;
    if (frames === 1) {
      needsFrame = false;
      provider.requestFrame();
    }
    // Like luma's AnimationLoop, request the next frame after rendering
    provider.requestAnimationFrame(loop);
  };
  provider.requestAnimationFrame(loop);

  await vi.waitFor(() => expect(frames).toBe(2));
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(frames, 'loop goes idle after the requested frame').toBe(2);
  expect(provider.isIdle).toBe(true);
  provider.cancelAnimationFrame();
});
