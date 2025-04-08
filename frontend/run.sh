#!/bin/sh
set -e

# Replace placeholder with actual env var
envsubst < /usr/share/nginx/html/config.template.js > /usr/share/nginx/html/config.js

# Start nginx
exec nginx -g 'daemon off;'
