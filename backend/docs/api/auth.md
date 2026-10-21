# API авторизации и регистрации

Документ описывает endpoint’ы `AuthController`. Все пути приведены относительно
адреса backend-сервера.

## Кратко о сценарии

1. Пользователь проходит вход через Keycloak. Получение authorization code
   выполняется вне `AuthController` (отдельного endpoint’а начала входа в этом
   контроллере нет).
2. Frontend передает выданный Keycloak authorization code в
   `POST /api/v1/auth/callback`.
3. Backend обменивает code на токены и устанавливает `ACCESS_TOKEN` и, если
   Keycloak вернул его, `REFRESH_TOKEN` в HTTP-only cookies.
4. После этого frontend отправляет запросы с cookies. При регистрации backend
   использует JWT из `ACCESS_TOKEN`, а email и Keycloak ID берет из его claims.
5. Frontend передает профиль пользователя в `POST /api/v1/auth/register`.

Для cross-origin запросов frontend должен отправлять cookies (например,
`credentials: "include"` в Fetch API). Backend включает credentials в CORS, но
в текущей конфигурации разрешает origin `http://localhost:3000`.

## `POST /api/v1/auth/callback`

Обменивает authorization code на токены Keycloak. Токены в JSON-ответе не
возвращаются: backend сохраняет их в cookies.

### Входные параметры

Параметр передается в query string:

| Имя    | Расположение | Тип    | Обязательный | Описание                                                |
| ------ | ------------ | ------ | ------------ | ------------------------------------------------------- |
| `code` | query        | string | Да           | Одноразовый authorization code, полученный от Keycloak. |

Пример запроса:

```http
POST /api/v1/auth/callback?code=<authorization_code>
```

Тело запроса не требуется. При обмене backend также передает Keycloak `client_id`,
`client_secret` и настроенный `app.frontend.callback-uri` как `redirect_uri`.
Значение `redirect_uri` должно соответствовать URI, с которым был получен code.

### Успешный ответ

**200 OK**, пустое тело.

Ответ содержит заголовки `Set-Cookie`:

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
`Secure` при использовании HTTPS.

Если Keycloak не вернул refresh token, backend устанавливает только
`ACCESS_TOKEN`.

### Ошибки

| HTTP-код           | Когда возникает                                                                                                                                                                                 | Формат ответа                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `400 Bad Request`  | Не передан обязательный query-параметр `code` либо запрос невозможно разобрать.                                                                                                                 | Формат стандартной ошибки Spring; не является отдельным контрактом `AuthController`. |
| `401 Unauthorized` | Не удалось обменять code на токены либо Keycloak не вернул `access_token`. Причиной также могут быть просроченный/неверный code, несовпадающий `redirect_uri` или ошибка конфигурации Keycloak. | Ошибка Spring `ResponseStatusException`; тело формирует Spring.                      |

При ошибке обмена контроллер возвращает сообщение `Не удалось обменять code на
токены`; если ответ Keycloak не содержит access token — `Keycloak не вернул
access_token`. Конкретная сериализация тела ошибки зависит от настроек Spring.

## `POST /api/v1/auth/register`

Создает локальную учетную запись пользователя. Endpoint требует валидный JWT,
который контроллер получает из `ACCESS_TOKEN` cookie.

### Заголовки и аутентификация

| Заголовок      | Значение                                                    |
| -------------- | ----------------------------------------------------------- |
| `Content-Type` | `application/json`                                          |
| `Cookie`       | `ACCESS_TOKEN=<JWT>` (устанавливается callback endpoint’ом) |

Если access token истек, cookie-фильтр пытается обновить его по
`REFRESH_TOKEN`. При успешном обновлении ответ может также содержать новые
`Set-Cookie`.

### Тело запроса

```json
{
  "full_name": "Иван Иванов",
  "phone": "+7 900 123-45-67",
  "company_name": "ООО Пример",
  "role": "seller"
}
```

| Поле           | Тип               | Обязательное | Правила                                                                                                                                                                                     |
| -------------- | ----------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `full_name`    | string            | Да           | Не должно быть пустым или состоять только из пробелов.                                                                                                                                      |
| `phone`        | string            | Да           | Не должно быть пустым. Допустимые символы: цифры, пробелы, `+`, `-`, `(`, `)` и `.`; длина — 7–20 символов.                                                                                 |
| `company_name` | string или `null` | Нет          | Дополнительное название компании.                                                                                                                                                           |
| `role`         | string или `null` | Нет          | Роль пользователя: `seller`, `buyer`, `both` или `admin`. Если не указана или равна `null`, используется `both`. Значение нормализуется к верхнему регистру, поэтому регистр букв не важен. |

Email и Keycloak ID не передаются в теле: они берутся соответственно из claims
`email` и `sub` JWT. Для регистрации у токена должен быть непустой `email`, а
`sub` должен быть UUID, поскольку он сохраняется как Keycloak ID.

### Успешный ответ

**201 Created**. Тело — созданный пользователь:

```json
{
  "id": "ebd51131-b57a-4ea3-9fc9-58f29c39ed44",
  "keycloak_id": "d822bd45-f863-4c7e-8ecf-f6e4e906af35",
  "role": "seller",
  "phone": "+7 900 123-45-67",
  "email": "ivan@example.com",
  "full_name": "Иван Иванов",
  "company_name": "ООО Пример",
  "created_at": "2026-10-21T12:00:00Z"
}
```

Значения `id` и `keycloak_id` — UUID в строковом представлении. `created_at` —
дата и время создания в ISO-формате; конкретное смещение зависит от окружения.
Поле `role` в ответе имеет нижний регистр. `keycloak_id`, `full_name` и
`company_name` используют snake_case, как показано в примере.

### Ошибки

| HTTP-код           | Когда возникает                                                                                      | Формат ответа                                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400 Bad Request`  | Ошибка валидации `full_name` или `phone`; либо передана недопустимая роль.                           | Для ошибок полей: `{"error":"VALIDATION_ERROR","fields":{"fullName":"Полное имя обязательно","phone":"Телефон обязателен"}}`. Для некорректной роли: `ErrorResponse` с `error: "INVALID_ENUM_VALUE"` и текстом `message`. |
| `401 Unauthorized` | Не предоставлен JWT либо в нем отсутствует `sub`.                                                    | Для отсутствующего JWT сообщение `Отсутствует токен`; для отсутствующего `sub` — `Токен не содержит sub`. Формат тела формирует Spring.                                                                                   |
| `409 Conflict`     | Email или телефон уже зарегистрирован; также этот статус используется, если в JWT отсутствует email. | `{"error":"VALIDATION_ERROR","message":"<описание причины>"}`.                                                                                                                                                            |

Пример ответа при ошибке валидации:

```json
{
  "error": "VALIDATION_ERROR",
  "fields": {
    "fullName": "Полное имя обязательно",
    "phone": "Некорректный формат телефона"
  }
}
```

Ключи `fields` соответствуют именам свойств Java (`fullName`, `phone`), хотя
названия полей в JSON-запросе — `full_name` и `phone`.

Пример ответа при повторном email или телефоне:

```json
{
  "error": "VALIDATION_ERROR",
  "message": "User with email: ivan@example.com already exists"
}
```

Для отсутствующего email в JWT используется тот же формат `ErrorResponse` и
HTTP-код `409`; сообщение: `Токен не содержит email — проверьте scope в Keycloak`.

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
    "full_name": "Иван Иванов",
    "phone": "+7 900 123-45-67",
    "company_name": "ООО Пример",
    "role": "seller"
  }' \
  'http://localhost:8080/api/v1/auth/register'
```
