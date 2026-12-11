#!/bin/bash
set -e

# Set dummy environment variables for build
export GoogleMapsAPIKey="dummy-google-maps-api-key"
export GoogleMapsMapId="dummy-google-maps-map-id"
export MapboxAccessToken="dummy-mapbox-access-token"

# rebuild modules from source
(
  cd ..
  yarn build
)

# Exercise the same playground schema generation as the deployment build.
(
  cd "../examples/playground"
  yarn
  yarn generate-schema
  node --test generate-schema.test.cjs
)
cp "../examples/playground/schema.generated.json" ./static/schema.generated.json

# clean up cache
docusaurus clear
docusaurus build
if [ -e build/test/apps/examples-v10.html ] || [ -d build/test/apps/examples-v10 ] ||
   [ -d build/v10-examples ]; then
  echo "The v10 test catalog was included in the website build." >&2
  exit 1
fi
node ./scripts/normalize-llm-output.mjs
node ./scripts/check-llm-output.mjs

# build gallery (scripting) examples
(
  cd "../examples/gallery"
  yarn
  yarn build
)
