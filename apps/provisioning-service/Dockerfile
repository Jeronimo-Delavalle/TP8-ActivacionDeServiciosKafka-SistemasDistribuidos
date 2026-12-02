FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY apps/provisioning-service/package*.json ./apps/provisioning-service/
COPY libs/contracts/package*.json ./libs/contracts/
COPY libs/kafka-toolkit/package*.json ./libs/kafka-toolkit/

RUN npm ci --workspaces --include-workspace-root

COPY . .

# Las apps importan @activation-poc/* desde dist/, así que las libs se compilan primero.
RUN npm run build --workspace=@activation-poc/contracts \
 && npm run build --workspace=@activation-poc/kafka-toolkit

WORKDIR /app/apps/provisioning-service

RUN npm run build

CMD ["node", "dist/main.js"]