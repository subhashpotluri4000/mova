import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
  test: { env: { VITE_SUPABASE_URL: 'https://test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-key' }, environment: 'jsdom', setupFiles: ['./src/test/setup.js'], globals: true },
  css: {
    preprocessorOptions: {
      scss: {
        // Bootstrap's own SCSS triggers harmless deprecation warnings on newer Sass.
        quietDeps: true,
        silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls'],
      },
    },
  },
})
