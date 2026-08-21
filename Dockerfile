# syntax=docker/dockerfile:1

FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 8081 19000 19001 19002

ENV EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0 \
	REACT_NATIVE_PACKAGER_HOSTNAME=0.0.0.0 \
	EXPO_PUBLIC_API_URL=http://localhost:8080

CMD ["npx", "expo", "start", "--lan", "--port", "8081"]
