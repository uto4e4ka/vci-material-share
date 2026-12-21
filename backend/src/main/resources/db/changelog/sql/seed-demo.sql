--changeset Ivan:seed-root-demo
INSERT INTO users (
    id,
    keycloak_id,
    email,
    phone,
    full_name,
    is_admin
) VALUES (
             '10000000-0000-0000-0000-000000000001',
             '20000000-0000-0000-0000-000000000001',
             'demo-seller@example.invalid',
             '+79000000001',
             'Демонстрационный Продавец',
             false
         )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO sites (
    id,
    owner_user_id,
    owner_org_id,
    name,
    address_text,
    location,
    is_active
) VALUES (
             '25000000-0000-0000-0000-000000000001',
             '10000000-0000-0000-0000-000000000001',
             NULL,
             'Склад Северный, цех 3',
             'г. Самара, Склад Северный, цех 3, ворота 2',
             ST_SetSRID(ST_MakePoint(50.1002, 53.1959), 4326)::geography,
             true
         )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO warehouse_items (
    id, owner_user_id, owner_org_id, created_by, category_id, site_id,
    title, description, condition, quantity, unit,
    length_cm, width_cm, height_cm, weight_per_unit_kg, volume_per_unit_m3,
    storage_conditions, loading_required, unloading_required
) VALUES
      (
          '30000000-0000-0000-0000-000000000001',
          '10000000-0000-0000-0000-000000000001',
          NULL,
          '10000000-0000-0000-0000-000000000001',
          (SELECT id FROM categories WHERE slug = 'kabel-i-provod'),
          '25000000-0000-0000-0000-000000000001',
          'Кабель ВВГнг-LS 3х2.5 (остаток бухты)',
          'Остаток после монтажа электропроводки в цехе, изоляция без повреждений.',
          'remains',
          85.00,
          'pcs',
          60, 60, 25, 0.140, 0.0005,
          'Сухое отапливаемое помещение',
          false,
          false
      ),
      (
          '30000000-0000-0000-0000-000000000002',
          '10000000-0000-0000-0000-000000000001',
          NULL,
          '10000000-0000-0000-0000-000000000001',
          (SELECT id FROM categories WHERE slug = 'doska-obreznaia'),
          '25000000-0000-0000-0000-000000000001',
          'Доска обрезная хвойная 50х150х6000',
          'Естественная влажность, ровная геометрия, хранится в штабеле с прокладками.',
          'new',
          12.50,
          'm3',
          600, 15, 5, 550.000, 1.0000,
          'Под навесом на деревянных поддонах',
          true,
          false
      )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO warehouse_items (
    id, owner_user_id, owner_org_id, created_by, category_id, site_id,
    title, description, condition, quantity, unit,
    length_cm, width_cm, height_cm, weight_per_unit_kg, volume_per_unit_m3,
    storage_conditions, loading_required, unloading_required
) VALUES
      (
          '30000000-0000-0000-0000-000000000003',
          '10000000-0000-0000-0000-000000000001',
          NULL,
          '10000000-0000-0000-0000-000000000001',
          (SELECT id FROM categories WHERE slug = 'armatura'),
          '25000000-0000-0000-0000-000000000001',
          'Арматура А500С 12 мм (хлысты 6 м)',
          'Остатки с объекта, без сильной коррозии, удобный подъезд для длинномера.',
          'remains',
          4.20,
          't',
          600, 50, 30, 1000.000, 0.1300,
          'Открытая площадка, хранение на стеллажах',
          true,
          false
      ),
      (
          '30000000-0000-0000-0000-000000000004',
          '10000000-0000-0000-0000-000000000001',
          NULL,
          '10000000-0000-0000-0000-000000000001',
          (SELECT id FROM categories WHERE slug = 'poddony'),
          '25000000-0000-0000-0000-000000000001',
          'Поддоны деревянные 1200х800 (EUR, б/у)',
          'Срочный вывоз в связи с освобождением складской секции.',
          'used',
          60.00,
          'pcs',
          120, 80, 14, 22.000, 0.1344,
          'Крытый склад',
          false,
          false
      )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO requests (
    id, kind, owner_user_id, owner_org_id, created_by, status,
    deadline_at, desired_date, desired_time,
    comment, location, radius_km,
    pickup_available, delivery_available
) VALUES (
             '40000000-0000-0000-0000-000000000001',
             'sell',
             '10000000-0000-0000-0000-000000000001',
             NULL,
             '10000000-0000-0000-0000-000000000001',
             'active',
             NULL, NULL, NULL,
             NULL, NULL, NULL,
             true,
             true
         )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO request_items (
    id, request_id, kind, request_status,
    warehouse_item_id, category_id, quantity, unit,
    price_per_unit, min_quantity
) VALUES (
             '50000000-0000-0000-0000-000000000001',
             '40000000-0000-0000-0000-000000000001',
             'sell',
             'active',
             '30000000-0000-0000-0000-000000000003',
             NULL, NULL, NULL,
             54000.00,
             0.50
         )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO requests (
    id, kind, owner_user_id, owner_org_id, created_by, status,
    deadline_at, desired_date, desired_time,
    comment, location, radius_km,
    pickup_available, delivery_available
) VALUES (
             '40000000-0000-0000-0000-000000000002',
             'sell',
             '10000000-0000-0000-0000-000000000001',
             NULL,
             '10000000-0000-0000-0000-000000000001',
             'active',
             now() + INTERVAL '14 days',
             (now() + INTERVAL '7 days')::date,
             '14:00:00',
             NULL, NULL, NULL,
             true,
             false
         )
    ON CONFLICT (id) DO NOTHING;

--changeset Ivan:seed-root-demo
INSERT INTO request_items (
    id, request_id, kind, request_status,
    warehouse_item_id, category_id, quantity, unit,
    price_per_unit, min_quantity
) VALUES (
             '50000000-0000-0000-0000-000000000002',
             '40000000-0000-0000-0000-000000000002',
             'sell',
             'active',
             '30000000-0000-0000-0000-000000000004',
             NULL, NULL, NULL,
             320.00,
             10.00
         )
    ON CONFLICT (id) DO NOTHING;