import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    resolve: {
      // "@/shared/..." means "src/shared/..." so imports never need ../../../
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        // In dev the browser calls /api on this server, and Vite forwards it to the real API.
        // That avoids CORS. Default target is the local API; set VITE_API_TARGET in
        // .env.development.local to point dev at the Azure API instead.
        '/api': {
          target: env.VITE_API_TARGET || 'https://localhost:7232',
          changeOrigin: true,
          secure: false, // the local .NET dev certificate is self-signed
        },
        // The chat calls /agent/chat; Vite forwards it to the Python agent (agents/server.py) as /chat.
        // Default is the local agent; set VITE_AGENT_TARGET in .env.development.local to change it.
        '/agent': {
          target: env.VITE_AGENT_TARGET || 'http://127.0.0.1:8001',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/agent/, ''),
        },
      },
    },
  }
})
