// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// A server component. It renders the map, which is a client component.
import {AirportsMap} from './airports-map';

/** The home page. */
export default function Page() {
  return <AirportsMap />;
}
