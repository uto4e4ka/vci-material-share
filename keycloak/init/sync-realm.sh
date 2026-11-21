#!/bin/bash
# Доводит импортированный реалм Keycloak до состояния из .env:
#   * секреты клиентов (spring-backend и spring-backend-admin),
#   * redirect URI / web origin приложения под фактический адрес стенда.
#
# Зачем отдельный шаг: Keycloak при импорте не подставляет переменные окружения
# в JSON реалма, а хранить реальные секреты в resources/realm-export.json нельзя —
# файл лежит в git. Поэтому в реалме стоит заглушка CHANGE_ME_ON_DEPLOY,
# а реальные значения приходят отсюда и живут только в .env.
#
# Скрипт идемпотентен: его можно запускать на каждом `docker compose up`.
set -euo pipefail

KC=/opt/keycloak/bin/kcadm.sh
CFG=/tmp/kcadm.config
URL="${KEYCLOAK_INTERNAL_URL:-http://keycloak:8081}"
REALM="${KEYCLOAK_REALM:-material-share}"

echo "[init] ждём Keycloak и логинимся админом…"
for i in $(seq 1 60); do
  if "$KC" config credentials --server "$URL" --realm master \
      --user "$KEYCLOAK_ADMIN_USER" --password "$KEYCLOAK_ADMIN_PASSWORD" \
      --config "$CFG" >/dev/null 2>&1; then
    echo "[init] вход выполнен"
    break
  fi
  if [ "$i" = 60 ]; then
    echo "[init] не удалось войти в Keycloak"
    exit 1
  fi
  sleep 2
done

client_uuid() {
  "$KC" get clients -r "$REALM" -q "clientId=$1" \
    --fields id --format csv --noquotes --config "$CFG" | tail -1
}

set_secret() {
  local cid="$1" secret="$2" id
  id=$(client_uuid "$cid")
  if [ -z "$id" ]; then
    echo "[init] клиент $cid не найден"
    exit 1
  fi
  # Частичное обновление: остальные настройки клиента (мапперы, потоки) сохраняются
  "$KC" update "clients/$id" -r "$REALM" -s "secret=$secret" --config "$CFG"
  echo "[init] секрет клиента $cid обновлён"
}

set_secret "$KEYCLOAK_CLIENT_ID" "$KEYCLOAK_CLIENT_SECRET"
set_secret "$KEYCLOAK_ADMIN_CLIENT_ID" "$KEYCLOAK_ADMIN_CLIENT_SECRET"

ID=$(client_uuid "$KEYCLOAK_CLIENT_ID")
"$KC" update "clients/$ID" -r "$REALM" --config "$CFG" \
  -s "redirectUris=[\"$APP_ORIGIN/callback\"]" \
  -s "webOrigins=[\"$APP_ORIGIN\"]"
echo "[init] redirect URI: $APP_ORIGIN/callback"

echo "[init] готово"
