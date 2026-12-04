import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
// Com servidor (npm run build = modo "servidor", ou VITE_API_URL), o motor e os filtros não entram no pacote do app.
export default defineConfig(({ mode }) => {
  const comServidor = mode === 'servidor' || !!process.env.VITE_API_URL;
  return {
    base: './', plugins: [react()], worker: { format: 'es' }, server: { port: 5173 },
    resolve: { alias: { '#motor': fileURLToPath(new URL(comServidor ? './src/motor-vazio.ts' : './src/motor-local.ts', import.meta.url)) } },
  };
});
