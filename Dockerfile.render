# Imagen para Render: un solo servicio con la API y el frontend.
# Con Docker Compose se siguen usando backend/Dockerfile y frontend/Dockerfile.
FROM node:22-alpine

WORKDIR /app

COPY backend/package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY backend/src ./src
COPY frontend/*.html frontend/*.css frontend/*.js ./public/
COPY db/init.sql ./init.sql

ENV NODE_ENV=production \
    STATIC_DIR=/app/public \
    INIT_SQL=/app/init.sql

USER node

CMD ["node", "src/index.js"]
