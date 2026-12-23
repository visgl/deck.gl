Layer Overview and Examples
==================================

:class:`pydeck.bindings.layer.Layer` represents a kind of data visualization, like a scatterplot
or a hexbin chart.
The full `deck.gl layer catalog <https://deck.gl/docs/api-reference/layers>`__ is accessible via pydeck.
This page will provide more examples of how to utilize the deck.gl catalog in Python via pydeck.

.. warning:: **pydeck does not currently raise an error on
             incorrect or omitted layer arguments**. If nothing renders in
             your viewport, check your browser's
             `developer console <https://javascript.info/devtools>`__ or review the layer catalog.
             If you're still stuck, file an issue with clicking `here <https://github.com/visgl/deck.gl/issues/new?assignees=&labels=bug&template=bug-report.md&title=>`__.

.. autoclass:: pydeck.bindings.layer.Layer

How a pydeck layer reaches deck.gl
----------------------------------

pydeck does not draw anything itself. It writes each layer out as JSON, and deck.gl reads that JSON in
the browser and draws the layer. Seeing that JSON explains which data pydeck accepts and how each
keyword argument becomes a deck.gl prop.

This layer draws two London landmarks as red circles:

.. code:: python

   import pandas as pd
   import pydeck as pdk

   df = pd.DataFrame({
       "name": ["Big Ben", "Tower Bridge"],
       "lng": [-0.1246, -0.0754],
       "lat": [51.5007, 51.5055],
       "visitors": [6, 3],
   })

   layer = pdk.Layer(
       "ScatterplotLayer",
       df,
       id="landmarks",
       get_position=["lng", "lat"],
       get_radius="visitors * 50",
       get_fill_color=[255, 0, 0],
       radius_min_pixels=2,
       pickable=True,
   )
   print(layer.to_json())

``layer.to_json()`` returns the JSON that is sent to the browser (reformatted here):

.. code:: json

   {
     "@@type": "ScatterplotLayer",
     "id": "landmarks",
     "data": [
       {"name": "Big Ben", "lng": -0.1246, "lat": 51.5007, "visitors": 6},
       {"name": "Tower Bridge", "lng": -0.0754, "lat": 51.5055, "visitors": 3}
     ],
     "getPosition": "@@=[lng, lat]",
     "getRadius": "@@=visitors * 50",
     "getFillColor": [255, 0, 0],
     "radiusMinPixels": 2,
     "pickable": true
   }

In the browser, deck.gl then:

1. Creates a ``ScatterplotLayer``, because ``@@type`` names the layer class.
2. Reads the two rows in ``data``. Each row is one object, and each object becomes one circle.
3. Turns each string that starts with ``@@=`` into a function that runs once per row. For Big Ben,
   ``getPosition`` returns ``[-0.1246, 51.5007]`` and ``getRadius`` returns ``6 * 50 = 300`` meters.
   Tower Bridge gets a 150 meter circle.
4. Uses the other values as they are: every circle is red, and none is drawn smaller than 2 pixels.

How your data becomes layer data
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

.. list-table::
   :header-rows: 1

   * - You pass
     - deck.gl receives
   * - A pandas ``DataFrame``
     - A list with one dictionary per row, keyed by column name, as in the example above
   * - An object with ``__geo_interface__``, such as a GeoDataFrame
     - A list with one record per feature: its properties plus a ``geometry`` key.
       See `Accessing GeoJSON properties`_.
   * - A URL string
     - The URL. deck.gl downloads and parses the file (for example CSV or GeoJSON) in the browser.
   * - A list of dictionaries, a list of lists or a GeoJSON ``dict``
     - The same data, unchanged

Every column of a DataFrame is written into the output, so drop the columns the layer does not use to
keep notebooks and HTML files small.

How keyword arguments become deck.gl props
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

pydeck converts each name from ``snake_case`` to deck.gl's ``camelCase``: ``get_fill_color`` becomes
``getFillColor`` and ``radius_min_pixels`` becomes ``radiusMinPixels``. A leading underscore is kept, so
``_sub_layer_props`` becomes ``_subLayerProps``. Names already written in camelCase are sent unchanged.

The value's Python type decides whether deck.gl uses it as a constant or evaluates it for each row:

.. list-table::
   :header-rows: 1

   * - You write
     - deck.gl receives
     - Example
   * - A string
     - An expression, evaluated for each row
     - ``get_radius="visitors * 50"``
   * - A list that starts with a string
     - An expression that returns an array
     - ``get_position=["lng", "lat"]``
   * - An accessor list (``get_*`` or ``highlight_color``) that mixes numbers and strings
     - An expression that returns an array
     - ``get_fill_color=[255, "visitors * 40", 0]``
   * - A number, boolean, dictionary or list of numbers
     - The value, as a constant
     - ``get_fill_color=[255, 0, 0]``
   * - A URL, or a path to an image file
     - The URL; a local image is embedded in the output
     - ``icon_atlas="https://example.com/icons.png"``
   * - ``pydeck.types.String("MEAN")``
     - The text, as a constant string
     - ``aggregation=String("MEAN")``

