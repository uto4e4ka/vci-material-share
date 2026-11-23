--liquibase formatted sql

--changeset yunorene:9-seed-root-categories
-- Первые 10 родительских категорий справочника.
INSERT INTO categories (parent_id, name, slug)
VALUES
    (NULL, 'Стройматериалы', 'stroitelnye-materialy'),
    (NULL, 'Металлопрокат', 'metalloprokat'),
    (NULL, 'Пиломатериалы', 'pilomaterialy'),
    (NULL, 'Электрика', 'elektrika'),
    (NULL, 'Сантехника', 'santehnika'),
    (NULL, 'Отделочные материалы', 'otdelochnye-materialy'),
    (NULL, 'Инструмент', 'instrument'),
    (NULL, 'Спецтехника и оборудование', 'spectehnika-i-oborudovanie'),
    (NULL, 'Крепёж и метизы', 'krepezh-i-metizy'),
    (NULL, 'Тара и упаковка', 'tara-i-upakovka')
ON CONFLICT (slug) DO NOTHING;

--changeset yunorene:10-seed-leaf-categories
-- По две конечные категории на каждую родительскую: всего 20 листьев и 30 категорий.
INSERT INTO categories (parent_id, name, slug)
SELECT parent.id, leaf.name, leaf.slug
FROM (
    VALUES
        ('stroitelnye-materialy', 'Цемент', 'cement'),
        ('stroitelnye-materialy', 'Кирпич', 'kirpich'),
        ('metalloprokat', 'Арматура', 'armatura'),
        ('metalloprokat', 'Профильная труба', 'profilnaya-truba'),
        ('pilomaterialy', 'Доска обрезная', 'doska-obreznaia'),
        ('pilomaterialy', 'Фанера', 'fanera'),
        ('elektrika', 'Кабель и провод', 'kabel-i-provod'),
        ('elektrika', 'Розетки и выключатели', 'rozetki-i-vyklyuchateli'),
        ('santehnika', 'Трубы полипропиленовые', 'truby-polipropilenovye'),
        ('santehnika', 'Смесители', 'smesiteli'),
        ('otdelochnye-materialy', 'Гипсокартон', 'gipsokarton'),
        ('otdelochnye-materialy', 'Штукатурка', 'shtukaturka'),
        ('instrument', 'Электроинструмент', 'elektroinstrument'),
        ('instrument', 'Ручной инструмент', 'ruchnoy-instrument'),
        ('spectehnika-i-oborudovanie', 'Генераторы', 'generatory'),
        ('spectehnika-i-oborudovanie', 'Сварочное оборудование', 'svarochnoe-oborudovanie'),
        ('krepezh-i-metizy', 'Анкеры', 'ankery'),
        ('krepezh-i-metizy', 'Саморезы', 'samorezy'),
        ('tara-i-upakovka', 'Поддоны', 'poddony'),
        ('tara-i-upakovka', 'Плёнка упаковочная', 'plenka-upakovochnaya')
) AS leaf(parent_slug, name, slug)
JOIN categories AS parent ON parent.slug = leaf.parent_slug
ON CONFLICT (slug) DO NOTHING;
