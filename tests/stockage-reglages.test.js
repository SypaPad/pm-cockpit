// @vitest-environment jsdom
// Aucune vraie clé API dans ces tests : seulement la valeur factice « cle-de-test ».
import { beforeEach, describe, expect, test } from 'vitest';
import {
  chargerReglages,
  effacerCle,
  enregistrerCle,
  enregistrerModele,
  MESSAGE_CLE_VIDE,
  MODELE_PAR_DEFAUT,
  MODELES,
} from '../src/stockage-reglages.js';

const CLE_STOCKAGE = 'pm-cockpit.reglages';
const HAIKU = 'claude-haiku-5-5';
const SONNET = 'claude-sonnet-5-6';

function stocker(valeur) {
  localStorage.setItem(CLE_STOCKAGE, typeof valeur === 'string' ? valeur : JSON.stringify(valeur));
}

beforeEach(() => {
  localStorage.clear();
});

describe('modèles proposés', () => {
  test('Haiku 5.5 et Sonnet 5.6, Haiku par défaut', () => {
    expect(MODELES).toEqual([
      { id: HAIKU, libelle: 'Haiku 5.5' },
      { id: SONNET, libelle: 'Sonnet 5.6' },
    ]);
    expect(MODELE_PAR_DEFAUT).toBe(HAIKU);
  });
});

describe('clé API', () => {
  test('sans réglage enregistré : aucune clé, modèle par défaut', () => {
    expect(chargerReglages()).toEqual({ cle: null, modele: HAIKU });
  });

  test('une clé enregistrée est retrouvée, sans les espaces ni le retour à la ligne autour', () => {
    expect(enregistrerCle('  cle-de-test \n')).toEqual([]);

    expect(chargerReglages().cle).toBe('cle-de-test');
  });

  test.each(['', '   '])('une clé vide (« %s ») est refusée et la clé déjà enregistrée est gardée', (vide) => {
    enregistrerCle('cle-de-test');

    expect(enregistrerCle(vide)).toEqual([MESSAGE_CLE_VIDE]);
    expect(chargerReglages().cle).toBe('cle-de-test');
  });

  test('effacer la clé la retire vraiment du navigateur et garde le modèle choisi', () => {
    enregistrerCle('cle-de-test');
    enregistrerModele(SONNET);

    effacerCle();

    expect(chargerReglages()).toEqual({ cle: null, modele: SONNET });
    expect(localStorage.getItem(CLE_STOCKAGE)).not.toContain('cle-de-test');
  });
});

describe('modèle', () => {
  test('changer de modèle garde la clé, et changer de clé garde le modèle', () => {
    enregistrerCle('cle-de-test');
    enregistrerModele(SONNET);
    expect(chargerReglages()).toEqual({ cle: 'cle-de-test', modele: SONNET });

    enregistrerCle('autre-cle-de-test');
    expect(chargerReglages()).toEqual({ cle: 'autre-cle-de-test', modele: SONNET });
  });
});

describe('réglages illisibles', () => {
  test.each([
    ['du texte qui n’est pas du JSON', '{oups'],
    ['null', null],
    ['une liste', []],
    ['un nombre', 42],
  ])('%s : réglages par défaut, sans erreur', (_nom, contenu) => {
    stocker(contenu);

    expect(chargerReglages()).toEqual({ cle: null, modele: HAIKU });
  });

  test('un modèle inconnu est remplacé par le modèle par défaut, la clé est gardée', () => {
    stocker({ cle: 'cle-de-test', modele: 'modele-disparu' });

    expect(chargerReglages()).toEqual({ cle: 'cle-de-test', modele: HAIKU });
  });

  test.each([42, '', '   ', {}])('une clé illisible (%j) compte comme absente, le modèle est gardé', (cle) => {
    stocker({ cle, modele: SONNET });

    expect(chargerReglages()).toEqual({ cle: null, modele: SONNET });
  });
});

test('les projets et les registres ne sont pas touchés, et la clé n’est écrite que dans les réglages', () => {
  localStorage.setItem('pm-cockpit.projets', '[]');
  localStorage.setItem('pm-cockpit.raid', '{}');

  enregistrerCle('cle-de-test');

  expect(localStorage.getItem('pm-cockpit.projets')).toBe('[]');
  expect(localStorage.getItem('pm-cockpit.raid')).toBe('{}');
  expect(localStorage).toHaveLength(3);
  expect(localStorage.getItem(CLE_STOCKAGE)).toContain('cle-de-test');
});
