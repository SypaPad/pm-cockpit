// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';
import { afficherAccueil, VERSION } from '../src/accueil.js';

const lireJson = (chemin) => JSON.parse(readFileSync(new URL(chemin, import.meta.url), 'utf8'));

test('la page d’accueil affiche le titre et la version', () => {
  document.body.innerHTML = '<main id="app"></main>';
  const app = document.getElementById('app');

  afficherAccueil(app);

  expect(app.querySelector('h1').textContent).toBe('PM Cockpit');
  expect(app.querySelector('.version').textContent).toBe('Version 0.4');
});

// La version est écrite à trois endroits : ce test échoue si l'un d'eux est oublié lors d'une montée de version.
// La page affiche MAJEUR.MINEUR (0.2), package.json porte MAJEUR.MINEUR.CORRECTIF (0.2.0).
test('la version affichée correspond à celle de package.json et de package-lock.json', () => {
  const versionPaquet = lireJson('../package.json').version;
  const verrou = lireJson('../package-lock.json');
  const [majeur, mineur] = versionPaquet.split('.');

  expect(VERSION).toBe(`${majeur}.${mineur}`);
  expect(verrou.version).toBe(versionPaquet);
  expect(verrou.packages[''].version).toBe(versionPaquet);
});
