FROM node:24-slim
WORKDIR /app
COPY battery_sense.js ./battery_sense.js
COPY battery_review ./battery_review
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production
CMD ["sh", "-c", "chown node:node /data && exec su -s /bin/sh node -c 'exec node battery_review/server.cjs'"]
