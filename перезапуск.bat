@echo off
chcp 65001 >nul
echo ====================================
echo   Перезапуск приложения шахмат
echo ====================================
echo.

cd /d "%~dp0"

echo [1/4] Проверка Node.js...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ОШИБКА: Node.js не найден! Установите Node.js с https://nodejs.org/
    pause
    exit /b 1
)
echo Node.js найден:
node --version
echo.

echo [2/4] Остановка текущего процесса (если запущен)...
for /f "tokens=2" %%a in ('netstat -ano ^| findstr :5173') do (
    echo Останавливаем процесс на порту 5173...
    taskkill /F /PID %%a >nul 2>&1
)
timeout /t 2 /nobreak >nul

echo [3/4] Проверка зависимостей...
if not exist "node_modules\" (
    echo Установка зависимостей...
    call npm install
    if %errorlevel% neq 0 (
        echo ОШИБКА: Не удалось установить зависимости!
        pause
        exit /b 1
    )
) else (
    echo Зависимости уже установлены
)

echo.
echo [4/4] Запуск dev сервера...
echo.
echo ====================================
echo   Сервер запускается...
echo   Приложение будет доступно по адресу:
echo   http://localhost:5173
echo ====================================
echo.
echo Для остановки нажмите Ctrl+C
echo.
echo ВАЖНО: НЕ ЗАКРЫВАЙТЕ ЭТО ОКНО!
echo Сервер должен работать постоянно.
echo.

REM Запускаем напрямую, без call, чтобы процесс не завершался
npm run dev

if %errorlevel% neq 0 (
    echo.
    echo ====================================
    echo   ОШИБКА при запуске сервера!
    echo ====================================
    echo.
    echo Возможные причины:
    echo 1. Порт 5173 занят другим приложением
    echo 2. Проблемы с зависимостями - попробуйте: npm install
    echo 3. Ошибка в коде - проверьте консоль выше
    echo.
    pause
)
