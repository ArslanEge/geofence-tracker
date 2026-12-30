# GeoFence Tracker

Gercek zamanli arac/cihaz takibi ve geofencing platformu. Go ogrenmek ve
portfolyo olarak sergilemek icin gelistiriliyor.

## Durum: Faz 1 - proje iskeleti

- backend/    -> Go (chi + pgx + sqlc), modular monolith
- simulator/  -> Go, MQTT uzerinden sahte GPS verisi uretecek
- frontend/   -> React + TypeScript (MapLibre GL JS + Terra Draw)
- migrations/ -> goose migration dosyalari
- docker-compose.yml -> PostgreSQL+PostGIS ve Mosquitto (MQTT broker)

## Calistirmak icin gereken araclar (henuz kurulu degil)

- Go 1.23+        -> https://go.dev/dl/
- Docker Desktop  -> https://www.docker.com/products/docker-desktop/
- Node.js (kurulu)

## Fazlar

| Faz | Icerik |
|---|---|
| 0 | Teknoloji kararlari |
| 1 | Proje iskeleti (bu commit) |
| 2 | Auth (kayit/giris, JWT) |
| 3 | Device + Geofence CRUD, harita + polygon/rota cizimi |
| 4 | Simulator + MQTT telemetri |
| 5 | Canli takip (WebSocket) |
| 6 | Geofence ihlal/alarm motoru |
| 7 | Konum gecmisi |
| 8 | Polish + Hetzner deploy |
