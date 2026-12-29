FROM rust:1.96-bookworm AS contract
WORKDIR /contract
RUN rustup target add wasm32v1-none
COPY contracts/ofelta-pooled/Cargo.toml contracts/ofelta-pooled/Cargo.lock ./
COPY contracts/ofelta-pooled/contracts ./contracts
RUN cargo build --locked --release --target wasm32v1-none

FROM node:22-bookworm-slim
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && mkdir /data && chown node:node /data
COPY backend/server.ts backend/escrow.ts ./
COPY --from=contract /contract/target/wasm32v1-none/release/ofelta_pooled.wasm /app/escrow.wasm
ENV OFELTA_ESCROW_WASM=/app/escrow.wasm
USER node
EXPOSE 8787
CMD ["node", "--experimental-strip-types", "server.ts", "--hackathon"]
