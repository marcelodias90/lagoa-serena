# API (NestJS). Contexto de build: a raiz do monorepo.
#   docker compose --profile app up -d --build
FROM node:24-slim
# O Prisma precisa do OpenSSL para escolher o engine certo.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@12.30.1
WORKDIR /app

# Dependências primeiro: a camada fica em cache enquanto o lockfile não muda.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter "api..."

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @lagoa/shared build \
  && cd apps/api && pnpm exec prisma generate && pnpm build

# Imagem única com as dependências de desenvolvimento: o Prisma CLI (migrate)
# e o tsx (seeds) rodam na subida. Mais pesada, mais simples; para a demo
# basta. Em produção, as migrations seriam um passo do deploy.
WORKDIR /app/apps/api
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "docker-entrypoint.sh"]
