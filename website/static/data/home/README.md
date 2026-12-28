# Landing page taxi data

`taxi-data-v1.json.gz` stores the unchanged [deck.gl-data website fixtures](https://github.com/visgl/deck.gl-data/tree/a85a4ab3c578e36af1decfd0a46fb713459301bf/website) as two UTF-8 JSON strings. See the accompanying LICENSE for the upstream MIT notice.

- Taxi trips come from the [New York City Taxi and Limousine Commission](https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page).
- Building footprints come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Mapzen](https://mapzen.com/). The building data is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

Run from this directory to regenerate the bundle with Python 3. The gzip header records neither a filename nor a timestamp.

```sh
python3 - <<'PY'
import gzip
import json
from urllib.request import urlopen

upstream = 'https://raw.githubusercontent.com/visgl/deck.gl-data/a85a4ab3c578e36af1decfd0a46fb713459301bf/website/'
fixtures = {}
for key, name in (('trips', 'trips-data-s.txt'), ('buildings', 'building-data-s.txt')):
    with urlopen(upstream + name) as source:
        fixtures[key] = source.read().decode('utf-8')

payload = json.dumps(fixtures, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
with open('taxi-data-v1.json.gz', 'wb') as output:
    with gzip.GzipFile(filename='', mode='wb', fileobj=output, mtime=0) as archive:
        archive.write(payload)
PY
```

# Landing page earthquakes

- `earthquakes.arrow`: 19,451 earthquakes of magnitude 5.5 and up, from January 1979 to July 2019. The columns are `longitude`, `latitude`, `depth` in kilometers, and `magnitude`. From the [USGS ANSS Comprehensive Earthquake Catalog](https://earthquake.usgs.gov/data/comcat/), which is in the public domain, through the [deck.gl-data earthquakes table](https://github.com/visgl/deck.gl-data/tree/479ec6c4c9788b2e80df9a1fe3e42443208523e2/examples/data-filter).
- `land.json`: simplified [Natural Earth](https://www.naturalearthdata.com/) 1:50m land, version 3.3.0, in the public domain.
