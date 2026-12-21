# API авторизации и регистрации

Документ описывает endpoint’ы `AuthController`. Все пути приведены относительно
адреса backend-сервера. Актуальная машиночитаемая спецификация — Swagger UI
(`/docs`) и OpenAPI JSON (`/v3/api-docs`).

## Кратко о сценарии

1. Пользователь проходит вход через Keycloak. Получение authorization code
   выполняется вне `AuthController` (отдельного endpoint’а начала входа в этом
   контроллере нет).
2. Frontend передает выданный Keycloak authorization code в
   `POST /api/v1/auth/callback`.
3. Backend обменивает code на токены и устанавливает `ACCESS_TOKEN` и, если
   Keycloak вернул его, `REFRESH_TOKEN` в HTTP-only cookies.
4. После этого frontend отправляет запросы с cookies. Защищённые endpoint’ы
   читают JWT из cookie `ACCESS_TOKEN`. Если access token истёк, фильтр пытается
   обновить его по `REFRESH_TOKEN`; при успешном обновлении ответ содержит новые
   `Set-Cookie`.
5. Frontend передает профиль пользователя в `POST /api/v1/auth/register`.

Для cross-origin запросов frontend должен отправлять cookies (например,
`credentials: "include"` в Fetch API). Backend включает credentials в CORS, но
в текущей конфигурации разрешает origin `http://localhost:3000`.

Защищённые endpoint’ы без валидного JWT возвращают `401`. Формат прикладных
ошибок: `{"error":"КОД","message":"..."}`; ошибок Bean Validation —
`{"error":"VALIDATION_ERROR","fields":{"поле":"сообщение"}}`.

## `POST /api/v1/auth/callback`

Публичный endpoint. Обменивает authorization code на токены Keycloak. Токены в
JSON-ответе не возвращаются: backend сохраняет их в cookies.

### Входные параметры

| Имя    | Расположение | Тип    | Обязательный | Описание                                                |
| ------ | ------------ | ------ | ------------ | ------------------------------------------------------- |
| `code` | query        | string | Да           | Одноразовый authorization code, полученный от Keycloak. |

При обмене backend также передает Keycloak `client_id`, `client_secret` и
настроенный `app.frontend.callback-uri` как `redirect_uri`. Значение
`redirect_uri` должно соответствовать URI, с которым был получен code.

### Успешный ответ

**200 OK**, пустое тело, заголовки `Set-Cookie`:

```http
Set-Cookie: ACCESS_TOKEN=<token>; Path=/; Max-Age=300; HttpOnly; SameSite=Lax
Set-Cookie: REFRESH_TOKEN=<token>; Path=/; Max-Age=1800; HttpOnly; SameSite=Lax
```

Фактические атрибуты зависят от конфигурации:

| Cookie          | Срок по умолчанию | Настройка              |
| --------------- | ----------------- | ---------------------- |
| `ACCESS_TOKEN`  | 300 секунд        | `AUTH_ACCESS_MAX_AGE`  |
| `REFRESH_TOKEN` | 1800 секунд       | `AUTH_REFRESH_MAX_AGE` |

Обе cookie имеют `Path=/` и `HttpOnly`. `Secure` по умолчанию выключен и
настраивается через `AUTH_COOKIE_SECURE`; `SameSite` по умолчанию `Lax` и
настраивается через `AUTH_COOKIE_SAME_SITE`. В production следует включить
`Secure` при использовании HTTPS. Если Keycloak не вернул refresh token,
backend устанавливает только `ACCESS_TOKEN`.

### Ошибки

| HTTP-код           | Когда возникает                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `400 Bad Request`  | Не передан обязательный query-параметр `code` либо запрос невозможно разобрать.                           |
| `401 Unauthorized` | Не удалось обменять code на токены либо Keycloak не вернул `access_token`.                               |

## `POST /api/v1/auth/register`

