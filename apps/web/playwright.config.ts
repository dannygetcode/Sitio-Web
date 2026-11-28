import { defineConfig, devices } from '@playwright/test';

// Levanta la API (PGlite en memoria, catálogo de semilla) y la web. En local reutiliza los que ya estén corriendo.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'es-CO',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } }, grepInvert: /@movil/ },
    { name: 'movil', use: { ...devices['Pixel 7'] }, grep: /@movil/ },
  ],
  webServer: [
    {
      command: 'npm run start --workspace apps/api',
      cwd: '../..',
      url: 'http://localhost:4000/api/salud',
      reuseExistingServer: !process.env.CI,
      env: {
        PGLITE_CARPETA: 'memory://',
        ADMIN_EMAIL: 'admin@lanasdesali.local',
        ADMIN_PASSWORD: 'admin-local-123',
        LIMITAR_PETICIONES: 'false',
      },
      timeout: 120_000,
    },
    {
      command: process.env.CI ? 'npx next start -p 3000' : 'npx next dev -p 3000',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
