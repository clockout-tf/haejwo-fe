FROM node:26.13.1-bookworm-slim AS lock-tools
WORKDIR /app
RUN npm install --global npm@12.2.3 --no-audit --no-fund \
    && test "$(node -p 'process.versions.node')" = 26.13.1 \
    && test "$(npm --version)" = 12.2.3

# 최초 lock 생성 전용: 실제 npm resolver 결과를 호스트에 내보낸다.
FROM lock-tools AS lock-resolve
COPY package.json .npmrc .node-version ./
COPY scripts/verify-dependencies.mjs scripts/verify-lock-origin.mjs ./scripts/
RUN npm install --package-lock-only --allow-remote=all --ignore-scripts --include=dev --include=optional --no-audit --no-fund \
    && node scripts/verify-dependencies.mjs --locked
FROM scratch AS lock-export
COPY --from=lock-resolve /app/package-lock.json /package-lock.json

FROM lock-tools AS deps
COPY package.json package-lock.json .npmrc .node-version ./
COPY scripts/verify-dependencies.mjs scripts/verify-lock-origin.mjs ./scripts/
RUN node scripts/verify-dependencies.mjs --locked && npm ci --include=dev --no-audit --no-fund

FROM deps AS build
COPY . ./
ARG NEXT_PUBLIC_LOCAL_TEST_LOGIN=false
ARG NEXT_PUBLIC_MASCOT_URL=
ENV NEXT_PUBLIC_LOCAL_TEST_LOGIN=$NEXT_PUBLIC_LOCAL_TEST_LOGIN NEXT_PUBLIC_MASCOT_URL=$NEXT_PUBLIC_MASCOT_URL
RUN npm run build

# 회원 앱 S3 정적 배포용 빌드
FROM deps AS static-build

COPY . ./

ARG SUPPORT_EMAIL=
ARG NEXT_PUBLIC_MASCOT_URL=

ENV SUPPORT_EMAIL=$SUPPORT_EMAIL
ENV NEXT_PUBLIC_MASCOT_URL=$NEXT_PUBLIC_MASCOT_URL

RUN npm run build:static \
    && test -f out/index.html \
    && test -f out/support/index.html \
    && test -f out/privacy/index.html \
    && test -f out/terms/index.html

# 정적 배포 산출물 추출 전용
FROM scratch AS static-export

COPY --from=static-build /app/out/ /

FROM deps AS operator-build
COPY . ./
RUN npm exec -- next build operator

FROM node:26.13.1-bookworm-slim AS operator-runner
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=operator-build --chown=node:node /app/operator/.next/standalone ./
COPY --from=operator-build --chown=node:node /app/operator/.next/static ./operator/.next/static
USER node
EXPOSE 3000
CMD ["node", "operator/server.js"]

FROM node:26.13.1-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
