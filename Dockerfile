FROM oven/bun:1

WORKDIR /app

# Install dependencies first so this layer is cached when only source changes.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Copy the rest of the application.
COPY . .

ENV NODE_ENV=production

EXPOSE 4000

CMD ["bun", "run", "src/server.ts"]
