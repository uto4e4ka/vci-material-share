import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mockSitesApi } from './devApiMock.ts'

// В dev площадки и сессия берутся из devApiMock.ts, файл в репозитории.
// Прокси на бэкенд :8080 подключается в задаче с настоящим API.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    mockSitesApi(),
  ],
  server: {
    // Порт должен совпадать с redirect_uri клиента spring-backend в Keycloak (http://localhost:3000/callback)
    port: 3000,
    strictPort: true,
  },
})
