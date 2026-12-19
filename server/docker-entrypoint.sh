#!/bin/sh
set -eu

# Railway mounts persistent volumes as root:root, while the app runs as the
# unprivileged `node` user. Fix ownership of the storage directory on boot,
# then drop privileges before starting the server.
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$STORAGE_DIR"
  chown -R node:node "$STORAGE_DIR"
  exec su-exec node "$@"
fi

exec "$@"
