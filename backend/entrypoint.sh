#!/bin/sh
set -e

npm run migration:run
exec "$@"
