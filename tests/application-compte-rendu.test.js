// @vitest-environment jsdom
// Compte rendu « comme un utilisateur ». fetch est un faux : la vraie API n'est jamais appelée.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MESSAGES_APPEL } from '../src/appel-ia.js';
import { demarrerApplication } from '../src/application.js';
import { MESSAGE_ATTENTE, MESSAGE_AUCUNE_PROPOSITION, MESSAGE_SANS_CLE } from '../src/ecran-compte-rendu.js';
import { MESSAGES_REPONSE, MOTIFS } from '../src/verifier-reponse.js';

const projet = (id, titre) => ({ id, titre, pm: 'Alice', debut: '2026-12-01', fin: null, meteo: 'vert' });
const action = {
  id: 'ACT-1', type: 'action', intitule: 'Valider le budget', porteur: '', echeance: null, statut: 'ouvert',
  source: 'saisie manuelle', historique: [{ date: '2026-12-21', texte: 'créé' }],
};
const creation = {
  operation: 'creer', id: null, type: 'action', extrait: 'S. Roux relance avant vendredi.',
  intitule: 'Relancer le fournisseur', porteur: 'S. Roux', echeance: '2027-01-20', statut: 'ouvert',
};
const cloture = {
  operation: 'clore', id: 'ACT-1', type: null, extrait: 'Le budget est validé.',
  intitule: null, porteur: null, echeance: null, statut: null,
};
const miseAJour = { ...cloture, operation: 'mettre_a_jour', echeance: '2027-02-01', extrait: 'Repoussé au 1er février.' };

const contenuApi = (propositions, plus = {}) => ({
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: JSON.stringify({ propositions }) }],
  usage: { input_tokens: 3000, output_tokens: 1000 },
  ...plus,
});
const http = (contenu, status = 200) => new Response(JSON.stringify(contenu), { status });

let fetch;
const carte = (titre) => [...document.querySelectorAll('.projet')].find((c) => c.querySelector('.projet-titre').textContent === titre);
const ouvrir = (titre) => carte(titre).querySelector('.bouton-compte-rendu').click();
const panneau = () => document.querySelector('.compte-rendu');
const dans = (selecteur) => panneau().querySelector(selecteur);
const texte = () => document.getElementById('champ-compte-rendu');
const date = () => document.getElementById('champ-date-compte-rendu');
const boutonAnalyser = () => dans('.bouton-analyser');
const attendreFin = () => vi.waitFor(() => expect(boutonAnalyser().disabled).toBe(false));

function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  demarrerApplication(document.getElementById('app'));
}

function analyser(contenu = 'Compte rendu fictif', jour = '2027-01-05') {
  texte().value = contenu;
  date().value = jour;
  boutonAnalyser().click();
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('pm-cockpit.projets', JSON.stringify([projet('a', 'Projet A'), projet('b', 'Projet B')]));
  localStorage.setItem('pm-cockpit.raid', JSON.stringify({ a: [action] }));
  localStorage.setItem('pm-cockpit.reglages', JSON.stringify({ cle: 'cle-de-test', modele: 'claude-sonnet-5-6' }));
  fetch = vi.fn(async () => http(contenuApi([creation, cloture])));
  vi.stubGlobal('fetch', fetch);
  ouvrirLaPage();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ouverture', () => {
  test('la zone s’ouvre sous la carte du projet, date vide, et se referme', () => {
    ouvrir('Projet A');
    expect(carte('Projet A').contains(panneau())).toBe(true);
    expect(carte('Projet A').querySelector('.bouton-compte-rendu').getAttribute('aria-expanded')).toBe('true');
    expect(date().value).toBe('');
    ouvrir('Projet A');
    expect(panneau()).toBeNull();
  });

  test('registre et compte rendu ne sont pas ouverts en même temps', () => {
    ouvrir('Projet A');
    carte('Projet A').querySelector('.bouton-registre').click();
    expect(panneau()).toBeNull();
    expect(document.querySelector('.registre-raid')).not.toBeNull();
    expect(carte('Projet A').querySelector('.bouton-compte-rendu').getAttribute('aria-expanded')).toBe('false');

    ouvrir('Projet A');
    expect(document.querySelector('.registre-raid')).toBeNull();
    expect(panneau()).not.toBeNull();
  });

  test('chaque projet garde sa propre saisie', () => {
    ouvrir('Projet A');
    texte().value = 'Texte de A';
    ouvrir('Projet B');
    expect(texte().value).toBe('');
    ouvrir('Projet A');
    expect(texte().value).toBe('Texte de A');
  });
});

