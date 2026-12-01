import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // Real environment variables win over values from a local .env file.
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }

  // The evaluator may supply the API URL under any of these names.
  const apiBase =
    env.VITE_API_BASE_URL ||
    env.REACT_APP_API_BASE_URL ||
    env.API_BASE_URL ||
    'http://127.0.0.1:8000'

  const host = env.HOST || '127.0.0.1'

  return {
    plugins: [react()],
    define: { __API_BASE_URL__: JSON.stringify(apiBase.replace(/\/$/, '')) },
    server: { host, port: Number(env.PORT) || 5173, strictPort: true },
    preview: { host, port: Number(env.PORT) || 4173 },
  }
})
