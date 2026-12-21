import { describe, expect, test } from 'vitest';
import { filtrerProjets, listePms, trierProjets } from '../src/tri-filtres.js';

const projet = (id, meteo, fin, pm = 'Alice Martin') => ({ id, titre: id, pm, debut: '2026-01-01', fin, meteo });
const ids = (projets) => projets.map((p) => p.id);

describe('tri par météo (tri par défaut)', () => {
  test('rouge, puis orange, puis vert', () => {
    const projets = [projet('v', 'vert', null), projet('r', 'rouge', null), projet('o', 'orange', null)];

    expect(ids(trierProjets(projets, 'meteo'))).toEqual(['r', 'o', 'v']);
    expect(ids(trierProjets(projets))).toEqual(['r', 'o', 'v']);
  });

  test('à météo égale, l’ordre d’ajout est conservé', () => {
    const projets = [projet('v1', 'vert', null), projet('r1', 'rouge', null), projet('v2', 'vert', null), projet('r2', 'rouge', null)];

    expect(ids(trierProjets(projets, 'meteo'))).toEqual(['r1', 'r2', 'v1', 'v2']);
  });

  test('un critère inconnu revient au tri par météo', () => {
    const projets = [projet('v', 'vert', null), projet('r', 'rouge', null)];

    expect(ids(trierProjets(projets, 'n’importe quoi'))).toEqual(['r', 'v']);
  });
});

describe('tri par date de fin', () => {
  test('la plus proche d’abord, les projets sans date de fin en bas', () => {
    const projets = [
      projet('sans1', 'vert', null),
      projet('mars', 'vert', '2027-03-31'),
      projet('janvier', 'vert', '2027-01-15'),
      projet('sans2', 'vert', null),
      projet('decembre', 'vert', '2026-12-20'),
    ];

    expect(ids(trierProjets(projets, 'fin'))).toEqual(['decembre', 'janvier', 'mars', 'sans1', 'sans2']);
  });

  test('à date de fin égale, l’ordre d’ajout est conservé', () => {
    const projets = [projet('a', 'vert', '2027-01-15'), projet('b', 'rouge', '2027-01-15')];

    expect(ids(trierProjets(projets, 'fin'))).toEqual(['a', 'b']);
  });
});

test('trier ne modifie pas la liste d’origine', () => {
  const projets = [projet('v', 'vert', null), projet('r', 'rouge', null)];

  trierProjets(projets, 'meteo');

  expect(ids(projets)).toEqual(['v', 'r']);
});

describe('filtres', () => {
  const projets = [
    projet('a', 'rouge', null, 'Alice Martin'),
    projet('b', 'vert', null, 'Bruno Petit'),
    projet('c', 'rouge', null, 'Bruno Petit'),
    projet('d', 'orange', null, 'Alice Martin'),
  ];

  test('sans filtre (valeurs vides), tous les projets restent, dans le même ordre', () => {
    expect(ids(filtrerProjets(projets, { meteo: '', pm: '' }))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(filtrerProjets(projets))).toEqual(['a', 'b', 'c', 'd']);
  });

  test('par météo', () => {
    expect(ids(filtrerProjets(projets, { meteo: 'rouge' }))).toEqual(['a', 'c']);
  });

  test('par PM', () => {
    expect(ids(filtrerProjets(projets, { pm: 'Alice Martin' }))).toEqual(['a', 'd']);
  });

  test('les deux filtres se cumulent', () => {
    expect(ids(filtrerProjets(projets, { meteo: 'rouge', pm: 'Bruno Petit' }))).toEqual(['c']);
  });

  test('aucun projet ne correspond : liste vide', () => {
    expect(filtrerProjets(projets, { meteo: 'orange', pm: 'Bruno Petit' })).toEqual([]);
  });
});

describe('liste des PM', () => {
  test('sans doublon, dans l’ordre alphabétique, accents compris', () => {
    const projets = [
      projet('a', 'vert', null, 'Bruno Petit'),
      projet('b', 'vert', null, 'Émilie Roux'),
      projet('c', 'vert', null, 'Alice Martin'),
      projet('d', 'vert', null, 'Bruno Petit'),
      projet('e', 'vert', null, 'Fabien Noël'),
    ];

    expect(listePms(projets)).toEqual(['Alice Martin', 'Bruno Petit', 'Émilie Roux', 'Fabien Noël']);
  });

  test('portefeuille vide : aucun PM', () => {
    expect(listePms([])).toEqual([]);
  });
});
