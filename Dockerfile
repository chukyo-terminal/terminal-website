# ビルド環境
FROM node:krypton-trixie@sha256:be40f6a87b9b22215ddb20da0a2320a5c6d583fe3ee3b0024d9fa4f05b40c8fd AS builder

WORKDIR /app

COPY package.json pnpm-*.yaml ./
RUN apt-get update && apt-get install -y libgssapi-krb5-2 libpq-dev python3 g++ make
# 実行環境には、Kerberos のチケットの検証に使うライブラリが含まれないため、コピーするものを集める
RUN mkdir /opt/krb5 && for name in gssapi_krb5.so.2 krb5.so.3 k5crypto.so.3 krb5support.so.0 com_err.so.2 keyutils.so.1; do \
      cp -L /usr/lib/*-linux-gnu/lib$name /opt/krb5/ || exit 1; \
    done
RUN npm install -g pnpm
RUN pnpm install --frozen-lockfile

ENV PORT=3000

COPY . .

ARG NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

RUN pnpm run build


# 実行環境
FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:bb6b03d81066993293a10feda7250e8e1cc034035fe9b61cfceededa7c8bf04d AS runner

WORKDIR /app

ENV PORT=3000
ENV LD_LIBRARY_PATH=/opt/krb5

COPY --from=builder /opt/krb5 /opt/krb5
COPY krb5.conf /etc/krb5.conf
COPY --from=builder --chown=nonroot:nonroot /app/.next/standalone ./
COPY --from=builder --chown=nonroot:nonroot /app/.next/static ./.next/static
COPY --from=builder --chown=nonroot:nonroot /app/public ./public
COPY --from=builder --chown=nonroot:nonroot /app/drizzle ./drizzle

USER nonroot
EXPOSE ${PORT}

CMD ["server.js"]
