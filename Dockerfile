# syntax=docker/dockerfile:1

ARG NODE_VERSION=22.16.0
FROM node:${NODE_VERSION}-alpine as base
RUN apk update
RUN apk add git
WORKDIR /usr/src/app

FROM base as deps

RUN npm install -g npm@11

COPY package.json package-lock.json ./

RUN npm install --frozen-lockfile

FROM deps as build

COPY . .
RUN npm run build

FROM base as final
ENV NODE_ENV production

USER node
COPY package.json .

COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY --from=build /usr/src/app/dist ./dist

EXPOSE ${APP_PORT:-3001}
CMD ["npm", "run", "start:prod"]
