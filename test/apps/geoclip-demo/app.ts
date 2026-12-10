import {Deck, _CustomProjectionView as CustomProjectionView} from '@deck.gl/core';
import {PathLayer, PolygonLayer} from '@deck.gl/layers';

type Case = 'eqearth' | 'polar';
const ring60 = Array.from({length: 36}, (_, i) => [-180 + i * 10, -60]);
const ross = [[160, -72], [-150, -72], [-150, -80], [160, -80]];

function layers(c: Case, clip: boolean) {
  if (c === 'polar') {
    return [
      new PolygonLayer<any>({
        id: 'polar',
        data: [{polygon: ring60}, {polygon: ross, rossSea: true}],
        _geographicClip: clip ? {enclosedPole: 'south'} : null,
        positionFormat: 'XY', filled: true, stroked: true,
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        getPolygon: d => d.polygon,
        getFillColor: d => (d.rossSea ? [86, 158, 204] : [215, 229, 237]),
        getLineColor: [35, 48, 61], getLineWidth: 2, lineWidthUnits: 'pixels'
      } as any)
    ];
  }
  return [
    new PolygonLayer<any>({
      id: 'am-polys',
      data: [
        {polygon: [[170, 10], [-170, 10], [-170, 30], [170, 30]]},
        {polygon: [[170, -70], [-170, -70], [-170, -80], [170, -80]]}
      ],
      _geographicClip: clip ? {} : null,
      positionFormat: 'XY', getPolygon: d => d.polygon,
      getFillColor: [86, 158, 204], getLineColor: [35, 48, 61], getLineWidth: 2, lineWidthUnits: 'pixels'
    } as any),
    new PathLayer<any>({
      id: 'am-path', data: [[[165, -25], [-165, -25]]],
      _geographicClip: clip ? {} : null,
      positionFormat: 'XY', getPath: p => p, getColor: [228, 100, 71], getWidth: 3, widthUnits: 'pixels'
    } as any)
  ];
}

function view(c: Case) {
  return c === 'polar'
    ? new CustomProjectionView({crs: '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs', resolution: 10, controller: true} as any)
    : new CustomProjectionView({crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m', controller: true} as any);
}
const vs = (c: Case) => (c === 'polar' ? {center: [0, -90, 0], zoom: 2.1} : {center: [0, -15, 0], zoom: 0.65});

const decks: Deck<any>[] = [];
function render(c: Case) {
  decks.splice(0).forEach(d => d.finalize());
  for (const [id, clip] of [['l', false], ['r', true]] as const) {
    const parent = document.getElementById(id)!;
    parent.querySelectorAll('canvas').forEach(n => n.remove());
    decks.push(new Deck({parent, views: view(c), initialViewState: vs(c) as any, layers: layers(c, clip), onError: e => console.error(e)} as any));
  }
}
const sel = document.getElementById('case') as HTMLSelectElement;
const initial = (new URLSearchParams(location.search).get('case') as Case) || 'eqearth';
sel.value = initial;
sel.onchange = () => { history.replaceState(null, '', `?case=${sel.value}`); render(sel.value as Case); };
render(initial);
