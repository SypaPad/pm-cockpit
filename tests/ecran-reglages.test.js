// @vitest-environment jsdom
// L'écran seul, sans stockage : on regarde ce qu'il affiche et ce qu'il transmet à l'application.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { creerEcranReglages, MESSAGE_AUCUNE_CLE, MESSAGE_CLE_ENREGISTREE } from '../src/ecran-reglages.js';
import { MODELES } from '../src/stockage-reglages.js';

const SONNET = 'claude-sonnet-5-6';
let rappels;
let ecran;

const champCle = () => document.getElementById('champ-cle-api');
const champModele = () => document.getElementById('champ-modele');
const etat = () => document.querySelector('.etat-cle').textContent;
const boutonEffacer = () => document.querySelector('.bouton-effacer-cle');

beforeEach(() => {
  rappels = { onEnregistrerCle: vi.fn(), onEffacerCle: vi.fn(), onChoisirModele: vi.fn(), onRetour: vi.fn() };
  ecran = creerEcranReglages(rappels);
  document.body.replaceChildren(ecran.element);
  ecran.afficher({ clePresente: false, modele: MODELES[0].id });
});

test('le champ de la clé est masqué, étiqueté, et le navigateur est prié de ne pas le retenir', () => {
  expect(champCle().type).toBe('password');
  expect(champCle().autocomplete).toBe('off');
  expect(document.querySelector('label[for="champ-cle-api"]').textContent).toBe('Clé API Anthropic');
});

describe('état de la clé', () => {
  test('aucune clé : message, et pas de bouton « Effacer la clé »', () => {
    expect(etat()).toBe(MESSAGE_AUCUNE_CLE);
    expect(boutonEffacer().hidden).toBe(true);
  });

  test('clé présente : message, bouton « Effacer la clé », et champ vide', () => {
    champCle().value = 'cle-de-test';
    ecran.afficher({ clePresente: true, modele: MODELES[0].id });

    expect(etat()).toBe(MESSAGE_CLE_ENREGISTREE);
    expect(boutonEffacer().hidden).toBe(false);
    expect(champCle().value).toBe('');
  });
});

test('valider transmet la clé saisie', () => {
  champCle().value = 'cle-de-test';
  document.querySelector('.bouton-enregistrer-cle').click();

  expect(rappels.onEnregistrerCle).toHaveBeenCalledExactlyOnceWith('cle-de-test');
});

test('effacer et revenir préviennent l’application', () => {
  ecran.afficher({ clePresente: true, modele: MODELES[0].id });
  boutonEffacer().click();
  document.querySelector('.bouton-retour').click();

  expect(rappels.onEffacerCle).toHaveBeenCalledOnce();
  expect(rappels.onRetour).toHaveBeenCalledOnce();
});

test('la liste propose les modèles, montre celui qui est choisi et transmet un changement', () => {
  ecran.afficher({ clePresente: false, modele: SONNET });
  expect([...champModele().options].map((o) => o.textContent)).toEqual(['Haiku 5.5', 'Sonnet 5.6']);
  expect(champModele().value).toBe(SONNET);

  champModele().value = MODELES[0].id;
  champModele().dispatchEvent(new Event('change'));

  expect(rappels.onChoisirModele).toHaveBeenCalledExactlyOnceWith(MODELES[0].id);
});

test('une erreur s’affiche, puis disparaît au prochain affichage', () => {
  ecran.afficherErreurs(['Message']);
  expect(document.querySelector('.erreurs-reglages').textContent).toBe('Message');

  ecran.afficher({ clePresente: false, modele: SONNET });
  expect(document.querySelector('.erreurs-reglages').textContent).toBe('');
});
