import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages: https://gisangyu.github.io/weatherUp/
export default defineConfig({
  base: '/weatherUp/',
  plugins: [react()],
});
