import { defineConfig, devices } from '@playwright/test';

// Port réservé aux tests, différent du 8000 utilisé à la main : on ne teste jamais un autre serveur par erreur.
const PORT = 8123;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI), // un « test.only » oublié ferait sauter les autres parcours
  // Pas de nouvel essai en cas d'échec : un test instable doit se voir.
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure', // enregistrement du parcours, à ouvrir avec « npx playwright show-trace »
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    stderr: 'ignore', // le serveur y écrit chaque fichier demandé
  },
});
