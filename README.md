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
| Swagger UI (OpenAPI) | http://localhost:8080/docs |
| OpenAPI JSON | http://localhost:8080/v3/api-docs |
| Keycloak, админка | http://localhost:8081/admin — `admin` / `admin`, realm `material-share` |
| Postgres | `localhost:5432`, база `app`, `postgres` / `postgres` |
| MinIO, консоль | http://localhost:9001 — `minioadmin` / `minioadmin123` |
| MinIO, S3 API | http://localhost:9000, бакет `product-images` (публичное чтение) |

Регистрация нового пользователя — кнопка «Зарегистрироваться» на стартовой странице.

### Документация API (Swagger/OpenAPI)

- **Swagger UI:** http://localhost:8080/docs (на стенде — `<адрес стенда>/docs`)
- **OpenAPI JSON:** http://localhost:8080/v3/api-docs (на стенде — `<адрес стенда>/v3/api-docs`)

Спецификация покрывает все эндпоинты бэкенда: метод и путь, тело/параметры, ответы успеха и ошибок,
права и требования к входу.

Авторизация в Swagger UI — через cookies стенда: сначала войдите в приложение на том же домене
(или выполните вход через Keycloak), затем откройте Swagger UI. Защищённые операции читают JWT из
httpOnly-cookie `ACCESS_TOKEN`; без входа они возвращают `401`. Вручную вводить токен в Swagger UI
не нужно.

Организационный контекст задаётся необязательным заголовком `X-Organization-Id`; без него операции
выполняются в личном контексте пользователя. Администратор на продуктовых операциях получает `403`,
чужой или несуществующий объект — `404`. Формат прикладных ошибок:
`{"error":"КОД","message":"..."}`; ошибки Bean Validation:
`{"error":"VALIDATION_ERROR","fields":{...}}`.

### MinIO

Бакет `product-images` создаётся автоматически сервисом `minio-init` при каждом `up`,
объекты в нём доступны анонимно на чтение:
`http://localhost:9000/product-images/<имя-файла>`.

Логин/пароль и имя бакета задаются в `.env` (`MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`,
`MINIO_BUCKET_NAME`). Официальные образы `minio/minio` удалены с Docker Hub, а
`quay.io/minio/minio` требует `docker login`, поэтому в compose используется
закреплённое зеркало `ghcr.io/coollabsio/minio` того же релиза.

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

Поднимаем в Docker только инфраструктуру (Postgres, Keycloak, MinIO), а бэкенд и
фронтенд запускаем локально:

```bash
docker compose -f docker-compose.dev.yaml up -d
```

Файл `docker-compose.dev.yaml` не содержит `backend` и `frontend` и наследует
остальные сервисы из `docker-compose.yaml` через `extends`, так что образы,
healthcheck'и и тома не расходятся. Проект и тома те же, что у основного файла:
данные между запусками общие.

```bash
cd backend && mvn spring-boot:run
```

Из IDE: рабочая директория — `backend/` (или корень репозитория), Run/Debug как
обычно. Бэкенд сам читает `.env` из корня репозитория (`spring.config.import`
в `application.yaml`). Формат — как у properties: без `export`, кавычек и
комментариев в строке значения; переменные окружения при этом имеют приоритет
над файлом. Значений по умолчанию в `application.yaml` нет: все переменные
обязательны, полный список — в `.env.example`.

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
