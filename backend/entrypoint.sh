#!/bin/sh
set -e

# cat package.json
cd /app/backend
npm run migration:run
exec "$@"
