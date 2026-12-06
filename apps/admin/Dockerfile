# Build context = repo root (needs packages/ui):
#   docker build -f apps/admin/Dockerfile -t taskboard-admin .
FROM node:20-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
RUN npm ci
COPY . .
RUN npm run build -w apps/admin

FROM nginx:alpine
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/admin/dist /usr/share/nginx/html/admin
EXPOSE 80
