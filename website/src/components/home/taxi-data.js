// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Length of the loop in trip timestamp units. */
export const TRIP_LOOP_LENGTH = 1800;
/** Visible duration of a trail in trip timestamp units. */
export const TRIP_TRAIL_LENGTH = 120;
/** Compressed trip and building fixtures relative to the website base URL. */
export const TAXI_DATA_PATH = 'data/home/taxi-data-v1.json.gz';

/** Fetches and decompresses the unchanged fixture text. */
async function loadFixtures(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok || !response.body) {
    throw new Error(`Could not load ${url} (${response.status})`);
  }
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const {trips, buildings} = await new Response(stream).json();
  if (typeof trips !== 'string' || typeof buildings !== 'string') {
    throw new Error(`Invalid taxi fixtures in ${url}`);
  }
  return {trips, buildings};
}

/** Starts the decoder while the fixtures download and collects its records. */
function decodeFixture(fixtures, key, workerUrl, signal) {
  signal.throwIfAborted();

  return new Promise((resolve, reject) => {
    const worker = new Worker(workerUrl);
    let result = [];

    /** Stops the decoder. */
    function finish() {
      worker.terminate();
      signal.removeEventListener('abort', abort);
    }

    /** Stops the decoder and reports an error. */
    function fail(error) {
      finish();
      reject(error);
    }

    /** Stops the decoder when the page no longer needs the data. */
    function abort() {
      fail(signal.reason);
    }

    worker.onmessage = ({data: {action, data}}) => {
      if (action === 'add') {
        result = result.concat(data);
      } else if (action === 'end') {
        finish();
        resolve(result);
      }
    };
    worker.onerror = () => fail(new Error(`Could not decode taxi ${key}`));
    signal.addEventListener('abort', abort, {once: true});

    fixtures
      .then(data => {
        signal.throwIfAborted();
        worker.postMessage({event: 'load', text: data[key]});
      })
      .catch(fail);
  });
}

/** Loads the decoded trips and building footprints in parallel. */
export async function loadTaxiData(baseUrl, signal) {
  signal.throwIfAborted();
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Could not decompress taxi fixtures');
  }

  const fixtures = loadFixtures(`${baseUrl}${TAXI_DATA_PATH}`, signal);
  const [trips, buildings] = await Promise.all([
    decodeFixture(
      fixtures,
      'trips',
      `${baseUrl}workers/trips-data-decoder.js?loop=${TRIP_LOOP_LENGTH}&trail=${TRIP_TRAIL_LENGTH}`,
      signal
    ),
    decodeFixture(fixtures, 'buildings', `${baseUrl}workers/building-data-decoder.js`, signal),
    fixtures
  ]);
  return [trips, buildings];
}
