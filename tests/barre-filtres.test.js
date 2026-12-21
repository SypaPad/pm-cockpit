// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { creerBarreFiltres } from '../src/barre-filtres.js';

let barre;
let recus;

beforeEach(() => {
  recus = [];
  barre = creerBarreFiltres({ onChanger: (reglages) => recus.push(reglages) });
  document.body.replaceChildren(barre.element);
});

const liste = (nom) => document.getElementById(`filtre-${nom}`);
const options = (nom) => [...liste(nom).options].map((o) => [o.value, o.textContent]);

// Simule un choix de l'utilisateur dans une liste déroulante.
function choisir(nom, valeur) {
  liste(nom).value = valeur;
  liste(nom).dispatchEvent(new Event('change'));
}

describe('au départ', () => {
  test('tri par météo, toutes les météos, tous les PM', () => {
    expect(barre.lire()).toEqual({ tri: 'meteo', meteo: '', pm: '' });
  });

  test('les options proposées', () => {
    expect(options('tri')).toEqual([
      ['meteo', 'Météo (rouge d’abord)'],
      ['fin', 'Date de fin (la plus proche d’abord)'],
    ]);
    expect(options('meteo')).toEqual([
      ['', 'Toutes'],
      ['vert', 'Vert'],
      ['orange', 'Orange'],
      ['rouge', 'Rouge'],
    ]);
    expect(options('pm')).toEqual([['', 'Tous']]);
  });

  test('chaque liste a une étiquette reliée', () => {
    const etiquettes = [...document.querySelectorAll('.filtre label')].map((l) => [l.htmlFor, l.textContent]);

    expect(etiquettes).toEqual([
      ['filtre-tri', 'Trier par'],
      ['filtre-meteo', 'Météo'],
      ['filtre-pm', 'PM'],
    ]);
  });
});

test('chaque changement prévient l’application avec tous les réglages', () => {
  barre.mettreAJourPms(['Alice Martin']);

  choisir('tri', 'fin');
  choisir('meteo', 'rouge');
  choisir('pm', 'Alice Martin');

  expect(recus).toEqual([
    { tri: 'fin', meteo: '', pm: '' },
    { tri: 'fin', meteo: 'rouge', pm: '' },
    { tri: 'fin', meteo: 'rouge', pm: 'Alice Martin' },
  ]);
});

describe('liste des PM', () => {
  test('les noms reçus sont proposés après « Tous »', () => {
    barre.mettreAJourPms(['Alice Martin', 'Bruno Petit']);

    expect(options('pm')).toEqual([
      ['', 'Tous'],
      ['Alice Martin', 'Alice Martin'],
      ['Bruno Petit', 'Bruno Petit'],
    ]);
  });

  test('le PM choisi reste choisi s’il existe toujours', () => {
    barre.mettreAJourPms(['Alice Martin', 'Bruno Petit']);
    choisir('pm', 'Bruno Petit');

    barre.mettreAJourPms(['Bruno Petit', 'Chloé Durand']);

    expect(barre.lire().pm).toBe('Bruno Petit');
  });

  test('le PM choisi a disparu : le filtre revient à « Tous »', () => {
    barre.mettreAJourPms(['Alice Martin', 'Bruno Petit']);
    choisir('pm', 'Bruno Petit');

    barre.mettreAJourPms(['Alice Martin']);

    expect(barre.lire().pm).toBe('');
  });

  test('du HTML dans un nom de PM est affiché comme du texte', () => {
    barre.mettreAJourPms(['<b>Alice</b>']);

    expect(options('pm')[1]).toEqual(['<b>Alice</b>', '<b>Alice</b>']);
    expect(barre.element.querySelector('b')).toBeNull();
  });
});
