# Die Pakete enthalten nur JavaScript, deshalb reicht ein Durchlauf für alle Prozessortypen.
FROM --platform=$BUILDPLATFORM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
 && rm -rf node_modules/three/src node_modules/three/examples node_modules/three/build/three.webgpu* node_modules/three/build/three.tsl* node_modules/three/build/three.nodes* node_modules/three/build/three.cjs

FROM node:22-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json LICENSE ./
COPY server ./server
COPY shared ./shared
COPY public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server/index.js"]
