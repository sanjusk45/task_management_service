# Task Management API
FROM node:24-slim

# Prisma's migration engine needs OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first so this layer is cached until package*.json change.
# `npm ci` runs `prisma generate` (postinstall), which needs the schema and config.
# prisma.config.ts asks for DATABASE_URL; generate never connects, so a placeholder is enough here.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm ci && npm cache clean --force

COPY src ./src

ENV NODE_ENV=production \
    PORT=4000
EXPOSE 4000

# Healthy once the API answers /api/health.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# On every start: apply pending migrations, seed if asked (the seed is safe to re-run), then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_ON_START\" = \"true\" ]; then npx prisma db seed; fi && exec node src/server.js"]
