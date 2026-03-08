@echo off
chcp 65001 >nul
title Vite Dev Server - НЕ ЗАКРЫВАТЬ!
color 0A

echo ====================================
echo   ЗАПУСК DEV СЕРВЕРА
echo ====================================
echo.
echo ВАЖНО: НЕ ЗАКРЫВАЙТЕ ЭТО ОКНО!
echo Сервер должен работать постоянно.
echo.
echo Для остановки нажмите Ctrl+C
echo ====================================
echo.

cd /d "%~dp0"

echo Проверка Node.js...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ОШИБКА: Node.js не найден!
    pause
    exit /b 1
)

echo Проверка зависимостей...
if not exist "node_modules\" (
    echo Установка зависимостей...
    call npm install
)

echo.
echo Запуск сервера...
echo Приложение будет доступно по адресу:
echo   http://localhost:5173
echo   http://127.0.0.1:5173
echo.
echo ====================================
echo.

REM Запускаем npm run dev напрямую, без call, чтобы процесс не завершался
npm run dev

REM Если дошли сюда - сервер остановился
echo.
echo Сервер остановлен.
pause
