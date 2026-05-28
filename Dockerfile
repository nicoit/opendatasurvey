FROM node:22-alpine AS builder

ENV LANG=en_US.UTF-8 \
    APP_DIR=/srv/app

WORKDIR ${APP_DIR}

RUN apk add --no-cache \
    build-base \
    python3 \
    linux-headers \
    git

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine

ENV LANG=en_US.UTF-8 \
    APP_DIR=/srv/app \
    NODE_ENV=production

WORKDIR ${APP_DIR}

RUN apk add --no-cache \
    bash \
    gettext \
    ca-certificates \
    libpq \
    postgresql-client

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder ${APP_DIR}/census/static/scripts/compiled ./census/static/scripts/compiled
COPY --from=builder ${APP_DIR}/census/static/css/site.css ./census/static/css/site.css
COPY . .

EXPOSE 5000

CMD ["npm", "start"]
