import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/v1/': {
        target: 'http://127.0.0.1:5000',
        configure(proxy) {
          proxy.on('proxyReq', (upstream, req) => {
            // Only remove Origin for same-origin requests from the local Vite app.
            if (req.headers.origin === 'http://' + req.headers.host) {
              upstream.removeHeader('origin')
            }
          })
        },
      },
    },
  },
})
