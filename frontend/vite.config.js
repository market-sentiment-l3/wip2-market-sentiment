import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Lokal laufen die Azure Functions auf Port 7071 (cd api && npm start)
    proxy: { '/api': 'http://localhost:7071' },
  },
});
