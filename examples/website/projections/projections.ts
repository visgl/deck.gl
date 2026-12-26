// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** A map projection and the part of the world that it draws. */
export type Projection = {
  /** Name to show in a menu. */
  name: string;
  /** Value of the view's `crs` prop: an EPSG code, a PROJ string or WKT. */
  crs: string;
  /** One sentence on what the projection is good for. */
  note: string;
  /** Longitude in the middle of the map. The map is cut along the opposite meridian. */
  centralMeridian: number;
  /** Southernmost and northernmost latitude to draw. */
  latitudes: [number, number];
  /** Longitude and latitude in the middle of the screen. */
  center: [number, number];
  /** Width and height of the map in kilometers, used to fit it to the screen. */
  size: [number, number];
};

/** Projections that the example can draw. */
export const PROJECTIONS: Projection[] = [
  {
    name: 'Web Mercator',
    crs: 'EPSG:3857',
    note: 'The usual web map. Land grows toward the poles.',
    centralMeridian: 0,
    latitudes: [-85.05, 85.05],
    center: [0, 0],
    size: [40075, 40075]
  },
  {
    name: 'Equal Earth',
    // EPSG:8857, with its middle moved to 11° E so that the cut runs through the Bering Strait
    crs: '+proj=eqearth +lon_0=11',
    note: 'Every country is drawn at its true relative size.',
    centralMeridian: 11,
    latitudes: [-90, 90],
    center: [11, 0],
    size: [34500, 16800]
  },
  {
    name: 'Equal Earth, Pacific',
    // EPSG:8859
    crs: '+proj=eqearth +lon_0=150',
    note: 'Turned to 150° E to show the whole Ring of Fire.',
    centralMeridian: 150,
    latitudes: [-90, 90],
    center: [150, 0],
    size: [34500, 16800]
  },
  {
    name: 'Robinson',
    crs: '+proj=robin +lon_0=11',
    note: 'A compromise for wall maps, with bent meridians.',
    centralMeridian: 11,
    latitudes: [-90, 90],
    center: [11, 0],
    size: [34000, 17250]
  },
  {
    name: 'Mollweide',
    crs: '+proj=moll +lon_0=11',
    note: 'Equal areas inside an ellipse.',
    centralMeridian: 11,
    latitudes: [-90, 90],
    center: [11, 0],
    size: [36080, 18040]
  },
  {
    name: 'Lambert azimuthal',
    crs: '+proj=laea +lat_0=90 +lon_0=0',
    note: 'Equal areas around the North Pole.',
    centralMeridian: 0,
    latitudes: [-60, 90],
    center: [0, 90],
    size: [24700, 24700]
  },
  {
    name: 'Albers conic',
    // EPSG:5070, on WGS84
    crs: '+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5',
    note: 'Equal areas on a cone, set up for the United States.',
    centralMeridian: -96,
    latitudes: [-60, 90],
    center: [-96, 60],
    size: [33800, 22300]
  },
  {
    name: 'Polar stereographic',
    // EPSG:3031
    crs: '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0',
    note: 'The standard map of Antarctica. Keeps local shapes.',
    centralMeridian: 0,
    latitudes: [-90, -40],
    center: [0, -90],
    size: [11600, 11600]
  }
];
