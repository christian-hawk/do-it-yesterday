#!/bin/sh
set -e

# cat package.json
cd /app/backend
npm run migration:run
npm run seed:template jazz default TEST_REQUEST
npm run seed:template mccaughey mccaughey TEST_REQUEST
exec "$@"
