import { createRoot } from 'react-dom/client'
import './index.css'
import App, { AppWithTicker } from './App.tsx'

// Инициализация Telegram Web App
declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready?: () => void;
        expand?: () => void;
        version?: string;
        platform?: string;
        initData?: string;
        initDataUnsafe?: any;
      };
    };
  }
}

// Обработка глобальных ошибок для предотвращения падения WebView
window.addEventListener('error', (event) => {
  console.error('Глобальная ошибка:', event.error);
  event.preventDefault();
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Необработанное отклонение промиса:', event.reason);
  event.preventDefault();
});

// Безопасная инициализация Telegram Web App с задержкой
setTimeout(() => {
  try {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      try {
        if (window.Telegram.WebApp.ready) {
          window.Telegram.WebApp.ready();
        }
        if (window.Telegram.WebApp.expand) {
          window.Telegram.WebApp.expand();
        }
        // После раскрытия viewport WebView пересчитывает layout — пересобираем DnG доски в App
        window.setTimeout(() => {
          try {
            // В некоторых Telegram WebView конструктор Event может отсутствовать.
            if (typeof Event === "function") {
              window.dispatchEvent(new Event("kids-chess-viewport-stable"));
              return;
            }
            const ev = document.createEvent("Event");
            ev.initEvent("kids-chess-viewport-stable", false, false);
            window.dispatchEvent(ev);
          } catch {
            // Не даем упасть приложению из-за служебного сигнала.
          }
        }, 350);
      } catch (error) {
        console.warn('Ошибка инициализации Telegram Web App:', error);
      }
    }
  } catch (error) {
    console.warn('Telegram Web App SDK недоступен:', error);
  }
}, 100);

// Безопасная инициализация React с задержкой
setTimeout(() => {
  try {
    const rootElement = document.getElementById('root');
    if (!rootElement) {
      throw new Error('Root element not found');
    }
    
    // Проверяем, что все зависимости загружены
    if (typeof createRoot === 'undefined') {
      throw new Error('React не загружен');
    }
    
    if (typeof AppWithTicker === 'undefined') {
      throw new Error('App компонент не загружен');
    }
    
    // Убираем StrictMode, так как он может вызывать проблемы в WebView
    const root = createRoot(rootElement);
    root.render(<AppWithTicker />);
  } catch (error) {
    console.error('❌ Ошибка инициализации React:', error);
    const rootElement = document.getElementById('root');
    if (rootElement) {
      rootElement.innerHTML = `
        <div style="padding: 20px; text-align: center; color: red;">
          <h1>❌ Ошибка загрузки приложения</h1>
          <p>${error instanceof Error ? error.message : 'Неизвестная ошибка'}</p>
          <p style="font-size: 12px; color: #666;">Проверьте консоль для деталей</p>
          <button onclick="window.location.reload()" style="margin-top: 10px; padding: 10px 20px; background: #0088cc; color: white; border: none; border-radius: 5px; cursor: pointer;">
            Обновить страницу
          </button>
        </div>
      `;
    }
  }
}, 200);
