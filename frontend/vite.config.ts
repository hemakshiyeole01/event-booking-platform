import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The backend only allows requests from this exact address (CORS)
  server: { port: 5173, strictPort: true },
});