# Сервер, база и бот

1. Выберите **существующий** Supabase проект. Выполните `supabase/001_mao_boutique.sql` в его SQL Editor. Миграция добавляет только таблицы `mao_*`, функцию импорта и bucket `mao-products`. Данные остальных приложений не затрагиваются.
2. В Vercel задайте серверные переменные из `server/.env.example`. Service role key и токен бота нельзя добавлять в переменные с префиксом `VITE_`.
3. `APP_URL` — production HTTPS адрес приложения. `TELEGRAM_WEBHOOK_SECRET` — случайная строка не менее 32 символов. При deploy функции получают эти переменные из Vercel.
4. После deploy выполните `node --env-file=.env.local scripts/configure-telegram.mjs`, используя локальный файл с теми же переменными. Скрипт задаст webhook, кнопку меню и команду `/start`. Секреты не выводятся.
5. Откройте бота, нажмите `/start`, затем «Открыть бутик». Управление доступно только Telegram ID из `TELEGRAM_ADMIN_ID` (по умолчанию `839767456`). В обычном браузере админские операции недоступны.
6. Перешлите **целый пост/альбом** из канала боту. `#наруках` отправляет товар во вкладку «В наличии», `#подзаказ` — «Под заказ». Первая строка — название, отдельная строка `17.500` — цена, `cond 9.5/10` — состояние. Категорию можно назначить через админку.

## API

- `GET /api/catalog` → `{products,categories,contactUsername}`.
- `GET /api/admin` → тот же каталог + `{isAdmin:true}`.
- `POST /api/admin/products`, `PATCH /api/admin/products?id=UUID`, `DELETE /api/admin/products?id=UUID`.
- Аналогичные операции `/api/admin/categories`.
- `POST /api/admin/upload` → `{url}`. JSON `{data:base64,mimeType}`; JPEG/PNG/WebP до 3 МБ. Фронтенд предварительно уменьшает фотографии.
- Все `/api/admin` запросы требуют `X-Telegram-Init-Data` со свежим подписанным `Telegram.WebApp.initData`. ID из неподписанного `initDataUnsafe` не даёт прав.
- `POST /api/telegram/webhook` принимает только secret header Telegram.

Product: `{id,title,description,price,condition,status,category_id,images,contact_username,created_at}`. `status` — `available` или `preorder`; `price` может быть `null`. Category: `{id,name,sort_order}`.

## Импорт и удаление

Альбом собирается в Postgres атомарно: фотографии и подпись могут прийти в любом порядке. Повтор webhook не создаёт копию товара. Отдельные пересланные посты узнаются по ID канала/сообщения. Telegram не передаёт исходный ID альбома: повторная ручная пересылка **того же альбома** создаёт новый товар; удалите лишнюю карточку через админку. Фото хранятся в Supabase с постоянными URL; токен Telegram в URL каталога не попадает.

Удалённые карточки скрываются, а запись источника сохраняется, чтобы запоздалый webhook не воскресил товар. Удаление фотографий ограничено bucket `mao-products` и проверяет использование в других карточках. Удаление категории оставляет её товары, снимая их категорию.

Проверка: `npm test`. После подключения обязательна проверка в Telegram: переслать альбом с двумя фото, проверить обе вкладки, изменение/удаление товара, добавление/удаление категории и отказ в админском API для другого пользователя.

## Развёртывание API в Supabase Edge

Если серверный service-role key недоступен из Vercel, API можно разместить как Edge Function `mao-api` в том же существующем проекте. `supabase/functions/mao-api/index.ts` использует встроенные `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY`; shop secrets хранятся в закрытой `mao_config` после миграции `002_mao_config.sql`. Одна строка `{id:true,values:{TELEGRAM_BOT_TOKEN,TELEGRAM_WEBHOOK_SECRET,TELEGRAM_ADMIN_ID,APP_URL,SHOP_CONTACT_USERNAME}}` читается только сервером. Конфигурация обновляется каждые 60 секунд.

`node scripts/package-edge.mjs` упаковывает серверные файлы и import map в `work/edge-deploy.json`. Deploy с `verify_jwt:false`: подпись Telegram и webhook secret проверяются внутри API, а `/api/catalog` намеренно публичный. Vercel rewrite `/api/:path*` направляется на `https://PROJECT.supabase.co/functions/v1/mao-api/api/:path*`. Webhook может ссылаться как на этот Edge URL, так и на production Vercel URL через rewrite.
