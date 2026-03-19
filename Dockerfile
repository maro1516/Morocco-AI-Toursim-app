# Stage 1: Base (Dependencies)
FROM node:20-slim AS base
WORKDIR /app
COPY package*.json ./
RUN npm install

# Stage 2: Builder (Source & Build)
FROM base AS builder
COPY . .

RUN npm run build

# Stage 3: Production
FROM node:20-slim AS production
WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./
COPY --from=builder /app/node_modules ./node_modules

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
