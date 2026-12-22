--liquibase formatted sql

--changeset materialshare:platform-optional-fields
-- В краткой форме организации нет обязательных реквизитов, у заказа с карты может не быть точки.
ALTER TABLE organizations
    ALTER COLUMN inn DROP NOT NULL,
    ALTER COLUMN legal_address DROP NOT NULL,
    ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN destination_location DROP NOT NULL;
ALTER TABLE requests ADD COLUMN blocked_reason text;
ALTER TABLE deals ADD COLUMN cancelled_at timestamptz;
UPDATE deals SET cancelled_at = updated_at WHERE status = 'cancelled';
