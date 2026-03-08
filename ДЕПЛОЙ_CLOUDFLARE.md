# 🚀 Деплой на Cloudflare Pages

## Преимущества
- ✅ Работает в России
- ✅ Бесплатно
- ✅ Быстрый деплой
- ✅ Автоматический HTTPS
- ✅ CDN по всему миру

## Способ 1: Через веб-интерфейс (быстро)

### Шаг 1: Подготовка
1. Убедитесь, что папка `dist` собрана: `npm run build`
2. Папка `dist` должна содержать:
   - `index.html`
   - `assets/` (с JS и CSS файлами)
   - `_redirects` (если есть)

### Шаг 2: Загрузка на Cloudflare Pages
1. Зайдите на https://pages.cloudflare.com
2. Войдите через GitHub (или создайте аккаунт)
3. Нажмите "Create a project"
4. Выберите "Upload assets"
5. Перетащите папку `dist` в область загрузки
6. Нажмите "Deploy site"
7. Подождите 1-2 минуты

### Шаг 3: Получить URL
После деплоя вы получите URL вида:
`https://kids-chess-board-XXXXX.pages.dev`

### Шаг 4: Обновить бота
В файле `bot/main.py` обновите `web_app_url`:
```python
web_app_url = "https://kids-chess-board-XXXXX.pages.dev"
```

## Способ 2: Через Git (автоматический деплой)

### Шаг 1: Подключить репозиторий
1. В Cloudflare Pages → "Create a project"
2. Выберите "Connect to Git"
3. Выберите ваш GitHub репозиторий
4. Настройки сборки:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `backend/kids-chess-board` (если репозиторий в корне проекта)

### Шаг 2: Настроить переменные окружения (если нужно)
Если используете переменные окружения:
1. Settings → Environment variables
2. Добавьте `VITE_BACKEND_URL` и другие

### Шаг 3: Деплой
После каждого `git push` в `main` ветку будет автоматический деплой.

## Настройка кастомного домена (опционально)

1. В проекте → Custom domains
2. Добавьте ваш домен
3. Следуйте инструкциям по настройке DNS

## Готово!

Ваш сайт будет доступен по адресу Cloudflare Pages.
