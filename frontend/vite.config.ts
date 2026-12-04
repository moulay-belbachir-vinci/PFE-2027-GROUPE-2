/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Chemin absolu d'un fichier de node_modules (pour les alias de test ci-dessous)
const nodeModule = (file: string) => fileURLToPath(new URL(`./node_modules/${file}`, import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Lit frontend/.env (copié depuis .env)
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Dev local : /api/... est relayé vers le backend (en Docker, c'est nginx qui le fait)
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
    // Tests (Vitest) : jsdom simule un navigateur (DOM, localStorage) dans Node
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // react-router-dom se résout en CommonJS dans Node, et charge alors sa propre copie de
      // react-router : un <Link> importé de 'react-router' ne trouverait pas le routeur créé avec
      // 'react-router-dom'. On force les deux paquets sur leur version ESM (une seule copie).
      alias: [
        { find: /^react-router-dom$/, replacement: nodeModule('react-router-dom/dist/index.mjs') },
        { find: /^react-router$/, replacement: nodeModule('react-router/dist/development/index.mjs') },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      },
    },
  }
})
