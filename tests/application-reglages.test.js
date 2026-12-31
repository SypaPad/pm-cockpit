// @vitest-environment jsdom
// Réglages « comme un utilisateur » : on clique, et on regarde la page et le stockage.
// Aucune vraie clé API : seulement la valeur factice « cle-de-test ».
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { demarrerApplication } from '../src/application.js';
import { MESSAGE_AUCUNE_CLE, MESSAGE_CLE_ENREGISTREE } from '../src/ecran-reglages.js';
import { MESSAGE_STOCKAGE } from '../src/formulaire.js';
import { MESSAGE_CLE_VIDE } from '../src/stockage-reglages.js';

const SONNET = 'claude-sonnet-5-6';

function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  demarrerApplication(document.getElementById('app'));
}

const boutonReglages = () => document.querySelector('.bouton-reglages');
const ecranReglages = () => document.querySelector('.ecran-reglages');
const ecranPortefeuille = () => document.querySelector('.ecran-portefeuille');
const champCle = () => document.getElementById('champ-cle-api');
const champModele = () => document.getElementById('champ-modele');
const etat = () => document.querySelector('.etat-cle').textContent;
const erreurs = () => document.querySelector('.erreurs-reglages').textContent;
const stockes = () => JSON.parse(localStorage.getItem('pm-cockpit.reglages'));

function enregistrerCle(cle) {
  champCle().value = cle;
  document.querySelector('.bouton-enregistrer-cle').click();
}

function choisirModele(modele) {
  champModele().value = modele;
  champModele().dispatchEvent(new Event('change'));
}

beforeEach(() => {
  localStorage.clear();
  ouvrirLaPage();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('navigation', () => {
  test('à l’ouverture, le portefeuille est visible et les réglages cachés', () => {
    expect(ecranPortefeuille().hidden).toBe(false);
    expect(ecranReglages().hidden).toBe(true);
  });

  test('aller aux réglages et revenir garde la saisie en cours du portefeuille', () => {
    document.getElementById('champ-titre').value = 'Saisie en cours';

    boutonReglages().click();
    expect(ecranPortefeuille().hidden).toBe(true);
    expect(ecranReglages().hidden).toBe(false);

    document.querySelector('.bouton-retour').click();
    expect(ecranPortefeuille().hidden).toBe(false);
    expect(ecranReglages().hidden).toBe(true);
    expect(document.getElementById('champ-titre').value).toBe('Saisie en cours');
  });

  test('au clavier, le focus suit l’écran affiché', () => {
    expect(document.activeElement).toBe(document.body); // rien n'est volé à l'ouverture de la page

    boutonReglages().click();
    expect(document.activeElement).toBe(document.querySelector('.bouton-retour'));

    document.querySelector('.bouton-retour').click();
    expect(document.activeElement).toBe(boutonReglages());
  });

  test('une clé tapée sans être enregistrée est vidée au retour', () => {
    boutonReglages().click();
    champCle().value = 'cle-de-test';
    document.querySelector('.bouton-retour').click();

    expect(champCle().value).toBe('');
    expect(stockes()).toBeNull();
  });
});

describe('clé API', () => {
  beforeEach(() => boutonReglages().click());

  test('la clé enregistrée est retrouvée après rechargement, sans jamais apparaître dans la page', () => {
    enregistrerCle('cle-de-test');
    expect(etat()).toBe(MESSAGE_CLE_ENREGISTREE);
    expect(champCle().value).toBe('');

    ouvrirLaPage();
    boutonReglages().click();

    expect(etat()).toBe(MESSAGE_CLE_ENREGISTREE);
    expect(champCle().value).toBe('');
    expect(document.documentElement.outerHTML).not.toContain('cle-de-test');
    expect(window.location.href).not.toContain('cle-de-test');
  });

  test('une clé vide est refusée avec un message, et rien n’est enregistré', () => {
    enregistrerCle('   ');

    expect(erreurs()).toBe(MESSAGE_CLE_VIDE);
    expect(stockes()).toBeNull();
  });

  test('effacer la clé garde le modèle choisi', () => {
    enregistrerCle('cle-de-test');
    choisirModele(SONNET);
    document.querySelector('.bouton-effacer-cle').click();

    expect(etat()).toBe(MESSAGE_AUCUNE_CLE);
    expect(stockes()).toEqual({ cle: null, modele: SONNET });
  });

  test('stockage bloqué : un message s’affiche, sans la clé, et rien n’est écrit dans la console', () => {
    const consoles = ['log', 'info', 'warn', 'error', 'debug'].map((nom) =>
      vi.spyOn(console, nom).mockImplementation(() => {}),
    );
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('stockage plein');
    });
    enregistrerCle('cle-de-test');

    expect(erreurs()).toBe(MESSAGE_STOCKAGE);
    expect(etat()).toBe(MESSAGE_AUCUNE_CLE);
    for (const espion of consoles) expect(espion).not.toHaveBeenCalled();
  });
});

test('le modèle choisi est enregistré tout de suite et retrouvé après rechargement', () => {
  boutonReglages().click();
  choisirModele(SONNET);

  ouvrirLaPage();
  boutonReglages().click();

  expect(champModele().value).toBe(SONNET);
});
