# Build do front (precisa das devDependencies) e imagem final só com o necessário.
FROM node:24-slim AS build
WORKDIR /srv
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm typecheck && pnpm test && pnpm build && pnpm prune --prod

FROM node:24-slim
RUN useradd --system --uid 10001 --no-create-home app && mkdir /data && chown 10001:10001 /data
WORKDIR /srv
COPY --from=build /srv/node_modules ./node_modules
COPY --from=build /srv/dist ./dist
COPY package.json ./
COPY server ./server
ARG GIT_COMMIT=dev
ENV GIT_COMMIT=${GIT_COMMIT} NODE_ENV=production CARDIO_DADOS=/data CARDIO_WEB=/srv/dist PORT=8787 HOME=/tmp
USER 10001
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 CMD ["node", "-e", "fetch('http://127.0.0.1:8787/api/saude').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server/main.ts"]
