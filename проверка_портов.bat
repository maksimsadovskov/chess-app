@echo off
chcp 65001 >nul
echo ====================================
echo   Проверка портов
echo ====================================
echo.

echo Проверка порта 5173:
netstat -ano | findstr :5173
if %errorlevel% neq 0 (
    echo Порт 5173 свободен
) else (
    echo Порт 5173 занят!
)

echo.
echo Проверка процессов Node.js:
tasklist | findstr node.exe
if %errorlevel% neq 0 (
    echo Процессы Node.js не найдены
)

echo.
pause
