ARG NODE_IMAGE=node:26-alpine
FROM ${NODE_IMAGE}
USER root
WORKDIR /
RUN node --input-type=module -e "import { DatabaseSync } from 'node:sqlite'; new DatabaseSync(':memory:').close()"
COPY generated/server /server
COPY dist/index.html /dist/index.html
ENV DATA_DIR=/data
EXPOSE 8080
ENTRYPOINT ["/server"]
