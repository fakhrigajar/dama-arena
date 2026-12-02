import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Nisbi yollar: sayt istənilən qovluqda / statik hostda işləsin
  base: './',
  worker: { format: 'es' },
});
