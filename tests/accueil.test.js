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
  expect(app.querySelector('.version').textContent).toBe('Version 1.0.0');
});

// La version est écrite à trois endroits : ce test échoue si l'un d'eux est oublié lors d'une montée de version.
// Elle s'affiche en entier, MAJEUR.MINEUR.CORRECTIF : une correction (1.0.1) se distingue de la version qu'elle corrige.
test('la version affichée correspond à celle de package.json et de package-lock.json', () => {
  const versionPaquet = lireJson('../package.json').version;
  const verrou = lireJson('../package-lock.json');

  expect(VERSION).toBe(versionPaquet);
  expect(verrou.version).toBe(versionPaquet);
  expect(verrou.packages[''].version).toBe(versionPaquet);
});