Создает локальную учетную запись пользователя. Endpoint требует валидный JWT в
cookie `ACCESS_TOKEN` (без него — `401`).

### Тело запроса

```json
{
  "full_name": "Тестовый пользователь",
  "phone": "+7 000 000-00-00"
}
```

| Поле        | Тип    | Обязательное | Правила                                                                                              |
| ----------- | ------ | ------------ | ---------------------------------------------------------------------------------------------------- |
| `full_name` | string | Да           | Не должно быть пустым или состоять только из пробелов.                                               |
| `phone`     | string | Да           | Не должно быть пустым. Допустимые символы: цифры, пробелы, `+`, `-`, `(`, `)` и `.`; длина 7–20.     |

Email и Keycloak ID не передаются в теле: они берутся соответственно из claims
`email` и `sub` JWT. Для регистрации у токена должен быть непустой `email`, а
`sub` должен быть UUID, поскольку он сохраняется как Keycloak ID. Неизвестные
поля тела отклоняются с `400` (`fail-on-unknown-properties: true`).

### Успешный ответ

**201 Created**. Тело — созданный пользователь:

```json
{
  "id": "ebd51131-b57a-4ea3-9fc9-58f29c39ed44",
  "is_admin": false,
  "keycloak_id": "d822bd45-f863-4c7e-8ecf-f6e4e906af35",
  "phone": "+7 000 000-00-00",
  "email": "user@example.com",
  "full_name": "Тестовый пользователь",
  "company_name": [],
  "created_at": "2026-10-21T12:00:00Z"
}
```

Значения `id` и `keycloak_id` — UUID в строковом представлении. `created_at` —
дата и время создания в ISO-формате; конкретное смещение зависит от окружения.
`company_name` — список организаций пользователя (объекты), а не строка.

### Ошибки

| HTTP-код           | Когда возникает                                                                                      | Формат ответа                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `400 Bad Request`  | Ошибка валидации `full_name` или `phone`; неверный UUID в `sub`; неизвестное поле в теле.            | Для ошибок полей: `{"error":"VALIDATION_ERROR","fields":{...}}`. Для остальных — `ErrorResponse`.                               |
| `401 Unauthorized` | Не предоставлен JWT либо в нем отсутствует `sub`.                                                    | Сообщения `Отсутствует токен` / `Токен не содержит sub`.                                                                         |
| `409 Conflict`     | Пользователь уже зарегистрирован, email или телефон занят; также если в JWT отсутствует email.       | `{"error":"VALIDATION_ERROR","message":"<описание причины>"}`.                                                                   |

Ключи `fields` соответствуют именам свойств Java (`fullName`, `phone`), хотя
названия полей в JSON-запросе — `full_name` и `phone`.

## `GET /api/v1/auth/me`

Требует JWT в cookie `ACCESS_TOKEN`. Возвращает состояние текущего пользователя:

- `email`, `name` — claims JWT;
- `registered` — создан ли локальный профиль;
- `user` — профиль (`UserDto`), если он зарегистрирован.

Без JWT или без `sub` — `401`.

## `POST /api/v1/auth/logout`

Публичный endpoint. Если передана cookie `REFRESH_TOKEN`, завершает сессию в
Keycloak (ошибка Keycloak не блокирует выход). В любом случае очищает cookie
`ACCESS_TOKEN` и `REFRESH_TOKEN`. Ответ — **204 No Content** с заголовками
`Set-Cookie`, обнуляющими cookies.

## Проверка через curl

Обмен code (cookie сохраняются в файл для последующего запроса):

```bash
curl -i -c cookies.txt \
  -X POST 'http://localhost:8080/api/v1/auth/callback?code=<authorization_code>'
```

Регистрация с сохраненными cookies:

```bash
curl -i -b cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{
    "full_name": "Тестовый пользователь",
    "phone": "+7 000 000-00-00"
  }' \
  'http://localhost:8080/api/v1/auth/register'
```
