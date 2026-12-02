FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY apps/activation-api/package*.json ./apps/activation-api/
COPY libs/contracts/package*.json ./libs/contracts/
COPY libs/kafka-toolkit/package*.json ./libs/kafka-toolkit/

RUN npm ci --workspaces --include-workspace-root

COPY . .

# Las apps importan @activation-poc/* desde dist/, así que las libs se compilan primero.
RUN npm run build --workspace=@activation-poc/contracts \
 && npm run build --workspace=@activation-poc/kafka-toolkit

WORKDIR /app/apps/activation-api

RUN npm run build

EXPOSE 3000

CMD ["node", "dist/main.js"]