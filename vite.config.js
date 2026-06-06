import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './', // <-- ESTE É O SEGREDO QUE ACABA COM A TELA BRANCA
});
