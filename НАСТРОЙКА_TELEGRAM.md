# 🔧 Настройка для работы в Telegram Web App

## Проблема
Приложение работает локально, но не работает в Telegram Web App.

## Решение

### 1. Деплой Backend на Railway/Render/Fly.io

Backend должен быть доступен по HTTPS URL, а не только localhost.

**Вариант 1: Railway (рекомендуется)**
1. Зарегистрируйся на https://railway.app
2. New Project → Deploy from GitHub
3. Выбери папку `backend`
4. Railway автоматически задеплоит
5. Скопируй URL (например: `https://kids-chess-backend.up.railway.app`)

**Вариант 2: Render**
1. Зарегистрируйся на https://render.com
2. New → Web Service
3. Подключи GitHub, выбери папку `backend`
4. Build Command: `pip install -r requirements.txt`
5. Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

### 2. Настрой переменные окружения

#### В Railway/Render (Backend):
- `WEB_APP_URLS` = `https://kids-chess-board.netlify.app`

#### В Netlify (Frontend):
1. Зайди в Netlify Dashboard → Site settings → Environment variables
2. Добавь:
   - **Key:** `VITE_BACKEND_URL`
   - **Value:** `https://твой-backend-url.railway.app` (или render.com)

### 3. Обнови код (если нужно)

В файле `src/App.tsx` на строке 135 замени:
```typescript
backendUrl = "https://your-backend-url.railway.app";
```
на твой реальный URL backend.

### 4. Пересобери и задеплой Frontend

```bash
cd kids-chess-board
npm run build
```

Затем в Netlify:
- Site settings → Build & deploy → Deploy settings
- Или просто сделай push в GitHub (если настроен автодеплой)

### 5. Проверь CORS в Backend

Убедись, что в `backend/main.py` в `WEB_APP_URLS` указан URL твоего Netlify:
```python
WEB_APP_URLS = os.getenv("WEB_APP_URLS", "https://kids-chess-board.netlify.app").split(",")
```

### 6. Проверь Telegram Bot

В `.env` файле бота убедись, что:
```
WEB_APP_URL=https://kids-chess-board.netlify.app
```

## Проверка

1. Открой бота в Telegram
2. Нажми на кнопку "🎮 Играть"
3. Должна открыться шахматная доска
4. Открой консоль (F12) - не должно быть ошибок `ERR_CONNECTION_REFUSED`

## Если не работает

1. Проверь консоль браузера (F12) в Telegram Web App
2. Убедись, что backend URL правильный
3. Проверь, что backend доступен по HTTPS
4. Проверь CORS настройки в backend