describe('avant l’appel', () => {
  test('texte et date obligatoires : message, aucun appel', () => {
    ouvrir('Projet A');
    analyser(' ', '');
    expect(dans('.erreurs-compte-rendu').textContent).toContain('Champs obligatoires');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('sans clé : message, aucun appel, et un bouton mène aux réglages', () => {
    localStorage.removeItem('pm-cockpit.reglages');
    ouvrir('Projet A');
    expect(dans('.bouton-ouvrir-reglages').hidden).toBe(true);
    analyser();
    expect(dans('.erreurs-compte-rendu').textContent).toBe(MESSAGE_SANS_CLE);
    expect(fetch).not.toHaveBeenCalled();

    dans('.bouton-ouvrir-reglages').click();
    expect(document.querySelector('.ecran-reglages').hidden).toBe(false);
  });
});

describe('appel réussi', () => {
  test('attente affichée et bouton désactivé : un seul envoi', async () => {
    let repondre;
    fetch.mockImplementation(() => new Promise((resolve) => (repondre = resolve)));
    ouvrir('Projet A');
    analyser();
    expect(dans('.etat-compte-rendu').textContent).toBe(MESSAGE_ATTENTE);
    expect(boutonAnalyser().disabled).toBe(true);
    dans('form').dispatchEvent(new Event('submit', { cancelable: true })); // touche Entrée
    expect(fetch).toHaveBeenCalledOnce();

    repondre(http(contenuApi([creation])));
    await attendreFin();
    expect(dans('.etat-compte-rendu').textContent).not.toBe(MESSAGE_ATTENTE);
  });

  test('la requête utilise la clé, le modèle choisi et le registre du projet', async () => {
    ouvrir('Projet A');
    analyser();
    await attendreFin();
    const [, options] = fetch.mock.calls[0];
    const corps = JSON.parse(options.body);
    expect(options.headers.get('x-api-key')).toBe('cle-de-test');
    expect(corps.model).toBe('claude-sonnet-5-6');
    expect(JSON.parse(corps.messages[0].content).registre.map((e) => e.id)).toEqual(['ACT-1']);
  });

  test('propositions en lecture seule, coût affiché, registre inchangé', async () => {
    fetch.mockImplementation(async () => http(contenuApi([creation, miseAJour])));
    const avant = localStorage.getItem('pm-cockpit.raid');
    ouvrir('Projet A');
    analyser();
    await attendreFin();

    const propositions = [...panneau().querySelectorAll('.proposition')].map((p) => p.textContent);
    expect(propositions).toHaveLength(2);
    for (const attendu of ['Créer', 'Action', 'Relancer le fournisseur', 'S. Roux', '20/01/2027', creation.extrait]) {
      expect(propositions[0]).toContain(attendu);
    }
    for (const attendu of ['Mettre à jour ACT-1', 'Valider le budget', '01/02/2027', miseAJour.extrait]) {
      expect(propositions[1]).toContain(attendu);
    }
    expect(panneau().querySelectorAll('.proposition button, .proposition input')).toHaveLength(0);
    expect(dans('.cout').textContent).toContain('0,016');
    expect(localStorage.getItem('pm-cockpit.raid')).toBe(avant);
  });

  test('une proposition refusée est affichée avec son motif', async () => {
    fetch.mockImplementation(async () => http(contenuApi([{ ...cloture, id: 'ACT-9' }, null])));
    ouvrir('Projet A');
    analyser();
    await attendreFin();
    const refusees = [...panneau().querySelectorAll('.proposition-refusee')].map((p) => p.textContent);
    expect(refusees[0]).toContain(MOTIFS.idInconnu('ACT-9'));
    expect(refusees[0]).toContain(cloture.extrait);
    expect(refusees[1]).toContain(MOTIFS.pasObjet);
  });

  test('aucune proposition', async () => {
    fetch.mockImplementation(async () => http(contenuApi([])));
    ouvrir('Projet A');
    analyser();
    await attendreFin();
    expect(dans('.etat-compte-rendu').textContent).toBe(MESSAGE_AUCUNE_PROPOSITION);
  });

  test('du HTML dans la réponse s’affiche comme du texte', async () => {
    const piege = '<img src=x onerror=alert(1)>';
    fetch.mockImplementation(async () => http(contenuApi([{ ...creation, intitule: piege, extrait: piege }])));
    ouvrir('Projet A');
    analyser(piege);
    await attendreFin();
    expect(dans('.proposition').textContent).toContain(piege);
    expect(document.querySelector('img')).toBeNull();
  });

  test('projet changé pendant l’appel : le résultat reste attaché au bon projet', async () => {
    let repondre;
    fetch.mockImplementation(() => new Promise((resolve) => (repondre = resolve)));
    ouvrir('Projet A');
    analyser();
    ouvrir('Projet B');
    repondre(http(contenuApi([creation])));
    await new Promise((resolve) => setTimeout(resolve));
    expect(panneau().querySelectorAll('.proposition')).toHaveLength(0);

    ouvrir('Projet A');
    await attendreFin();
    expect(panneau().querySelectorAll('.proposition')).toHaveLength(1);
  });

  test('le contrôle utilise le registre au moment de la réponse', async () => {
    let repondre;
    fetch.mockImplementation(() => new Promise((resolve) => (repondre = resolve)));
    ouvrir('Projet A');
    analyser();
    carte('Projet A').querySelector('.bouton-registre').click();
    document.querySelector('.bouton-clore').click(); // ACT-1 est clos pendant l'appel
    repondre(http(contenuApi([cloture])));
    ouvrir('Projet A');
    await attendreFin();
    expect(dans('.proposition-refusee').textContent).toContain(MOTIFS.dejaClos('ACT-1'));
  });
});

describe('appel en échec', () => {
  test('erreur de l’API : message, saisie conservée, bouton réactivé, clé jamais montrée', async () => {
    const consoles = ['log', 'info', 'warn', 'error'].map((nom) => vi.spyOn(console, nom).mockImplementation(() => {}));
    fetch.mockImplementation(async () => http({ error: { type: 'authentication_error', message: 'cle-de-test' } }, 401));
    ouvrir('Projet A');
    analyser('Mon texte');
    await attendreFin();
    expect(dans('.erreurs-compte-rendu').textContent).toBe(MESSAGES_APPEL.cle);
    expect(texte().value).toBe('Mon texte');
    expect(date().value).toBe('2027-01-05');
    expect(document.documentElement.outerHTML).not.toContain('cle-de-test');
    for (const espion of consoles) expect(espion).not.toHaveBeenCalled();
  });

  test('réponse coupée : message, et coût affiché quand même', async () => {
    fetch.mockImplementation(async () => http(contenuApi([creation], { stop_reason: 'max_tokens' })));
    ouvrir('Projet A');
    analyser();
    await attendreFin();
    expect(dans('.erreurs-compte-rendu').textContent).toBe(MESSAGES_REPONSE.coupee);
    expect(panneau().querySelectorAll('.proposition')).toHaveLength(0);
    expect(dans('.cout').textContent).toContain('0,016');
  });

  test('un nouvel appel efface l’erreur précédente', async () => {
    fetch.mockImplementationOnce(async () => http({}, 529));
    ouvrir('Projet A');
    analyser();
    await attendreFin();
    expect(dans('.erreurs-compte-rendu').textContent).toBe(MESSAGES_APPEL.surcharge);
    analyser();
    await attendreFin();
    expect(dans('.erreurs-compte-rendu').textContent).toBe('');
    expect(panneau().querySelectorAll('.proposition')).toHaveLength(2);
  });
});
