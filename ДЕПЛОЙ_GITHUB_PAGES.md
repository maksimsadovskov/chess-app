# 🚀 Деплой на GitHub Pages

## Шаг 1: Создать репозиторий на GitHub

1. Зайдите на https://github.com
2. Нажмите "New repository"
3. Название: `kids-chess-board` (или любое другое)
4. Выберите "Public" (для бесплатного GitHub Pages)
5. НЕ добавляйте README, .gitignore, лицензию
6. Нажмите "Create repository"

## Шаг 2: Инициализировать Git в проекте

Откройте PowerShell в папке `kids-chess-board`:

```powershell
# Инициализация Git
git init

# Добавить все файлы
git add .

# Первый коммит
git commit -m "Initial commit"

# Добавить удалённый репозиторий (замените YOUR_USERNAME на ваш GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/kids-chess-board.git

# Отправить код
git branch -M main
git push -u origin main
```

## Шаг 3: Настроить GitHub Pages

1. В репозитории на GitHub → Settings → Pages
2. Source: выберите "Deploy from a branch"
3. Branch: выберите `main` и папку `/dist`
4. Нажмите "Save"

## Шаг 4: Создать GitHub Actions для автоматического деплоя

Создайте файл `.github/workflows/deploy.yml` в корне проекта:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches:
      - main

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          
      - name: Install dependencies
        run: npm install
        
      - name: Build
        run: npm run build
        
      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
```

## Шаг 5: Обновить base в vite.config.ts

Для GitHub Pages нужно изменить `base` на имя репозитория:

```typescript
export default defineConfig({
  plugins: [react()],
  base: '/kids-chess-board/', // Замените на имя вашего репозитория
  // ... остальная конфигурация
})
```

## Готово!

После деплоя сайт будет доступен по адресу:
`https://YOUR_USERNAME.github.io/kids-chess-board/`

---

**Примечание:** Если используете кастомный домен, оставьте `base: '/'`.
