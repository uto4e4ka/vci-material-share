import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    // Порт должен совпадать с redirect_uri клиента spring-backend в Keycloak (http://localhost:3000/callback)
    port: 3000,
    strictPort: true,
    // Запросы к API идут через dev-сервер: для браузера это тот же origin,
    // поэтому httpOnly-cookie с токенами ставятся и отправляются без CORS
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
