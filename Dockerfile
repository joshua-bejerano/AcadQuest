FROM node:24-bookworm-slim AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/instructor-web/package.json apps/instructor-web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/

FROM manifests AS build
RUN MONGOMS_DISABLE_POSTINSTALL=1 npm ci --include=dev
COPY tsconfig.json .
COPY apps/server apps/server
COPY apps/instructor-web apps/instructor-web
COPY apps/mobile/assets/clay apps/mobile/assets/clay
COPY apps/mobile/assets/brand/logo-light.png apps/mobile/assets/brand/
COPY apps/mobile/assets/icon.png apps/mobile/assets/icon-dark.png apps/mobile/assets/
COPY packages/shared packages/shared
ARG VITE_IOS_DOWNLOAD_URL
ARG VITE_ANDROID_DOWNLOAD_URL
ARG VITE_SUPPORT_EMAIL
RUN npm run build

FROM manifests AS production
ENV NODE_ENV=production WEB_DIST=/app/apps/instructor-web/dist
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates libreoffice-writer fonts-liberation2 fonts-crosextra-carlito \
    && rm -rf /var/lib/apt/lists/* \
    && npm ci --omit=dev -w apps/server -w apps/instructor-web -w packages/shared \
    && npm cache clean --force
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --from=build /app/apps/instructor-web/dist apps/instructor-web/dist
USER node
CMD ["node", "apps/server/dist/apps/server/main.js"]
