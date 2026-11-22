# Архитектура автотестов
Автотесты построены на Playwright (TypeScript) и гоняются против развёрнутого стенда (staging), а не против локально собранного приложения..

# Слои проекта
 - tests/ — сценарии: `e2e/sites/` (UI), `api/sites/` (запросы к API без браузера), `smoke/` (проверка живости стенда).
 - pages/ — Page Object: селекторы страниц и простые действия (`SitesListPage`, `SiteFormPage`).
 - fixtures/ — фикстуры Playwright: сессия нужной роли, API-клиент, трекер созданных данных.
 - utils/ — токены Keycloak, cookie-сессия, клиент API площадок, подмена внешних сервисов.

# Установка
```npm ci```
```npx playwright install chromium```

# Запуск
Все тесты в headless на Chrome:
```npx playwright test --project=chromium-desktop```

Только API-тесты (без браузера, быстро):
```npx playwright test tests/api --project=chromium-desktop```

Только UI-тесты:
```npx playwright test tests/e2e --project=chromium-desktop```

Один файл или один тест:
```npx playwright test tests/api/sites/create.api.spec.ts```
```npx playwright test -g "SITE-CRT-01"```

Отчёт:
```npx playwright show-report reports/html```