import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react({
        babel: {
            plugins: ['babel-plugin-react-compiler']
        }
    })],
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
            '/sitemap.xml': 'http://localhost:8080',
            // 本番環境のCaddyfileと同じく、共有された訪問記録とスポットはバックエンドが返す。
            '^/\\?(.*&)?(user|spotId)=': 'http://localhost:8080'
        },
        watch: {
            usePolling: true,
            interval: 100
        }
    }
})
