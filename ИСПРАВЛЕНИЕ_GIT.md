# 🔧 Исправление проблемы с Git

## Проблема
Git репозиторий инициализирован в неправильной папке, поэтому `git status` показывает файлы из родительских директорий.

## Решение

### Шаг 1: Проверьте, где находится .git папка

В терминале выполните:

```cmd
cd "C:\Users\Максим\new\Desktop\skillbox\PYTHON\шахматы и кубик рубик\backend\kids-chess-board"
dir /a .git
```

Если `.git` не найден в этой папке, значит он находится выше.

### Шаг 2: Удалите старый .git (если он в неправильном месте)

Если `.git` находится в родительской папке, нужно удалить его или создать новый в правильном месте:

```cmd
cd "C:\Users\Максим\new\Desktop\skillbox\PYTHON\шахматы и кубик рубик\backend\kids-chess-board"

REM Проверьте, есть ли .git в этой папке
if exist .git (
    echo .git найден в правильной папке
) else (
    echo .git не найден, создаём новый
    git init
)
```

### Шаг 3: Убедитесь, что вы в правильной папке

```cmd
cd "C:\Users\Максим\new\Desktop\skillbox\PYTHON\шахматы и кубик рубик\backend\kids-chess-board"
echo %CD%
```

Должно показать путь с `kids-chess-board` в конце.

### Шаг 4: Инициализируйте Git в правильной папке

```cmd
git init
```

### Шаг 5: Добавьте только файлы из этой папки

```cmd
git add .
git status
```

Теперь должны быть видны только файлы из папки `kids-chess-board`, а не из родительских директорий.

### Шаг 6: Создайте коммит

```cmd
git commit -m "Initial commit: Kids Chess Board"
```

### Шаг 7: Подключите удалённый репозиторий

```cmd
git remote add origin https://github.com/maksimsadovskov/kids-chess-board.git
```

Если remote уже существует:
```cmd
git remote remove origin
git remote add origin https://github.com/maksimsadovskov/kids-chess-board.git
```

### Шаг 8: Отправьте код

```cmd
git branch -M main
git push -u origin main --force
```

## Проверка

После выполнения команд проверьте:

```cmd
git status
```

Должны быть видны только файлы из папки `kids-chess-board`:
- `src/`
- `public/`
- `package.json`
- `vite.config.ts`
- и т.д.

НЕ должны быть видны файлы из `../../../../../` (родительских директорий).
