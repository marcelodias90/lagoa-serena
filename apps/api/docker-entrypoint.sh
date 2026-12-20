#!/bin/sh
# Prepara o banco e sobe a API (usado pela imagem Docker).
set -e
pnpm exec prisma migrate deploy
pnpm exec prisma db seed          # idempotente: secretarias, usuários, feriados
if [ "$SEED_DEMO" = "true" ]; then
  pnpm seed:demo                  # recria só as pautas demo-*
fi
exec node dist/main.js
