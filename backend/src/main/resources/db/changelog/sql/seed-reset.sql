
-- использовать с осторожностью
-- Сброс пользовательских и доменных данных перед повторным прогоном сида.
-- Таблицы миграций (databasechangelog*) и справочник categories не затрагиваются.
--changeset Ivan:seed-root-reset
TRUNCATE TABLE
    complaints,
  reviews,
  deals,
  orders,
  request_items,
  requests,
  warehouse_item_photos,
  warehouse_items,
  sites,
  organization_members,
  organizations,
  users
RESTART IDENTITY CASCADE;