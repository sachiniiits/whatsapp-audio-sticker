# ---- build the frontend ----
FROM node:22-bookworm-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ---- runtime: Node server + system ffmpeg ----
FROM node:22-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    FFMPEG_PATH=/usr/bin/ffmpeg \
    FFPROBE_PATH=/usr/bin/ffprobe \
    PORT=3001 \
    DATA_DIR=/data \
    WEB_DIST=/app/web/dist
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
# Scripts are skipped: system ffmpeg is used instead of the ffmpeg-static download.
RUN npm ci --omit=dev --ignore-scripts
COPY server/src ./src
COPY server/scripts ./scripts
COPY --from=web /app/web/dist /app/web/dist
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
