# 🔍 Диагностика проблемы "Загрузка приложения..."

## Проблема
В Telegram Web App показывается "Загрузка приложения..." и ничего не происходит.

## Возможные причины

### 1. Backend недоступен
**Проверка:**
Откройте в браузере: `https://kids-chess-backend-production.up.railway.app/health`

Должно вернуть: `{"status":"ok"}`

**Если не работает:**
- Проверьте Railway Dashboard → Deployments
- Убедитесь, что deployment успешен (зеленый статус)

### 2. CORS не настроен
**Проверка:**
В Railway → Variables должно быть:
- `WEB_APP_URLS` = `https://kids-chess-board.netlify.app`

**Или** в коде `backend/main.py` должно быть значение по умолчанию:
```python
"https://kids-chess-board.netlify.app"
```

### 3. Неправильный Backend URL в Frontend
**Проверка:**
В Netlify → Environment variables должно быть:
- `VITE_BACKEND_URL` = `https://kids-chess-backend-production.up.railway.app`

### 4. Проверьте консоль браузера
В Telegram Web App откройте консоль (F12) и проверьте:
- Есть ли ошибки `ERR_CONNECTION_REFUSED`?
- Есть ли ошибки `Failed to fetch`?
- Есть ли ошибки CORS?

## Решение

### Шаг 1: Проверьте backend
```bash
# Откройте в браузере
https://kids-chess-backend-production.up.railway.app/health
https://kids-chess-backend-production.up.railway.app/api/puzzle?level=kitten
```

### Шаг 2: Проверьте переменные окружения

**В Netlify:**
- `VITE_BACKEND_URL` = `https://kids-chess-backend-production.up.railway.app`

**В Railway:**
- `WEB_APP_URLS` = `https://kids-chess-board.netlify.app` (или удалите, если есть значение по умолчанию)

### Шаг 3: Пересоберите frontend
```bash
cd backend\kids-chess-board
npm run build
```

Затем задеплойте в Netlify снова.

### Шаг 4: Проверьте логи
В консоли браузера (F12) в Telegram Web App должны быть логи:
- `🔧 Backend URL: ...`
- Запросы к `/api/puzzle`

Если их нет - проблема в определении backend URL.
