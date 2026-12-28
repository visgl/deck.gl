---
description: "Using deck.gl with TypeScript: typed layer props, generic data types and type-checked accessors."
---

# Using deck.gl with TypeScript

deck.gl packages include TypeScript types. Import them from the same package as the values:

```ts
// Values and types.
import {DeckGL} from '@deck.gl/react';
import {GeoJsonLayer} from '@deck.gl/layers';

// Types only.
import type {DeckGLProps} from '@deck.gl/react';
import type {GeoJsonLayerProps} from '@deck.gl/layers';
```

Help us improve the types by reporting issues or sending suggestions on GitHub!
