# Stage 1: Build
FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Production
FROM node:20-slim AS production
WORKDIR /app
COPY --from=builder /app/package*.json ./
# Only install production dependencies to keep the image small
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist

# Start the fullstack express server
EXPOSE 3000
CMD ["npm", "start"]
