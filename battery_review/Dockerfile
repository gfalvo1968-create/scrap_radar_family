FROM node:24-slim
WORKDIR /app
COPY battery_sense.js ./battery_sense.js
COPY battery_review ./battery_review
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production
CMD ["node", "battery_review/server.cjs"]
