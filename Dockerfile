FROM node:22-alpine
WORKDIR /app
ENV MINDGRAPH_CONTAINER=1
COPY *.js server.mjs *.css index.html ./
COPY assets/logo.svg assets/*.woff2 assets/*-OFL.txt ./assets/
USER node
EXPOSE 5187
CMD ["node", "server.mjs"]
