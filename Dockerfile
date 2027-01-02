# Mantenha as versões de Node e pnpm alinhadas ao mise.toml.
FROM node:26.15.1-bookworm-slim AS base
WORKDIR /app

FROM base AS tooling
RUN npm install --global pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM tooling AS build
RUN HUSKY=0 pnpm install --frozen-lockfile
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src/ ./src/
RUN pnpm build

FROM tooling AS production-deps
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/build ./build
USER node
EXPOSE 3000
CMD ["node", "build/main.js"]
