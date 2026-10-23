# vci-material-share

## Запуск через Docker

Нужен только Docker (Docker Desktop на Windows и macOS). Из корня репозитория:

```bash
docker compose up -d --build
```

Первый запуск занимает несколько минут: собираются образы бэкенда и фронтенда.

| Сервис | Адрес |
|---|---|
| Приложение (фронтенд) | http://localhost:3000 |
| API бэкенда | http://localhost:8080/api/v1 (с фронтенда — через `/api`) |
| Keycloak, админка | http://localhost:8081/admin — `admin` / `admin`, realm `material-share` |
| Postgres | `localhost:5432`, база `app`, `postgres` / `postgres` |

Регистрация нового пользователя — кнопка «Зарегистрироваться» на стартовой странице.

### Если порт 5432 занят

Если на машине уже установлен PostgreSQL, пробросьте контейнерный Postgres на другой порт:

```bash
POSTGRES_PORT=5433 docker compose up -d --build
```

На Windows (PowerShell): `$env:POSTGRES_PORT=5433; docker compose up -d --build`. Бэкенд внутри Docker это не затрагивает.

### Полезные команды

```bash
docker compose logs -f backend        # логи бэкенда
docker compose up -d --build backend  # пересобрать бэкенд после изменений
docker compose down                   # остановить, данные сохранятся
docker compose down -v                # остановить и удалить данные (БД и Keycloak)
```

Realm Keycloak импортируется из `resources/realm-export.json` только при первом запуске, пока тома `keycloak_data` нет. Чтобы применить изменения в этом файле, выполните `docker compose down -v`.

## Локальная разработка

Можно поднять в Docker только инфраструктуру, а бэкенд и фронтенд запускать локально:

```bash
docker compose up -d postgres keycloak
```

```bash
cd backend && mvn spring-boot:run
```

```bash
cd frontend && npm ci && npm run dev
```

Фронтенд в режиме разработки открывается на http://localhost:3000 и проксирует `/api` на `localhost:8080`.

## Тема Keycloak

Исходники страницы входа лежат в `frontend/keycloakify-starter`. После изменений пересоберите тему и обновите файл, который подключается в Keycloak:

```bash
cd frontend/keycloakify-starter && npm ci && npm run build-keycloak-theme
cp dist_keycloak/materialshare-theme.jar ../../keycloak/providers/
docker compose restart keycloak
```
