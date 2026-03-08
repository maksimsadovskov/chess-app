@echo off
chcp 65001 >nul
echo ====================================
echo   Сборка приложения для продакшена
echo ====================================
echo.

cd /d "%~dp0"

echo [1/2] Проверка зависимостей...
if not exist "node_modules\" (
    echo Установка зависимостей...
    call npm install
)

echo.
echo [2/2] Сборка проекта...
call npm run build

echo.
echo ====================================
echo   Сборка завершена!
echo   Файлы находятся в папке: dist\
echo ====================================
echo.

pause
