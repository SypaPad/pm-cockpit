// @vitest-environment jsdom
// Remplacement de toutes les données : tout ou rien.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { remplacerTout } from '../src/stockage-sauvegarde.js';

const PROJETS = 'pm-cockpit.projets';
const RAID = 'pm-cockpit.raid';
const COMPTES_RENDUS = 'pm-cockpit.comptes-rendus';
const REGLAGES = 'pm-cockpit.reglages';

const nouvelles = { projets: [{ id: 'n' }], registres: { n: [] }, comptesRendus: { n: [] } };
const contenu = () => Object.fromEntries(Object.keys(localStorage).map((cle) => [cle, localStorage.getItem(cle)]));

// Comme quand la place manque : seule cette entrée refuse d'être écrite.
function bloquerEcriture(cleBloquee) {
  const vraie = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (cle, valeur) {
    if (cle === cleBloquee) throw new Error('plein');
    vraie.call(this, cle, valeur);
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PROJETS, '["anciens projets"]');
  localStorage.setItem(RAID, '{"anciens":"registres"}');
  localStorage.setItem(COMPTES_RENDUS, '{"anciens":"comptes rendus"}');
  localStorage.setItem(REGLAGES, '{"cle":"cle-de-test"}');
});

afterEach(() => vi.restoreAllMocks());

test('remplace les trois parties sans toucher aux réglages', () => {
  remplacerTout(nouvelles);
  expect(contenu()).toEqual({
    [PROJETS]: JSON.stringify(nouvelles.projets),
    [RAID]: JSON.stringify(nouvelles.registres),
    [COMPTES_RENDUS]: JSON.stringify(nouvelles.comptesRendus),
    [REGLAGES]: '{"cle":"cle-de-test"}',
  });
});

test.each([PROJETS, RAID, COMPTES_RENDUS])('si l’écriture de %s échoue, tout l’ancien contenu est rétabli', (cle) => {
  const avant = contenu();
  bloquerEcriture(cle);
  expect(() => remplacerTout(nouvelles)).toThrow('plein');
  expect(contenu()).toEqual(avant);
});

test('une entrée qui n’existait pas est retirée en cas d’échec', () => {
  localStorage.removeItem(PROJETS);
  const avant = contenu();
  bloquerEcriture(COMPTES_RENDUS);
  expect(() => remplacerTout(nouvelles)).toThrow('plein');
  expect(contenu()).toEqual(avant);
});
