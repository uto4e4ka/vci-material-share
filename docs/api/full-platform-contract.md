# MaterialShare · API платформы

Префикс всех путей — `/api/v1`. Формат — JSON, даты и время ISO 8601, `deadline_at` с часовым смещением.
Идентификаторы — UUID, у категорий — целые числа. В таблицах `?` означает необязательное поле.
По умолчанию успешный ответ имеет код 200. Фильтры статусов и ролей по умолчанию равны `all`.

Вход через cookie `ACCESS_TOKEN` с обновлением через `REFRESH_TOKEN`. Гостю открыт только поиск предложений.
Карта, главная, закупки, заказы и сделки принимают `X-Organization-Id`. Без заголовка владелец — пользователь,
с заголовком — выбранная организация. Участники равноправны. Администратор не изменяет бизнес-объекты.
Доступ к организации в маршрутах `/organisations` определяется по ID в пути.

Ошибки — 400 при неверных данных, 401 без сессии, 403 при блокировке, неверной роли или отсутствии членства
в выбранном контексте, 404 для отсутствующего или чужого объекта, 409 при конфликте состояния или уникальности.
Прикладные ошибки содержат `error, message`, ошибки проверки полей — `error, fields`.

## Профиль и организации

| Метод и путь | Тело / параметры | Результат |
|---|---|---|
| PATCH /auth/me | `{full_name, phone}`, оба обязательны | Обновлённый `UserDto`, занятый телефон — 409 |
| GET /organisations/my | `limit=50`, положительный | `{items: Organisation[]}` |
| POST /organisations | `{name, inn?}`, ИНН из 10 или 12 цифр | 201, карточка с автором-создателем. Повтор ИНН — 409 |
| GET /organisations/{id} | Участник или администратор | Карточка, остальным 404 |
| POST /organisations/{id}/members | `{email}` | Карточка. Нет пользователя — 404, уже состоит — 409 |
| DELETE /organisations/{id}/members/{userId} | Удаление участника или выход | 204. Удаление создателя — 409 |
| POST /organisations/{id}/transfer-creator | `{new_creator_user_id}` | Карточка. Только создатель, получатель уже состоит в организации |

`Organisation` содержит `id, name, inn, is_creator, members_count, blocked_at, created_at`.
Карточка добавляет `members: [{user_id, full_name, email, is_creator, joined_at}]`.
Менять состав могут участники незаблокированной организации. Передача прав атомарна.
Отсутствующие ИНН, юридический адрес и телефон организации хранятся как NULL.

## Карта и главная

**GET /offers** принимает `lat, lon` вместе либо без обоих, `radius_km=20` (1–100), `category_id`,
`sale_type=all|lot|removal`, `sort=distance|price_asc|price_desc`, `q` и положительный `limit=50`.
Поиск по подстроке названия, описания, категории, площадки или адреса без учёта регистра.
Без точки фильтр радиуса не применяется, `distance_km=null`. Гость получает `is_own=false`.
Ответ — `{items: Offer[], total}`, число до ограничения. Поля предложения:

```text
request_id, request_item_id, sale_type, status, deadline_at, desired_date, desired_time,
pickup_available, delivery_available, warehouse_item_id, title, description, condition,
unit, quantity, free_quantity, price_per_unit, min_quantity, category_id, category_name,
site_id, site_name, address_text, lat, lon, distance_km, owner_name, photo_url, is_own, created_at
```

Видны действующие активные продажи незаблокированных владельцев на активных площадках.
Позиция не удалена, количество за вычетом всех подтверждённых резервов положительно.
Лот не имеет срока. У вывоза есть срок. Фото берётся с `sort_order=0`.

**GET /dashboard/summary** возвращает `sites_total, sites_active, warehouse_total, warehouse_free,
sales_active, sales_lots, sales_removals, purchases_active, deals_active, deals_completed, organisations_count`.
Склад учитывает неудалённые позиции, свободные — без активной продажи. Продажи считаются по заявкам.
Число организаций относится к членствам вошедшего пользователя.

**GET /dashboard/tasks** возвращает `{items: [{id,type,title,subtitle,link,status,created_at}], total}`.
Для `type=deal` покупателю показываются proposed, продавцу requested, обеим сторонам confirmed.
Для `type=removal` владельцу показываются активные вывозы со сроком в ближайшие 48 часов.

## Закупки

| Метод и путь | Тело / параметры | Результат |
|---|---|---|
| GET /purchases | `status=all\|active\|fulfilled\|expired\|cancelled\|blocked` | `Purchase[]` активного контекста |
| POST /purchases | `{location:{lat,lon},radius_km,deadline_at,desired_date,desired_time?,comment?,items:[{category_id,quantity,unit}]}` | 201, поля закупки и `matched_deals_count` |
| GET /purchases/{id} | | Поля закупки и `deals: Deal[]` |
| POST /purchases/{id}/cancel | Только active | Обновлённая закупка. Отменяются только proposed |

`Purchase` содержит `id, status, deadline_at, desired_date, desired_time, lat, lon, radius_km, comment,
created_at, items: [{id, category_id, category_name, quantity, unit}], deals_count`.

