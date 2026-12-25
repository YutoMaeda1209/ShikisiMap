import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { prerenderLegalPage } from './src/legal/prerender'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react({
        babel: {
            plugins: ['babel-plugin-react-compiler']
        }
    }), {
        name: 'prerender-legal-pages',
        transformIndexHtml: (html, { path }) => prerenderLegalPage(path, html)
    }],
    build: {
        assetsInlineLimit: 0,
        license: {
            fileName: 'licenses.json'
        },
        rollupOptions: {
            input: ['index.html', 'licenses.html', 'privacy.html', 'terms.html']
        }
    },
    server: {
        host: true,
        proxy: {
            '/api': 'http://localhost:8080',
            // 本番環境のCaddyfileと同じく、共有された訪問記録はバックエンドが返す。
            '^/\\?(.*&)?user=': 'http://localhost:8080'
        },
        watch: {
            usePolling: true,
            interval: 100
        }
    }
})
