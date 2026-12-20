FROM node:22-alpine

WORKDIR /app

# su-exec lets the entrypoint drop root privileges after fixing volume ownership.
RUN apk add --no-cache su-exec

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY data ./data
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data
ENV STORAGE_DIR=/app/storage

# Uploads from restrictive filesystems (e.g. Android shared storage) can
# preserve 0660-style modes that the unprivileged `node` user cannot read.
RUN chmod -R a+rX /app/src /app/data \
  && mkdir -p /app/storage \
  && chown -R node:node /app/storage \
  && chmod +x /usr/local/bin/docker-entrypoint.sh

# The container starts as root so the entrypoint can chown the Railway volume,
# then immediately drops privileges to the unprivileged `node` user.
EXPOSE 3000

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "src/index.js"]
