# Build Angular app
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production server
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY server ./server
WORKDIR /app/server
RUN npm ci --omit=dev
WORKDIR /app
EXPOSE 8080
CMD ["node", "server/index.js"]
