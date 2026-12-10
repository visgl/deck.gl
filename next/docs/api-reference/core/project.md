# project (Shader Module)

The `project` shader module is part of the core of deck.gl. It makes it easy to write shaders that support all of deck.gl's projection modes and it supports some advanced rendering techniques such as pixel space rendering etc.

The `project` module has two extensions:

* [project32](https://deck.gl/next/docs/api-reference/core/project32.md) shorthand functions for projecting directly from worldspace to clipspace.
* [project64](https://deck.gl/next/docs/api-reference/core/project64.md) counterpart of `project32` that enables 64 bit projections, providing an increase in precision, at the cost of performance.

## Usage[​](#usage "Direct link to Usage")

Projects worldspace coordinates to clipspace coordinates.

```
// instanced geometry

in vec3 positions;

// instance attributes

in vec3 instanceCenter;

in float instanceSize;



void main(void) {

  vec3 center = project_position(instanceCenter);

  vec3 vertex = positions * project_size(instanceSize);

  gl_Position = project_common_position_to_clipspace(center + vertex);

}
```

## getUniforms[​](#getuniforms "Direct link to getUniforms")

The JavaScript uniforms are extracted from both contextual and per-layer props. The following information are used:

* `viewport`
* `devicePixelRatio`
* `coordinateSystem`
* `coordinateOrigin`
* `modelMatrix`

## GLSL Uniforms[​](#glsl-uniforms "Direct link to GLSL Uniforms")

Uniforms are considered private to each shader module. They may change in between patch releases. Always use documented functions instead of accessing module uniforms directly.

The `project.coordinateFrame` uniform describes packed attributes as identity, geodetic, projected, or geocentric coordinates. It is distinct from a layer's `coordinateSystem` CRS string. Local meter and degree offsets select their own projection modes. Both numeric enum definitions are internal to the project shader module.

## GLSL Functions[​](#glsl-functions "Direct link to GLSL Functions")

The projection module enables you to write vertex shaders that support deck.gl's coordinate systems and projection methods. Using the projection module ensures that you layer will be able accept position coordinates in the various formats supported by deck.gl, such as `[longitude, latitude, altitude]` or `[metersX, metersY, metersZ]`. To support the basic features expected of a deck.gl layer, such as various viewport types and coordinate systems, your own shaders should always use the built-in projection functions.

The functions converts positions/vectors between 4 coordinate spaces:

| Name                                                                                                            | Short Name  | Description                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| World space                                                                                                     | `world`     | The [coordinate system](https://deck.gl/next/docs/developer-guide/coordinate-systems.md) defined by the layer, not necessarily linear or uniform.                                                            |
| Common space                                                                                                    | `common`    | A normalized intermediate 3D space that deck.gl uses for consistent processing of geometries, guaranteed to be linear and uniform. Therefore, it is safe to add/rotate/scale positions and vectors in this space. |
| Screen space                                                                                                    | `pixel`     | Top-left coordinate system runs from `[0, 0]` to `[viewportWidth, viewportHeight]` (see remarks below).                                                                                                           |
| [Clip space](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_model_view_projection#Clip_space) | `clipspace` | Output of the vertex shader.                                                                                                                                                                                      |

More detailed explanation of each coordinate space can be found in the [coordinate systems guide](https://deck.gl/next/docs/developer-guide/coordinate-systems.md).

The GLSL functions of the `project` shader module uses the following naming convention:

```
project_[<source_space>]_<object_type>_[to_<target_space>]
```

* `source_space`: the short name of the coordinate space of the input. If not specified, the input is always in the `world` space.

* `object_type`: one of the following

  <!-- -->

  * `position`: absolute position of a point
  * `offset`: the delta between two positions
  * `normal`: the normal vector of a surface
  * `size`: the measurement of a geometry. This is different from `offset` in that `size` is uniform on all axes (e.g. \[x, y, z] in meters in `LNGLAT` world space) and `offset` may not be (e.g. \[dLon, dLat, dAlt] in degrees, degrees, and meters respectively in `LNGLAT` world space).

* `target_space`: the short name of the coordinate space of the output. If not specified, the output is always in the `common` space.

### project_position[​](#project_position "Direct link to project_position")

```
vec2 project_position(vec2 position)

vec3 project_position(vec3 position)

vec3 project_position(vec3 position, vec3 position64Low)

vec4 project_position(vec4 position)

vec4 project_position(vec4 position, vec3 position64Low)
```

Converts the coordinates of a point from the world space to the common space. The coordinates are interpreted according to `coordinateSystem` and `modelMatrix` is applied.

### project_size[​](#project_size "Direct link to project_size")

```
float project_size(float meters)

vec2 project_size(vec2 meters)

vec3 project_size(vec3 meters)

vec4 project_size(vec4 meters)
```

Converts the size of a geometry from the world space (meters if geospatial, and absolute units otherwise) to the common space.

### project_size_to_pixel[​](#project_size_to_pixel "Direct link to project_size_to_pixel")

```
float project_size_to_pixel(float size)

float project_size_to_pixel(float size, int units)
```

Converts the size of a geometry from the given units in the world space to the common space. If unspecified, units is meters. The result corresponds to the number of screen pixels when the given size is viewed with a top-down camera.

### project_pixel_size[​](#project_pixel_size "Direct link to project_pixel_size")

```
float project_pixel_size(float pixels)

float project_pixel_size(vec2 pixels)
```

Converts the size of a geometry from the screen space to the common space.

### project_pixel_size_to_clipspace[​](#project_pixel_size_to_clipspace "Direct link to project_pixel_size_to_clipspace")

```
vec2 project_pixel_size_to_clipspace(vec2 pixels)
```

Converts the size of a geometry from the screen space to the clip space.

### project_globe_is_occluded[​](#project_globe_is_occluded "Direct link to project_globe_is_occluded")

```
bool project_globe_is_occluded(vec3 commonPosition)
```

Returns `true` when the globe hides `commonPosition` from the camera in `GlobeView`, that is, when the segment from the camera to the position passes through the sphere. The test is exact at any altitude, so a position above the surface stays visible past the horizon of the ground below it. Always `false` in flat projections. Layers with camera-facing geometry such as icons, text and billboard points use it to hide objects whose anchor is behind the globe, since back-face culling cannot tell the near side from the far side for such geometry.

### project_globe_billboard_clipspace[​](#project_globe_billboard_clipspace "Direct link to project_globe_billboard_clipspace")

```
vec4 project_globe_billboard_clipspace(vec4 clipPosition, vec3 commonPosition)
```

Adjusts the clip-space position of a billboard anchored at `commonPosition` so that in `GlobeView` its depth moves toward the camera by the amount the globe surface rises within a 64 pixel radius around the anchor. A sprite whose anchor is visible is then not clipped by the curve of the globe around it, for example by a basemap or a `SolidPolygonLayer` drawn as the earth's surface. The shift only depends on where the anchor is on the globe, so sprites anchored at the same place keep their depth order whatever their altitude, and a label's glyphs stay at the depth of their background. Returns `clipPosition` unchanged in flat projections. Pair with `project_globe_is_occluded`.

The shift is paid for in depth against the rest of the scene. It is zero where the surface faces the camera, and where the surface is foreshortened it grows with the grazing angle, roughly the 64 pixel radius times the tangent of the angle between the camera ray and the surface normal: about 1.8 km at zoom 12 with pitch 60°. Other 3D geometry that is in front of a billboard's anchor by less than that no longer hides the billboard. A sprite that reaches further than 64 pixels toward the point of the globe below the camera can also still lose its inner pixels to the surface. Both are fixed trade-offs; the radius is a constant in the shader module and is not configurable.

### project_normal[​](#project_normal "Direct link to project_normal")

```
vec3 project_normal(vec3 vector)
```

Converts position deltas from the world space to normalized vector in the common space. In `GlobeView`, deltas point east, north and up at `geometry.position`; with `coordinateSystem: 'meter-offsets'`, at the coordinate origin, as the positions do.

### project_common_position_to_clipspace[​](#project_common_position_to_clipspace "Direct link to project_common_position_to_clipspace")

```
vec4 project_common_position_to_clipspace(vec4 position)
```

Converts the coordinates of a point from the common space to the clip space, which can be assigned to `gl_Position` as the "return value" from the vertex shader.

### project_common_position_to_flat[​](#project_common_position_to_flat "Direct link to project_common_position_to_flat")

```
vec2 project_common_position_to_flat(vec3 commonPosition)

vec2 project_common_position_to_flat(vec4 commonPosition)
```

Converts a position in the common space of the current projection mode into flat common space: Web Mercator for geospatial views, cartesian otherwise. Returns `commonPosition.xy` unchanged for flat projections; in `GlobeView` the sphere position is inverted back to absolute Mercator. Use it when looking up textures or bounds that were computed in a flat viewport, such as an effect's framebuffer.

### project_common_position_to_flat_wrapped[​](#project_common_position_to_flat_wrapped "Direct link to project_common_position_to_flat_wrapped")

```
vec2 project_common_position_to_flat_wrapped(vec3 commonPosition, float referenceX)

vec2 project_common_position_to_flat_wrapped(vec4 commonPosition, float referenceX)
```

Same as `project_common_position_to_flat`, with x moved to the world copy nearest to `referenceX` (within half a world width) in every geospatial projection mode. No-op for identity. Use it when comparing a position against geospatial bounds or sampling a texture of a geospatial region, passing the flat x of the bounds centre: bounds that cross the antimeridian are unwrapped past one world width by the CPU helper `projectBoundsToFlatCommon` in `@deck.gl/extensions`, and this brings positions on either side of 180° into their frame.

### project_common_position_to_flat_continuous[​](#project_common_position_to_flat_continuous "Direct link to project_common_position_to_flat_continuous")

```
vec2 project_common_position_to_flat_continuous(vec3 commonPosition, float referenceX)

vec2 project_common_position_to_flat_continuous(vec4 commonPosition, float referenceX)
```

Same as `project_common_position_to_flat`, made continuous across the antimeridian for non-flat projections. A sphere has no seam, but its flat inverse does: at 180° longitude x jumps by one world width, so a triangle that spans the antimeridian in `GlobeView` would interpolate across the whole world. Every vertex is moved to the world copy nearest to `referenceX`, which moves the seam to the antipode of the reference; pass `project_common_position_to_flat(project.cameraPosition).x` so it is never visible. Identity for flat projection modes, where positions are already continuous. Use it for periodic patterns, which must not jump at world boundaries on a flat map.

### project_get_orientation_matrix[​](#project_get_orientation_matrix "Direct link to project_get_orientation_matrix")

```
mat3 project_get_orientation_matrix(vec3 up)
```

Returns a matrix that rotates any vector defined in the default common space to a new orientation, such that `vec3(0, 0, 1)` is aligned with `up`. `up` is a normal in common space. In `GlobeView`, `vec3(1, 0, 0)` and `vec3(0, 1, 0)` then point east and north at the position `up`, so meter offsets keep the orientation they have in `MapView`. At a pole, east is its limit along the longitude of `up`; it is the common-space x axis only when `up` lies exactly on the polar axis.

## Remarks[​](#remarks "Direct link to Remarks")

* For consistent results, the screen space pixels are logical pixels, not device pixels, i.e. functions in the project module multiply `pixels` with `project.devicePixelRatio`.
* The pixels offsets will be divided by the `w` coordinate of `gl_Position`. This is simply the GPUs standard treatment of any coordinate. This means that there will be more pixels closer to the camera and less pixels further away from the camer. Setting the `focalDistance` uniform controls this.
* To avoid pixel sizes scaling with distance from camera, simply set `focalDistance` to 1 and multiply clipspace offset with `gl_Position.w`
