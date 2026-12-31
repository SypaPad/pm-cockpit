// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { chargerComptesRendus, enregistrerComptesRendus } from '../src/stockage-comptes-rendus.js';

const CLE = 'pm-cockpit.comptes-rendus';
const proposition = {
  operation: 'clore', id: 'ACT-1', type: null, extrait: 'Fini.', intitule: null, porteur: null, echeance: null, statut: null,
};
const compteRendu = {
  id: 'CR-1', date: '2027-01-05', texte: 'Texte',
  propositions: [
    { proposition, sort: 'en-attente' },
    { proposition, sort: 'rejetee' },
    { proposition, sort: 'acceptee', idElement: 'ACT-1', corrigee: true },
    { proposition: null, sort: 'refusee', motif: 'Illisible' },
  ],
};
const avec = (entree) => ({ ...compteRendu, propositions: [entree] });

beforeEach(() => localStorage.clear());

test('retrouvés à l’identique, sans toucher aux autres entrées', () => {
  localStorage.setItem('pm-cockpit.raid', '{"a":[]}');
  enregistrerComptesRendus({ a: [compteRendu] });
  expect(chargerComptesRendus()).toEqual({ a: [compteRendu] });
  expect(localStorage.getItem('pm-cockpit.raid')).toBe('{"a":[]}');
});

test.each([null, '{oups', '[]', '3', '"texte"'])('contenu absent ou corrompu (%s) : aucun compte rendu', (contenu) => {
  if (contenu !== null) localStorage.setItem(CLE, contenu);
  expect(chargerComptesRendus()).toEqual({});
});

test.each([
  ['null', null],
  ['id', { ...compteRendu, id: 'x' }],
  ['date', { ...compteRendu, date: '2027-02-30' }],
  ['texte', { ...compteRendu, texte: 3 }],
  ['propositions', { ...compteRendu, propositions: 'x' }],
  ['entrée nulle', avec(null)],
  ['sort inconnu', avec({ proposition, sort: 'autre' })],
  ['forme de la proposition', avec({ proposition: { ...proposition, type: 'jalon' }, sort: 'en-attente' })],
  ['acceptée sans id', avec({ proposition, sort: 'acceptee', corrigee: false })],
  ['refusée sans motif', avec({ proposition: null, sort: 'refusee' })],
])('un compte rendu illisible est écarté seul : %s', (_nom, mauvais) => {
  localStorage.setItem(CLE, JSON.stringify({ a: [mauvais, { ...compteRendu, id: 'CR-2' }], b: 'x' }));
  expect(chargerComptesRendus()).toEqual({ a: [{ ...compteRendu, id: 'CR-2' }] });
});
