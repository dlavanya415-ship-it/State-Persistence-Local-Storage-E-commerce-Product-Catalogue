# Stage 1: Verify, test, and build static production bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .
RUN npm run lint && npm test -- --run && npm run build

# Stage 2: Least-privilege unprivileged static runtime
FROM nginxinc/nginx-unprivileged:1.27-alpine
USER 101:101

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
