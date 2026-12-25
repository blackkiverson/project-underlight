# The game server. The game itself is a static page and is hosted elsewhere.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/client/package.json packages/client/
COPY packages/server/package.json packages/server/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev -w @underlight/server
COPY packages/shared/src packages/shared/src
COPY packages/server/src packages/server/src
USER node
CMD ["node", "packages/server/src/index.ts"]
