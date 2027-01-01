# X (旧Twitter) の API v2 のモックサーバー (X 公式の https://github.com/xdevplatform/playground)。
# イメージが配布されていないため、ソースからビルドする。
FROM golang:1.26-trixie AS builder

# v1.2.2
ADD https://github.com/xdevplatform/playground.git#78847a302ae757bf7540a4c86d6502e2f8e51913 /src
WORKDIR /src

# 投稿の文字数をバイト数で数えていて、日本語は 93 文字までしか投稿できないため、X と同じ数え方に置き換える
COPY weighted_length.go internal/playground/
RUN sed -i 's/if len(text) > MaxTweetLength {/if weightedLength(text) > MaxTweetLength {/' internal/playground/handlers_unified.go \
    && grep -q 'weightedLength(text)' internal/playground/handlers_unified.go
RUN CGO_ENABLED=0 go build -trimpath -o /playground ./cmd/playground


FROM gcr.io/distroless/static-debian13:nonroot

COPY --from=builder /playground /playground

EXPOSE 8080

ENTRYPOINT ["/playground"]
CMD ["start", "--host", "0.0.0.0"]
