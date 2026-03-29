# Use Node.js for a full-stack app
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Build the frontend
RUN npm run build
# Expose the port
EXPOSE 3000
# Run the server
CMD ["npx", "tsx", "server.ts"]
