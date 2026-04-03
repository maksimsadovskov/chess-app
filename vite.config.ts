import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import type { OutputBundle } from 'rollup'

// Плагин для удаления crossorigin из собранного HTML
function removeCrossorigin(): Plugin {
  return {
    name: 'remove-crossorigin',
    generateBundle(_options: any, bundle: OutputBundle) {
      // Находим HTML файл в bundle
      const htmlFile = Object.keys(bundle).find(key => key.endsWith('.html'));
      if (htmlFile && bundle[htmlFile].type === 'asset') {
        // Убираем crossorigin из script и link тегов
        const asset = bundle[htmlFile] as { source: string | Buffer };
        if (typeof asset.source === 'string') {
          asset.source = asset.source.replace(/\s+crossorigin/g, '');
        } else if (Buffer.isBuffer(asset.source)) {
          asset.source = Buffer.from(asset.source.toString().replace(/\s+crossorigin/g, ''));
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), removeCrossorigin()],
  base: '/', // Для Cloudflare Pages оставляем '/'
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2015', // Совместимость со старыми браузерами/WebView
    copyPublicDir: true, // Копировать public в dist
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
  esbuild: {
    target: 'es2015', // Совместимость со старыми браузерами/WebView
  },
  server: {
    port: 5173,
    host: '127.0.0.1', // Явно указываем localhost
    strictPort: false, // Если порт занят, попробует другой
    open: false, // Не открывать браузер автоматически
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  },
})
