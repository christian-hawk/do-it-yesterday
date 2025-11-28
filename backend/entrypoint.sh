#!/bin/sh
set -e

echo "🚀 Starting backend deployment..."

cd /app/backend

# Run database migrations (templates are automatically seeded via postmigration hook)
echo "📦 Running database migrations and seeding templates..."
npm run migration:run || {
    echo "❌ Migration failed!"
    exit 1
}

echo "✅ Backend initialization complete!"

# Execute the main command (typically npm run start:prod)
exec "$@"
