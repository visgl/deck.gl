# Using deck.gl with TypeScript

deck.gl 10.0 (prerelease)

deck.gl packages include TypeScript types. Import them from the same package as the values:

```
// Values and types.
import {DeckGL} from '@deck.gl/react';
import {GeoJsonLayer} from '@deck.gl/layers';

// Types only.
import type {DeckGLProps} from '@deck.gl/react';
import type {GeoJsonLayerProps} from '@deck.gl/layers';
```

Help us improve the types by reporting issues or sending suggestions on GitHub!
