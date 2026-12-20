FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

# Install only what the server needs to run (no test tools).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Never run as root inside the container.
RUN mkdir -p /models && chown node:node /models
USER node

EXPOSE 5000
CMD ["node", "src/server.js"]