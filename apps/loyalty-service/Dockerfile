FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY apps/loyalty-service/package*.json ./apps/loyalty-service/
COPY libs/contracts/package*.json ./libs/contracts/
COPY libs/kafka-toolkit/package*.json ./libs/kafka-toolkit/

RUN npm ci --workspaces --include-workspace-root

COPY . .

RUN npm run build --workspace=@activation-poc/contracts \
 && npm run build --workspace=@activation-poc/kafka-toolkit

WORKDIR /app/apps/loyalty-service

RUN npm run build

CMD ["node", "dist/main.js"]
