FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY config ./config
COPY content ./content
COPY data ./data
COPY public ./public
COPY src ./src
COPY scripts ./scripts
EXPOSE 8787
CMD ["node", "src/server.mjs"]
