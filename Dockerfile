ARG NODE_IMAGE=node:26-alpine
FROM ${NODE_IMAGE} AS runtime
USER root
RUN mkdir -p /runtime/lib /runtime/usr/lib /runtime/usr/local/bin && \
    cp /usr/local/bin/node /runtime/usr/local/bin/ && \
    cp -L /lib/ld-musl-*.so.1 /lib/libc.musl-*.so.1 /runtime/lib/ && \
    cp -L /usr/lib/libstdc++.so.6 /usr/lib/libgcc_s.so.1 /usr/lib/libatomic.so.1 /runtime/usr/lib/

FROM scratch
COPY --from=runtime /runtime/ /
COPY generated/server /server
COPY dist/index.html /dist/index.html
ENV DATA_DIR=/data PATH=/usr/local/bin
EXPOSE 8080
ENTRYPOINT ["/server"]
