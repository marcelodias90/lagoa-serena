import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// O front chama /api/* na própria origem e o Vite repassa para a API.
// Assim o cookie de sessão é "same-origin" e a proteção contra CSRF da API
// aceita os POSTs sem precisar abrir CORS. Em produção, o mesmo papel é de
// um proxy reverso (nginx, por exemplo) servindo front e API no mesmo domínio.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
