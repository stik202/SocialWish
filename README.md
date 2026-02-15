# SocialWish

Готовое веб-приложение "социальный вишлист":
- владелец создает списки подарков и товары;
- делится публичной ссылкой без регистрации для гостей;
- друзья резервируют подарки, чтобы не было дублей;
- на дорогие позиции можно скидываться совместно;
- изменения прилетают в realtime без перезагрузки.

## Стек
- Frontend: Next.js (React, TypeScript)
- Backend: FastAPI (Python 3.12)
- БД: PostgreSQL
- Realtime: WebSocket-каналы по публичному слагу вишлиста
- Инфраструктура: Docker Compose

## Быстрый старт (локально)
1. Убедитесь, что установлен Docker Desktop.
2. Запустите:
```bash
docker compose up --build
```
3. Откройте:
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- Healthcheck: `http://localhost:8000/health`

## Структура
- `frontend` - Next.js интерфейс
- `backend` - FastAPI API + бизнес-логика
- `docker-compose.yml` - локальный оркестратор

## Продуктовые решения и edge cases
- Публичная ссылка работает без регистрации: гость может резервировать и вносить вклад, указав имя.
- Владелец списка не видит, кто конкретно резервировал/вносил деньги (показываются только агрегаты и прогресс).
- Если товар удаляют:
  - без резервов и взносов: удаляется из выдачи;
  - если уже есть резервы/взносы: переводится в `archived`, чтобы не потерять историю.
- Минимальный взнос задается на уровне товара (`min_contribution_cents`, минимум 100 копеек).
- Если сумма не набралась: сбор остается открытым до ручного решения владельца (оставить, скорректировать цель, архивировать позицию).
- Когда цель по сбору достигнута, новые взносы блокируются.

## Autofill по ссылке
В форме добавления товара есть кнопка `Автозаполнить`.
Backend парсит URL и пытается подтянуть:
- название (`og:title`, `twitter:title`, `<title>`)
- картинку (`og:image`, `twitter:image`)
- цену (мета-теги и fallback по тексту страницы)

## API (основное)
- `POST /auth/register`
- `POST /auth/login`
- `GET /me`
- `GET /wishlists/mine`
- `POST /wishlists`
- `GET /wishlists/{wishlist_id}`
- `POST /wishlists/{wishlist_id}/items`
- `PUT /items/{item_id}`
- `DELETE /items/{item_id}`
- `GET /public/w/{slug}`
- `POST /public/w/{slug}/items/{item_id}/reserve`
- `POST /public/w/{slug}/items/{item_id}/contribute`
- `POST /utils/parse-product-url`
- `GET /health`
- `WS /ws/w/{slug}`

## Realtime поведение
При любом действии (создание/редактирование товара, резерв, вклад, архив) backend шлет событие в WebSocket-канал вишлиста.
Клиенты автоматически подгружают актуальное состояние.

## Как деплоить
### Вариант A (один VPS, Docker)
1. Скопировать репозиторий на сервер.
2. Настроить переменные окружения:
   - `backend/.env` (секреты JWT, URL БД)
   - `frontend/.env.local` (`NEXT_PUBLIC_API_BASE_URL`)
3. Запустить:
```bash
docker compose up -d --build
```
4. Пробросить домены через Nginx/Caddy (HTTPS обязательно).

### Вариант B (раздельно)
- Frontend: Vercel
- Backend + Postgres: Railway/Render/Fly.io
- На frontend указать публичный URL backend.

## Что можно добавить дальше
- OAuth (Google/GitHub)
- Email-уведомления при новых резервах/взносах
- История операций и журнал действий
- Фоновый парсинг цен с повторными попытками
# SocialWish
