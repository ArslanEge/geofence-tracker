FROM golang:1.23-alpine AS build
WORKDIR /app
COPY . .
RUN go mod tidy
RUN go build -o simulator .

FROM alpine:3.20
WORKDIR /app
COPY --from=build /app/simulator .
CMD ["./simulator"]
