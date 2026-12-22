# Build context: SageantFrontend
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# no VITE_API_URL here, so the app calls /api on its own address and nginx forwards it to the API
RUN npm run build

FROM nginx:alpine
# nginx.conf is mounted by docker-compose.yml
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
