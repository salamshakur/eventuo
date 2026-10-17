#!/bin/sh
set -e
if [ -f .env ]; then echo ".env exists, skipping"; exit 0; fi
op inject -i .env.example -o .env
sed -i '' "s|^DATABASE_URL=.*|DATABASE_URL=\"file:$PWD/prisma/dev.db\"|" .env
echo "Created .env"
