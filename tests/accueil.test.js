// @vitest-environment jsdom
import { test, expect } from 'vitest';
import { afficherAccueil, VERSION } from '../src/accueil.js';

test('la page d’accueil affiche le titre et la version', () => {
  document.body.innerHTML = '<main id="app"></main>';
  const app = document.getElementById('app');

  afficherAccueil(app);

  expect(app.querySelector('h1').textContent).toBe('PM Cockpit');
  expect(app.querySelector('.version').textContent).toBe('Version 0.1');
  expect(VERSION).toBe('0.1');
});
