import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/appex-esport/owner/',
  server: {
    port: 5174,
    strictPort: true
  }
});
