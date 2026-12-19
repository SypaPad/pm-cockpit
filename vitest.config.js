import { defineConfig } from 'vitest/config';

// Fuseau horaire fixé pour les tests : GitHub Actions tourne en UTC, ton PC en heure de Paris.
// Sans ça, un test de « date du jour » pourrait passer chez toi et échouer en ligne (ou l'inverse).
process.env.TZ = 'Europe/Paris';

export default defineConfig({});
