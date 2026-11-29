import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import compression from 'vite-plugin-compression'

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        compression({ algorithm: 'gzip' }),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
            '@components': fileURLToPath(new URL('./src/components', import.meta.url)),
            '@utils': fileURLToPath(new URL('./src/utils', import.meta.url)),
            '@stores': fileURLToPath(new URL('./src/stores', import.meta.url)),
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (
                        id.includes('node_modules/@material/web') ||
                        id.includes('node_modules/@material/material-color-utilities') ||
                        id.includes('node_modules/lit')
                    ) {
                        return 'material-vendor'
                    }
                    if (
                        id.includes('node_modules/react') ||
                        id.includes('node_modules/react-dom') ||
                        id.includes('node_modules/react-router') ||
                        id.includes('node_modules/@tanstack') ||
                        id.includes('node_modules/i18next') ||
                        id.includes('node_modules/react-i18next')
                    ) {
                        return 'react-vendor'
                    }
                    if (id.includes('node_modules/axios')) {
                        return 'axios-vendor'
                    }
                    if (id.includes('node_modules/lucide-react')) {
                        return 'icons-vendor'
                    }
                    if (id.includes('node_modules/marked') || id.includes('node_modules/dompurify')) {
                        return 'markdown-vendor'
                    }
                    return undefined
                },
            },
        },
        minify: 'terser',
        terserOptions: {
            compress: { drop_console: true },
        },
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:8080',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api/, ''),
            },
        },
    },
})
