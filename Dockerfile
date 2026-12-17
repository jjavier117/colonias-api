FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

# Incluye src/openapi.yaml (el contrato que se sirve en /spec y /docs)
COPY src ./src

ENV PORT=3000
EXPOSE 3000

USER node

CMD ["node", "src/index.js"]
