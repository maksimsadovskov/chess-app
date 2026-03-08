@echo off
chcp 65001 >nul
cls
echo ====================================
echo   ДИАГНОСТИКА ПРИЛОЖЕНИЯ
echo ====================================
echo.

echo [1] Проверка Node.js...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo    [X] Node.js НЕ УСТАНОВЛЕН!
    echo    Установите с https://nodejs.org/
    echo.
    pause
    exit /b 1
) else (
    echo    [OK] Node.js установлен
    node --version
)
echo.

echo [2] Проверка npm...
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo    [X] npm НЕ НАЙДЕН!
    echo.
    pause
    exit /b 1
) else (
    echo    [OK] npm найден
    npm --version
)
echo.

echo [3] Проверка порта 5173...
netstat -ano | findstr :5173 >nul 2>&1
if %errorlevel% equ 0 (
    echo    [!] Порт 5173 ЗАНЯТ!
    echo    Попытка освободить порт...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173') do (
        echo    Останавливаем процесс PID: %%a
        taskkill /F /PID %%a >nul 2>&1
    )
    timeout /t 2 /nobreak >nul
    echo    Порт должен быть свободен
) else (
    echo    [OK] Порт 5173 свободен
)
echo.

echo [4] Проверка папки node_modules...
if not exist "node_modules\" (
    echo    [!] Зависимости НЕ УСТАНОВЛЕНЫ
    echo    Запустить установку? (Y/N)
    set /p install="    Ваш выбор: "
    if /i "%install%"=="Y" (
        echo    Установка зависимостей...
        call npm install
        if %errorlevel% neq 0 (
            echo    [X] ОШИБКА при установке зависимостей!
            pause
            exit /b 1
        )
    ) else (
        echo    Пропущено. Запустите: npm install
    )
) else (
    echo    [OK] Зависимости установлены
)
echo.

echo [5] Проверка файлов проекта...
if not exist "package.json" (
    echo    [X] package.json НЕ НАЙДЕН!
    echo    Убедитесь, что вы в правильной папке
    pause
    exit /b 1
) else (
    echo    [OK] package.json найден
)

if not exist "src\App.tsx" (
    echo    [X] src\App.tsx НЕ НАЙДЕН!
    pause
    exit /b 1
) else (
    echo    [OK] Исходные файлы найдены
)
echo.

echo ====================================
echo   ДИАГНОСТИКА ЗАВЕРШЕНА
echo ====================================
echo.
echo Готово к запуску! Нажмите любую клавишу для запуска сервера...
pause >nul

echo.
echo ====================================
echo   ЗАПУСК DEV СЕРВЕРА
echo ====================================
echo.
echo Приложение будет доступно по адресу:
echo   http://localhost:5173
echo.
echo Для остановки нажмите Ctrl+C
echo ====================================
echo.

call npm run dev

pause
