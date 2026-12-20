FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p database && chown node:node database
COPY *.js *.html ./
COPY public ./public
COPY sql ./sql
ENV NODE_ENV=production PORT=8080
USER node
VOLUME ["/app/database"]
EXPOSE 8080
CMD ["node","server.js"]
