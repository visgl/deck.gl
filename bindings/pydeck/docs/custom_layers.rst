Custom layers
=============

Custom deck.gl layers are available in pydeck, loaded dynamically.

A custom layer is a deck.gl layer class that pydeck does not include, such as one you wrote in JavaScript
or one published on npm. Using one takes three steps:

1. Build or find a JavaScript library that exports the layer class.
2. Register the library with ``pydeck.settings.register_library`` before you call
   :meth:`pydeck.bindings.deck.Deck.show` or :meth:`pydeck.bindings.deck.Deck.to_html`.
3. Use the class name as the layer ``type``, for example ``pydeck.Layer("TagmapLayer", data)``.

When the output loads in the browser, pydeck's frontend loads each registered library and makes its
exports whose names start with a capital letter (layers, extensions, widgets, ...) available by name.

How you register the library depends on how it is published:

.. list-table::
   :header-rows: 1

   * - The library is
     - Register it with
     - See
   * - A classic script (UMD or IIFE) that sets a global
     - ``register_library("MyLayers", uri)``
     - `Classic script bundles`_
   * - An ES module file at a URL
     - ``register_library("MyLayers", uri, module=True)``
     - `ES module bundles`_
   * - A package published on npm (experimental)
     - ``register_library(npm="package-name")``
     - `Importing deck.gl by package name (experimental)`_

You can also set ``pydeck.settings.custom_libraries`` directly to a list of
``{"libraryName": ..., "resourceUri": ...}`` entries. Add ``"module": True`` to an entry for an ES module.

A custom layer must extend deck.gl's ``Layer`` or ``CompositeLayer`` class, and it must use the copy of
deck.gl that pydeck has already loaded on the page, not a copy of its own. pydeck exposes its copy as the
``deck`` and ``luma`` globals. When you build your library, mark ``@deck.gl/*`` and ``@luma.gl/*`` as
externals so that its imports read from these globals.

If the bundle includes its own deck.gl, deck.gl does not recognize the bundle's layers as layers (its
``instanceof`` checks fail), and they are silently dropped, so nothing is drawn. If the bundled copy is a
different deck.gl version, loading it fails instead with a "multiple versions detected" error.

Classic script bundles
^^^^^^^^^^^^^^^^^^^^^^

A UMD or IIFE bundle is loaded with a ``<script>`` tag and must assign ``window[libraryName]`` itself.
You can see `this repo <https://github.com/ajduberstein/pydeck_custom_layer>`__ for a minimal example
(webpack with deck.gl as an external mapped to the ``deck`` global):

.. literalinclude:: ../examples/custom_layer.py
   :language: python

.. image:: gallery/images/custom_layer.png
   :width: 500

ES module bundles
^^^^^^^^^^^^^^^^^

Libraries published as ES modules (files with ``export`` statements) are loaded with ``module=True``. pydeck
imports the module with ``<script type="module">`` and, unless that global already exists, exposes its
namespace as ``window[libraryName]``:

.. code-block:: python

   import pydeck

   pydeck.settings.register_library("MyLayers", "https://example.com/my-layers.mjs", module=True)
   layer = pydeck.Layer("MyLayer", data)  # MyLayers exports MyLayer

The module must be served with a JavaScript MIME type and CORS headers, and must not bundle its own copy of
deck.gl. With esbuild, alias the deck.gl packages to small shims that re-export from the page globals:

.. code-block:: bash

   npx esbuild src/index.ts --bundle --format=esm --outfile=dist/my-layers.mjs \
     --alias:@deck.gl/core=./shims/deck-core.js --alias:@deck.gl/layers=./shims/deck-layers.js

.. code-block:: javascript

   // shims/deck-core.js -- list only what you import
   export const {Layer, CompositeLayer, project32, picking} = globalThis.deck;
   // shims/deck-layers.js
   export const {ScatterplotLayer, PathLayer} = globalThis.deck;

Importing deck.gl by package name (experimental)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

ES module libraries can also import these packages by name, and receive the copies already loaded by pydeck:

``@deck.gl/core``, ``@deck.gl/layers``, ``@deck.gl/extensions``, ``@deck.gl/aggregation-layers``,
``@deck.gl/geo-layers``, ``@deck.gl/mesh-layers``, ``@deck.gl/widgets``, ``@luma.gl/core``,
``@luma.gl/engine``, ``@luma.gl/shaders`` (and ``/wgsl``), ``@luma.gl/core/webgl``,
``@loaders.gl/core`` and ``@math.gl/core``.

Before it loads the first ``module=True`` library, pydeck adds an
`import map <https://developer.mozilla.org/en-US/docs/Web/HTML/Element/script/type/importmap>`__ that
resolves each name to pydeck's copy. A library built with these packages as externals needs no shims:

.. code-block:: python

   import pydeck

   # my-layers.js starts with: import {CompositeLayer} from '@deck.gl/core';
   pydeck.settings.register_library("MyLayers", "https://example.com/my-layers.js", module=True)

To load a package published to npm, pass ``npm`` instead of a URL. pydeck loads it from
`esm.sh <https://esm.sh>`__, which bundles the package's other dependencies and leaves the packages above for
pydeck to provide:

.. code-block:: python

   pydeck.settings.register_library(npm="@deck.gl-community/layers")
   layer = pydeck.Layer("PathOutlineLayer", data, get_path="path", get_color=[255, 0, 0], get_width=30)

``npm`` takes an optional version range, such as ``"my-layers@^1.2"``. A ``@deck.gl-community`` package
without one loads the release for pydeck's deck.gl version (9.4 for pydeck 0.9.4). A library must target the
same deck.gl minor version as pydeck, and pydeck warns when a ``@deck.gl-community`` version does not match.

To use another CDN, such as a self-hosted esm.sh, set ``pydeck.settings.esm_cdn`` before registering. It must
support esm.sh's ``?external=`` parameter. CDNs that rewrite every import, such as jsDelivr's ``+esm``, load
a second copy of deck.gl and do not work.

Other subpaths of these packages are not mapped, so a library that imports one fails to load. The import map
must also come before any other ES module on the page: in Firefox, and in Chrome before 133 and Safari before
18.4, a library fails to load if the page has already loaded an ES module.

This is experimental and may change in a later release.

To use layers and extensions from deck.gl-community, see :doc:`community_libraries`.
