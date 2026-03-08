# 🎮 Kids Chess Board - Шахматы для детей

React приложение для обучения шахматам через Telegram Web App.

## 🚀 Технологии

- **React 18** + **TypeScript**
- **Vite** - сборщик
- **chess.js** - логика шахмат
- **Telegram Web App SDK** - интеграция с Telegram

## 📦 Установка

```bash
npm install
```

## 🛠️ Разработка

```bash
npm run dev
```

Приложение будет доступно на `http://localhost:5173`

## 🏗️ Сборка

```bash
npm run build
```

Собранные файлы будут в папке `dist/`

## 📱 Деплой

### Cloudflare Pages

1. Подключите репозиторий к Cloudflare Pages
2. Настройки сборки:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Framework preset:** Vite

### Netlify

1. Подключите репозиторий к Netlify
2. Настройки сборки:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`

## 🔧 Конфигурация

- `vite.config.ts` - конфигурация Vite
- `netlify.toml` - конфигурация для Netlify
- `wrangler.toml` - конфигурация для Cloudflare Pages

## 📝 Структура проекта

```
kids-chess-board/
├── src/
│   ├── App.tsx           # Главный компонент
│   ├── SimpleChessBoard.tsx  # Компонент шахматной доски
│   └── main.tsx          # Точка входа
├── public/               # Статические файлы
├── dist/                # Собранные файлы (не в Git)
└── package.json
```

## 🎯 Особенности

- Адаптивный дизайн
- Поддержка Telegram Web App
- Интеграция с backend API для загрузки задач
- Проверка ходов через API
