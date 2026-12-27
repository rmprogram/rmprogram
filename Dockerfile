# Un solo contenedor con la web, la API y el bot.
FROM node:22-slim
WORKDIR /app
RUN npm install -g pnpm@10.28.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm build
ENV NODE_ENV=production
USER node
CMD ["bash", "scripts/produccion.sh"]
