# Builds the web app and runs the API server, which serves the API and the
# built web app on one port. Asset data lives in the volume /data.

FROM oven/bun:1.3.14@sha256:e10577f0db68676a7024391c6e5cb4b879ebd17188ab750cf10024a6d700e5c4 AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/markdown-persistence/package.json packages/markdown-persistence/
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .
RUN bun run --filter=web build

FROM oven/bun:1.3.14-slim@sha256:d56a2534ffd262e92c12fd3249d3924d296d97086da773f821d7d0477435ea04
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data STATIC_DIR=/app/apps/web/dist
COPY package.json bun.lock bunfig.toml ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/markdown-persistence/package.json packages/markdown-persistence/
RUN bun install --frozen-lockfile --production --ignore-scripts
COPY packages/core/src packages/core/src
COPY packages/markdown-persistence/src packages/markdown-persistence/src
COPY apps/api/src apps/api/src
COPY --from=build /app/apps/web/dist apps/web/dist
# 1000 is the user bun of the base image.
RUN mkdir /data && chown 1000:1000 /data
USER 1000:1000
VOLUME /data
EXPOSE 3000
CMD ["bun", "apps/api/src/server.ts"]