Радиус 1–100 км, срок в будущем, желаемая дата от сегодня до даты срока включительно. Нужна хотя бы одна
конечная категория, без повторов. Количество положительное, до двух знаков после запятой.
Подбор при создании ищет чужие доступные продажи с самовывозом в радиусе и строго дальше 100 м.
Единицы совпадают либо пересчитываются между kg и t, l и m3 с коэффициентом 1000.
Каждый подходящий вариант создаёт отдельный активный заказ с `self_pickup` и сделку proposed.
Количество в единицах продажи ограничено потребностью и свободным остатком, округляется вниз до сотых
и должно покрывать минимальную партию. При истечении закупки отменяются оставшиеся proposed.

## Заказы и сделки

**POST /orders** принимает `{request_item_id, quantity, pickup_method, destination_location?:{lat,lon},
destination_address?, comment?}`. Возвращает 201 и карточку сделки requested.
Для `self_pickup` и `platform_logistics` требуется самовывоз, для `seller_delivery` — доставка.
Переданная точка должна быть дальше 100 м. Без точки заказ хранит NULL.
Нельзя купить собственную позицию, выйти за пределы минимальной партии и свободного остатка.
Цена фиксируется при создании. Сумма равна `round(quantity * price_per_unit, 2)`.

**GET /deals** принимает `role=all|buyer|seller`, `status=all|active|completed|cancelled`. Возвращает `Deal[]`.
Группа active включает proposed, requested и confirmed, группа cancelled — cancelled и rejected.
**GET /deals/{id}** возвращает карточку. Администратор может читать чужую карточку с `my_role=admin`.

```text
Deal = id, order_id, status, my_role, request_id, request_item_id, warehouse_item_id,
       item_title, category_name, unit, quantity, price_per_unit, total_price,
       total_weight_kg, recommended_vehicle, pickup_method, site_name, site_address,
       buyer_name, seller_name, created_at, confirmed_at, completed_at, cancelled_at
Review = id, side, rating, comment, created_at
```

Карточка добавляет `available_actions: string[]` и `reviews: Review[]`. Действия совпадают с суффиксами
переходов, для отзыва используется `review`. Переходы без тела возвращают обновлённую карточку.

| POST /deals/{id}/… | Кто | Переход |
|---|---|---|
| accept | Покупатель | proposed → requested |
| confirm | Продавец | requested → confirmed, резерв после повторной проверки остатка |
| reject | Продавец | requested → rejected |
| complete | Покупатель | confirmed → completed, списание со склада |
| cancel | Любая сторона | proposed, requested или confirmed → cancelled, снятие резерва |
| reviews | Каждая сторона после completed | `{rating, comment?}`, целое 1–5, 201 и Review, повтор — 409 |

При полном списании ставится `deleted_at`, последнее положительное количество сохраняется для истории.
Продажа всех позиций закрывает заявку как fulfilled. После завершения всех сделок заказ становится
completed при наличии хотя бы одной completed, иначе cancelled.

## Администрирование

Префикс `/admin`, доступ только при `users.is_admin=true`.

| Метод и путь | Тело / параметры | Результат |
|---|---|---|
| GET /overview | | `users_total, users_blocked, organisations_total, requests_active, requests_blocked, deals_total, complaints_open, categories_total` |
| POST /categories | `{name,slug,parent_id?}` | 201, `{id,name,slug,parent_id}` |
| PATCH /categories/{id} | `{name?,slug?,parent_id?}`, null переносит в корень | Обновлённая категория |
| DELETE /categories/{id} | | 204, при наличии детей или ссылок со склада или закупок — 409 |
| GET /requests | `status` как у закупок | Массив заявок обоих видов |
| POST /requests/{id}/block | `{reason?}` | Заявка active → blocked |
| POST /requests/{id}/unblock | | Заявка blocked → active при доступном владельце и действующем сроке |
| GET /users | | Массив пользователей |
| POST /users/{id}/block | `{reason?}` | Пользователь с полями блокировки. Блокирует личные активные продажи и отменяет активные сделки обеих ролей |
| POST /users/{id}/unblock | | Пользователь без блокировки. Продажи и сделки автоматически не восстанавливаются |
| GET /complaints | `status=all\|new\|resolved\|rejected` | Массив жалоб |
| POST /complaints/{id}/resolve | `{resolution?}` | Жалоба → resolved |
| POST /complaints/{id}/reject | `{resolution?}` | Жалоба → rejected |

Тело с причиной или решением можно опустить. Открытые жалобы — new и in_review, повторное решение даёт 409.
Поля объектов модерации:

```text
Заявка       id, kind, status, owner_user_id, owner_org_id, owner_name, deadline_at, comment, blocked_reason, created_at
Пользователь id, email, full_name, phone, is_admin, blocked_at, blocked_by, blocked_reason, created_at
Жалоба       id, author_user_id, target_request_id, target_user_id, target_org_id, target_deal_id,
             reason, status, handled_by, handled_at, resolution, created_at
```

## Проверка

`mvn -B test` в `backend` запускает модульные тесты. Для `PlatformIntegrationTest` нужны переменные
`MS_TEST_DB_URL` (JDBC), `MS_TEST_DB_USERNAME`, `MS_TEST_DB_PASSWORD` для отдельной пустой БД PostgreSQL
с PostGIS. Liquibase создаёт схему и демоданные. Тест конкурентного подтверждения фиксирует и затем удаляет
собственные заказы и пользователя. Декодер JWT и сервис фотографий заменены тестовыми объектами.
