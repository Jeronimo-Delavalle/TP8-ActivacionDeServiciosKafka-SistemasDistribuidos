FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY apps/demo-ui/package*.json ./apps/demo-ui/

RUN npm ci --workspaces --include-workspace-root

COPY . .

WORKDIR /app/apps/demo-ui

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]