Because a plain string is read as an expression, wrap text constants such as ``"MEAN"`` in
``pydeck.types.String``. See `Passing string constants`_ and `Expression parsers in pydeck objects`_.

Accessing GeoJSON properties
^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Where a feature's properties end up depends on how you pass the data, so the accessor for a
``GeoJsonLayer`` differs:

.. list-table::
   :header-rows: 1

   * - You pass
     - Each object deck.gl sees
     - Accessor for a ``color`` property
   * - A GeoJSON URL, or a FeatureCollection ``dict``
     - A GeoJSON feature, with ``color`` nested under ``properties``
     - ``get_fill_color="properties.color"``
   * - An object with ``__geo_interface__``, such as a GeoDataFrame
     - A flat record: ``{"color": ..., "geometry": ...}``
     - ``get_fill_color="color"``

To flatten a feature, pydeck adds a ``geometry`` key to its properties dictionary. A property that is
already named ``geometry`` is overwritten, and if the object returns its own dictionaries rather than
copies, the original data changes too. To keep the nested structure and leave the input untouched, pass
a copy instead: ``copy.deepcopy(dict(source.__geo_interface__))`` (after ``import copy``).


Understanding keyword arguments in pydeck layers
------------------------------------------------

Keyword arguments vary by layer. A catalog of available layers in
deck.gl is viewable
`in the deck.gl layer catalog <https://deck.gl/docs/api-reference/layers#layer-catalog-overview>`__.

A few important observations:

-  Not all layers have all parameters. For instance, ``get_position`` is
   available for a ``ScatterplotLayer`` but not ``ArcLayer``. Be sure to
   refer to the deck.gl layer catalog to know the arguments a particular layer can be passed.
-  Styling conventions differ between deck.gl and pydeck. While you can 
   pass pydeck camelCased parameters, many prefer to adhere to the more common
   "snake_cased" standard. The deck.gl layer catalog documentation adheres to Javascript documentation
   standards; in pydeck, functions and class names follow Python
   conventions:

   -  Layer parameters are ``snake_case`` in pydeck (e.g., ``getPosition`` in deck.gl is
      ``get_position`` in pydeck)
   -  Layer class names in deck.gl are the same in pydeck
      (e.g., ``HexagonLayer`` remains ``HexagonLayer`` in both
      libraries) and are passed via the ``type`` argument

The ``type`` positional argument
--------------------------------

In the ``pydeck.Layer`` object, ``type`` is a required argument and
where you pass the desired layer's deck.gl class name–that is, you
should set it to the deck.gl layer you wish to plot. For example, notice
how passing ``"HexagonLayer"`` to ``type`` below gives you a `deck.gl
HexagonLayer <https://deck.gl/examples/hexagon-layer>`__:

.. code:: python

   import pydeck as pdk

   UK_ACCIDENTS_DATA = 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/3d-heatmap/heatmap-data.csv'

   layer = pdk.Layer(
       'HexagonLayer',  # `type` positional argument is here
       UK_ACCIDENTS_DATA,
       get_position=['lng', 'lat'],
       auto_highlight=True,
       elevation_scale=50,
       pickable=True,
       elevation_range=[0, 3000],
       extruded=True,
       coverage=1)

   # Set the viewport location
   view_state = pdk.ViewState(
       longitude=-1.415,
       latitude=52.2323,
       zoom=6,
       min_zoom=5,
       max_zoom=15,
       pitch=40.5,
       bearing=-27.36)

   # Combined all of it and render a viewport
   r = pdk.Deck(layers=[layer], initial_view_state=view_state)
   r.to_html('hexagon-example.html')

.. image:: https://i.imgur.com/kPYIKUl.png
  :width: 500
  :alt: Hexagon layer

Try changing ``type`` above to ``ScatterplotLayer`` and add some
``ScatterplotLayer`` attributes, like ``get_fill_color`` and ``get_radius``:

.. code:: python

   layer = pdk.Layer(
       'ScatterplotLayer',     # Change the `type` positional argument here
       UK_ACCIDENTS_DATA,
       get_position=['lng', 'lat'],
       auto_highlight=True,
       get_radius=1000,          # Radius is given in meters
       get_fill_color=[180, 0, 200, 140],  # Set an RGBA value for fill
       pickable=True)


.. image:: https://i.imgur.com/54a7buL.png
  :width: 500
  :alt: New layer and color


Expression parsers in pydeck objects
--------------------------------------------

One particularly powerful feature of pydeck is an in-built Javascript
expression parser that can process a limited subset of Javascript–no
functions are allowed, but data accessors, Boolean conditions, inline
logical statements, arithmetic operations, and arrays are available.
The full details on the deck.gl expression parser are viewable `here <https://github.com/visgl/deck.gl/blob/master/docs/api-reference/json/conversion-reference.md>`__.

