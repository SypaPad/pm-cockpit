// Règles des comptes rendus gardés : fonctions pures.
import { describe, expect, test } from 'vitest';
import {
  ajouterCompteRendu, changerSort, comptesRendusDuProjet, trierComptesRendus,
} from '../src/comptes-rendus.js';

const proposition = { operation: 'clore', id: 'ACT-1', extrait: 'Fini.' };
const analyse = (date = '2027-01-05') => ({
  date, texte: 'Texte', propositions: [proposition, proposition], refusees: [{ proposition: null, motif: 'Illisible' }],
});

describe('ajout', () => {
  test('garde date, texte et sort de chaque proposition', () => {
    expect(ajouterCompteRendu([], analyse())).toEqual([{
      id: 'CR-1', date: '2027-01-05', texte: 'Texte',
      propositions: [
        { proposition, sort: 'en-attente' },
        { proposition, sort: 'en-attente' },
        { proposition: null, sort: 'refusee', motif: 'Illisible' },
      ],
    }]);
  });

  test('un id n’est jamais donné deux fois, même si un compte rendu a été écarté', () => {
    const suite = ajouterCompteRendu([{ ...ajouterCompteRendu([], analyse())[0], id: 'CR-7' }], analyse());
    expect(suite.map((cr) => cr.id)).toEqual(['CR-7', 'CR-8']);
  });
});

test('du plus récent au plus ancien ; à date égale, le dernier analysé d’abord', () => {
  let liste = [];
  for (const date of ['2027-01-05', '2027-01-12', '2027-01-05']) liste = ajouterCompteRendu(liste, analyse(date));
  expect(trierComptesRendus(liste).map((cr) => cr.id)).toEqual(['CR-2', 'CR-3', 'CR-1']);
  expect(liste.map((cr) => cr.id)).toEqual(['CR-1', 'CR-2', 'CR-3']);
});

describe('sort d’une proposition', () => {
  const liste = ajouterCompteRendu([], analyse());

  test('change seulement la proposition visée', () => {
    const suite = changerSort(liste, 'CR-1', 1, { sort: 'acceptee', idElement: 'ACT-1', corrigee: false });
    expect(suite[0].propositions.map((p) => p.sort)).toEqual(['en-attente', 'acceptee', 'refusee']);
    expect(suite[0].propositions[1]).toEqual({ proposition, sort: 'acceptee', idElement: 'ACT-1', corrigee: false });
    expect(liste[0].propositions[1].sort).toBe('en-attente');
  });

  test('null si elle n’est pas en attente : jamais traitée deux fois', () => {
    const suite = changerSort(liste, 'CR-1', 0, { sort: 'rejetee' });
    expect(changerSort(suite, 'CR-1', 0, { sort: 'acceptee', idElement: 'ACT-1' })).toBeNull();
    expect(changerSort(liste, 'CR-1', 2, { sort: 'rejetee' })).toBeNull();
    expect(changerSort(liste, 'CR-1', 9, { sort: 'rejetee' })).toBeNull();
    expect(changerSort(liste, 'CR-9', 0, { sort: 'rejetee' })).toBeNull();
  });
});

test('un projet sans compte rendu a une liste vide, même avec un id piégé', () => {
  expect(comptesRendusDuProjet({}, 'a')).toEqual([]);
  expect(comptesRendusDuProjet({}, 'constructor')).toEqual([]);
});