To demonstrate the expression parser, change the color input in
``get_fill_color`` to a string:

.. code:: python

   layer = pdk.Layer(
       'ScatterplotLayer',
       UK_ACCIDENTS_DATA,
       get_position=['lng', 'lat'],
       auto_highlight=True,
       get_radius=1000,
       get_fill_color='[180, 0, 200, 140]',
       pickable=True)


.. image:: https://i.imgur.com/54a7buL.png
  :width: 500
  :alt: Passing a string instead of an array


You will notice nothing has changed. The
expression parser in deck.gl processes the ``get_fill_color`` argument
of ``'[180, 0, 200, 140]'`` and converts it to a list of constants.

Importantly, the expression parser has access to the
variables in your data, so you can pass them from Python for use in deck.gl:

.. code:: python

   layer = pdk.Layer(
       'ScatterplotLayer',
       UK_ACCIDENTS_DATA,
       get_position=['lng', 'lat'],
       auto_highlight=True,
       get_radius=1000,
       get_fill_color=[255, 'lng > 0 ? 200 * lng : -200 * lng', 'lng', 140],
       pickable=True)


Passing string constants
------------------------

Strings most often in pydeck indicate a data set variable name, like ``lng`` or ``lat`` in the previous examples.
Some pydeck arguments require a string constant, however.
In order to indicate to the library that you're passing a string constant, you must wrap your strings in the ``pydeck.String`` constructor.
For example, below
we plot the mean of billions of dollars of profit per employee by passing ``'MEAN'`` to ``aggregation``,
giving us the average for that statistic within an area:

.. code:: python

   from pydeck.types import String

   DATA_SOURCE = 'https://raw.githubusercontent.com/ajduberstein/geo_datasets/master/fortune_500.csv'

   layer = pydeck.Layer(
       "HeatmapLayer",
       DATA_SOURCE,
       opacity=0.9,
       get_position=["longitude", "latitude"],
       aggregation=String('MEAN'),
       get_weight="profit / employees > 0 ? profit / employees : 0")

.. image:: https://i.imgur.com/vJIfe71.png
  :width: 600
  :alt: Profit per employee


Understanding ``get_position``
------------------------------

You may have noticed that ``get_position`` takes ``['lng', 'lat']`` in many of these
examples. This is deck.gl's expression parser reading the data passed to
pydeck and extracting longitude and latitude as a coordinate pair.

Suppose you have a CSV as follows, where the location is the first field
in the CSV (here, ``coordinates``)–

.. code::

   coordinates,classification
   "[0.0, 0.0]",A
   "[0.0, 0.0]",A
   "[0.0, 1.0]",B
   "[0.0, 1.0]",C

For this data, ``get_position`` here should be specified as ``get_position='coordinates'``

In many data sets, the coordinates are flattened, with X and Y coordinates specified in separate columns:

.. code::

   lng,lat,classification
   0.0,0.0,A
   0.0,0.0,A
   0.0,1.0,B
   0.0,1.0,C

For the above data, you would specify position as ``get_position='[lng,lat]'``

Sometimes your data is a list of X/Y pairs. In this case, for convenience, 
the deck.gl expression parser lets you pass a ``'-'`` to ``get_position``:

.. code::

  [[0, 0], [0, 0], [0, 1.0], [0, 1.0]]

If your data is shaped as above, ``get_position='-'`` should correctly parse the input.


Example: Vancouver property values
----------------------------------

Below, an example combining the expression parser with multiple layers, based on the deck.gl
`Vancouver property values example <https://deck.gl/examples/geojson-layer-polygons>`_.

.. code:: python

   import pydeck

   DATA_URL = "https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/geojson/vancouver-blocks.json"
   LAND_COVER = [[[-123.0, 49.196], [-123.0, 49.324], [-123.306, 49.324], [-123.306, 49.196]]]

   INITIAL_VIEW_STATE = pydeck.ViewState(
     latitude=49.254,
     longitude=-123.13,
     zoom=11,
     max_zoom=16,
     pitch=45,
     bearing=0
   )

   polygon = pydeck.Layer(
       'PolygonLayer',
       LAND_COVER,
       stroked=False,
       # processes the data as a flat longitude-latitude pair
       get_polygon='-',
       get_fill_color=[0, 0, 0, 20]
   )

   geojson = pydeck.Layer(
       'GeoJsonLayer',
       DATA_URL,
       opacity=0.8,
       stroked=False,
       filled=True,
       extruded=True,
       wireframe=True,
       get_elevation='properties.valuePerSqm / 20',
       get_fill_color='[255, 255, properties.growth * 255]',
       get_line_color=[255, 255, 255],
       pickable=True
   )

   r = pydeck.Deck(
       layers=[polygon, geojson],
       initial_view_state=INITIAL_VIEW_STATE)

   r.to_html()


.. image:: https://i.imgur.com/M3toZK8.png
  :width: 500
  :alt: Vancouver properties example
