// @vitest-environment jsdom
// Validation des propositions « comme un utilisateur ». fetch est un faux : la vraie API n'est jamais appelée.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { demarrerApplication } from '../src/application.js';
import { MESSAGE_NON_GARDE } from '../src/ecran-compte-rendu.js';
import { MESSAGE_STOCKAGE } from '../src/formulaire.js';
import { MOTIFS } from '../src/verifier-reponse.js';

const RAID = 'pm-cockpit.raid';
const COMPTES_RENDUS = 'pm-cockpit.comptes-rendus';
const projet = (id, titre) => ({ id, titre, pm: 'Alice', debut: '2026-12-01', fin: null, meteo: 'vert' });
const action = {
  id: 'ACT-1', type: 'action', intitule: 'Valider le budget', porteur: 'A. Martin', echeance: '2027-01-15', statut: 'ouvert',
  source: 'saisie manuelle', historique: [{ date: '2026-12-21', texte: 'créé' }],
};
const vide = { id: null, type: null, intitule: null, porteur: null, echeance: null, statut: null };
const creation = {
  ...vide, operation: 'creer', type: 'action', extrait: 'S. Roux relance avant vendredi.', intitule: 'Relancer', porteur: 'S. Roux', statut: 'ouvert',
};
const risque = { ...creation, type: 'risque', intitule: 'Retard', extrait: 'Risque de retard.' };
const decision = { ...creation, type: 'decision', intitule: 'Messagerie exclue', porteur: null, statut: 'clos' };
const cloture = { ...vide, operation: 'clore', id: 'ACT-1', extrait: 'Le budget est validé.' };
const miseAJour = { ...vide, operation: 'mettre_a_jour', id: 'ACT-1', echeance: '2027-02-01', extrait: 'Repoussé au 1er février.' };

const lire = (cle) => JSON.parse(localStorage.getItem(cle));
const elements = () => lire(RAID).a;
const sorts = (n = 0) => lire(COMPTES_RENDUS).a[n].propositions.map((p) => p.sort);
const carteProjet = (titre) =>
  [...document.querySelectorAll('.projet')].find((c) => c.querySelector('.projet-titre').textContent === titre);
const ouvrir = (titre = 'Projet A') => carteProjet(titre).querySelector('.bouton-compte-rendu').click();
const panneau = () => document.querySelector('.compte-rendu');
const cartes = () => [...panneau().querySelectorAll('.proposition')];
const cliquer = (carte, nom) => carte.querySelector(`.bouton-${nom}`).click();
const champ = (carte, nom) => carte.querySelector(`[name="${nom}"]`);
const erreurs = (carte) => carte.querySelector('.erreurs-proposition').textContent;

function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  demarrerApplication(document.getElementById('app'));
}

async function analyser(propositions, { texte = 'Compte rendu fictif', date = '2027-01-05' } = {}) {
  const contenu = {
    stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ propositions }) }],
    usage: { input_tokens: 10, output_tokens: 10 },
  };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(contenu))));
  document.getElementById('champ-compte-rendu').value = texte;
  document.getElementById('champ-date-compte-rendu').value = date;
  panneau().querySelector('.bouton-analyser').click();
  await vi.waitFor(() => expect(panneau().querySelector('.bouton-analyser').disabled).toBe(false));
}

// L'écriture échoue pour les entrées choisies, comme quand la place manque.
function bloquerEcriture(...cles) {
  const vraie = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (cle, valeur) {
    if (cles.includes(cle)) throw new Error('plein');
    vraie.call(this, cle, valeur);
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('pm-cockpit.projets', JSON.stringify([projet('a', 'Projet A'), projet('b', 'Projet B')]));
  localStorage.setItem(RAID, JSON.stringify({ a: [action] }));
  localStorage.setItem('pm-cockpit.reglages', JSON.stringify({ cle: 'cle-de-test', modele: 'claude-haiku-5-5' }));
  ouvrirLaPage();
  ouvrir();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('accepter', () => {
  test('rien n’est écrit dans le registre avant l’accord', async () => {
    await analyser([creation, cloture]);
    expect(elements()).toEqual([action]);
    expect(sorts()).toEqual(['en-attente', 'en-attente']);
  });

  test('l’élément « IA validée » est toujours là après rechargement', async () => {
    await analyser([creation, cloture]);
    cliquer(cartes()[0], 'accepter');
    expect(elements()).toHaveLength(2);
    expect(elements()[1]).toMatchObject({ id: 'ACT-2', source: 'IA validée', porteur: 'S. Roux', echeance: null });
    expect(sorts()).toEqual(['acceptee', 'en-attente']);

    ouvrirLaPage();
    carteProjet('Projet A').querySelector('.bouton-registre').click();
    const sources = [...document.querySelectorAll('.element-raid-source')].map((el) => el.textContent);
    expect(sources).toContain('Source : IA validée');
  });

  test('une proposition acceptée n’a plus de bouton et montre l’id', async () => {
    await analyser([creation]);
    const bouton = cartes()[0].querySelector('.bouton-accepter');
    bouton.click();
    bouton.click(); // double clic
    expect(elements()).toHaveLength(2);
    expect(cartes()[0].querySelector('.proposition-sort').textContent).toBe('Acceptée : ACT-2');
    const visibles = [...cartes()[0].querySelectorAll('button')].filter((b) => !b.closest('[hidden]'));
    expect(visibles).toEqual([]);
  });

  test('un nouveau risque demande la probabilité et l’impact', async () => {
    await analyser([risque]);
    cliquer(cartes()[0], 'accepter');
    expect(erreurs(cartes()[0])).toContain('Probabilité, Impact');
    expect(elements()).toHaveLength(1);
    champ(cartes()[0], 'probabilite').value = '4';
    champ(cartes()[0], 'impact').value = '5';
    cliquer(cartes()[0], 'accepter');
    expect(elements()[1]).toMatchObject({ id: 'RSK-1', probabilite: 4, impact: 5 });
    expect(carteProjet('Projet A').querySelector('.projet-indicateurs').textContent).toContain('Risques hauts : 1');
  });

  test('il n’y a pas de « tout accepter »', async () => {
    await analyser([creation, decision]);
    const boutons = [...panneau().querySelectorAll('button')].filter((b) => /accepter/i.test(b.textContent));
    expect(boutons).toHaveLength(2);
    for (const bouton of boutons) expect(bouton.closest('.proposition')).not.toBeNull();
  });

  test('revérifiée au moment d’accepter : élément clos entre-temps', async () => {
    await analyser([cloture]);
    carteProjet('Projet A').querySelector('.bouton-registre').click();
    document.querySelector('.bouton-clore').click();
    const avant = localStorage.getItem(RAID);
    ouvrir();
    cliquer(cartes()[0], 'accepter');
    expect(erreurs(cartes()[0])).toBe(MOTIFS.dejaClos('ACT-1'));
    expect(localStorage.getItem(RAID)).toBe(avant);
    expect(sorts()).toEqual(['en-attente']);
  });
});

describe('corriger et rejeter', () => {
  test('une mise à jour montre l’ancienne et la nouvelle valeur', async () => {
    await analyser([miseAJour]);
    expect(cartes()[0].textContent).toContain('Échéance : 15/01/2027 → 01/02/2027');
  });

  test('corriger puis accepter', async () => {
    await analyser([creation]);
    const carte = cartes()[0];
    expect(champ(carte, 'intitule').closest('[hidden]')).not.toBeNull();
    cliquer(carte, 'corriger');
    expect(champ(carte, 'intitule').closest('[hidden]')).toBeNull();
    expect(champ(carte, 'intitule').value).toBe('Relancer');
    expect(carte.querySelector('.proposition-extrait').textContent).toContain('avant vendredi');
    champ(carte, 'porteur').value = 'L. Petit';
    champ(carte, 'echeance').value = '2027-01-08';
    cliquer(carte, 'accepter');
    expect(elements()[1]).toMatchObject({ intitule: 'Relancer', porteur: 'L. Petit', echeance: '2027-01-08' });
    expect(cartes()[0].querySelector('.proposition-sort').textContent).toBe('Acceptée après correction : ACT-2');
  });

  test('annuler la correction revient aux valeurs de l’IA', async () => {
    await analyser([creation]);
    cliquer(cartes()[0], 'corriger');
    champ(cartes()[0], 'intitule').value = 'Autre';
    cliquer(cartes()[0], 'corriger');
    cliquer(cartes()[0], 'accepter');
    expect(elements()[1].intitule).toBe('Relancer');
  });

  test('statuts proposés : seulement ceux du contrat', async () => {
    await analyser([creation, decision, miseAJour]);
    const statuts = cartes().map((carte) => [...(champ(carte, 'statut')?.options ?? [])].map((o) => o.value));
    expect(statuts).toEqual([[], ['ouvert', 'clos'], ['', 'en-cours']]);
    for (const nom of ['type', 'id', 'operation']) expect(panneau().querySelector(`.proposition [name="${nom}"]`)).toBeNull();
  });

  test('une clôture n’a rien à corriger', async () => {
    await analyser([cloture]);
    expect(cartes()[0].querySelector('.bouton-corriger')).toBeNull();
  });

  test('rejeter ne change pas le registre et garde la trace', async () => {
    await analyser([creation]);
    const avant = localStorage.getItem(RAID);
    cliquer(cartes()[0], 'rejeter');
    expect(localStorage.getItem(RAID)).toBe(avant);
    expect(sorts()).toEqual(['rejetee']);
    expect(cartes()[0].querySelector('.proposition-sort').textContent).toBe('Rejetée');
  });

  test('accepter une proposition garde la correction en cours sur une autre', async () => {
    await analyser([creation, decision]);
    cliquer(cartes()[1], 'corriger');
    champ(cartes()[1], 'intitule').value = 'En cours de saisie';
    cliquer(cartes()[0], 'accepter');
    expect(champ(cartes()[1], 'intitule').value).toBe('En cours de saisie');
    expect(champ(cartes()[1], 'intitule').closest('[hidden]')).toBeNull();
  });

  test('une refusée reste visible avec son motif, sans bouton', async () => {
    await analyser([{ ...cloture, id: 'ACT-9' }]);
    const refusee = panneau().querySelector('.proposition-refusee');
    expect(refusee.textContent).toContain(MOTIFS.idInconnu('ACT-9'));
    expect(refusee.querySelector('button')).toBeNull();
    expect(sorts()).toEqual(['refusee']);
  });
});

describe('comptes rendus gardés', () => {
  test('consultables après rechargement, du plus récent au plus ancien, et encore à traiter', async () => {
    await analyser([creation], { texte: 'Texte du 5', date: '2027-01-05' });
    await analyser([decision], { texte: 'Texte du 12', date: '2027-01-12' });
    ouvrirLaPage();
    ouvrir();
    const gardes = [...panneau().querySelectorAll('.compte-rendu-garde')];
    expect(gardes.map((el) => el.querySelector('summary').textContent)).toEqual([
      expect.stringContaining('12/01/2027'), expect.stringContaining('05/01/2027'),
    ]);
    expect(gardes[1].textContent).toContain('Texte du 5');
    cliquer(gardes[1].querySelector('.proposition'), 'accepter');
    expect(elements()[1]).toMatchObject({ intitule: 'Relancer', source: 'IA validée' });
    expect(gardes[1].querySelector('summary').textContent).not.toContain('en attente');
  });

  test('la saisie est vidée une fois le compte rendu gardé', async () => {
    await analyser([creation]);
    expect(document.getElementById('champ-compte-rendu').value).toBe('');
  });

  test('du HTML gardé reste du texte', async () => {
    const piege = '<img src=x onerror=alert(1)>';
    await analyser([{ ...creation, intitule: piege, porteur: piege, extrait: piege }], { texte: piege });
    ouvrirLaPage();
    ouvrir();
    expect(panneau().textContent).toContain(piege);
    expect(document.querySelector('img')).toBeNull();
  });

  test('supprimer un projet supprime ses comptes rendus, pas ceux des autres', async () => {
    await analyser([creation]);
    ouvrir('Projet B');
    await analyser([creation]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    carteProjet('Projet A').querySelector('.bouton-supprimer').click();
    expect(Object.keys(lire(COMPTES_RENDUS))).toEqual(['b']);
  });

  test('projet supprimé pendant l’appel : rien n’est gardé', async () => {
    let repondre;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => (repondre = resolve))));
    document.getElementById('champ-compte-rendu').value = 'x';
    document.getElementById('champ-date-compte-rendu').value = '2027-01-05';
    panneau().querySelector('.bouton-analyser').click();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    carteProjet('Projet A').querySelector('.bouton-supprimer').click();
    repondre(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"propositions":[]}' }] })));
    await new Promise((resolve) => setTimeout(resolve));
    expect(lire(COMPTES_RENDUS)?.a).toBeUndefined();
  });

  test('données de la v0.7 : rien n’est perdu, aucun compte rendu', () => {
    expect(panneau().querySelectorAll('.compte-rendu-garde')).toHaveLength(0);
    expect(elements()).toEqual([action]);
    expect(document.querySelectorAll('.projet')).toHaveLength(2);
  });
});

describe('écriture impossible', () => {
  test('registre : message, rien ne change', async () => {
    await analyser([creation]);
    bloquerEcriture(RAID);
    cliquer(cartes()[0], 'accepter');
    expect(erreurs(cartes()[0])).toBe(MESSAGE_STOCKAGE);
    expect(sorts()).toEqual(['en-attente']);
    expect(elements()).toEqual([action]);
  });

  test('compte rendu : le registre revient en arrière, un second essai ne crée pas de doublon', async () => {
    await analyser([creation]);
    const blocage = bloquerEcriture(COMPTES_RENDUS);
    cliquer(cartes()[0], 'accepter');
    expect(erreurs(cartes()[0])).toBe(MESSAGE_STOCKAGE);
    expect(elements()).toEqual([action]);
    blocage.mockRestore();
    cliquer(cartes()[0], 'accepter');
    expect(elements().map((e) => e.id)).toEqual(['ACT-1', 'ACT-2']);
  });

  test('analyse payée mais impossible à garder : elle reste affichée, avec un message', async () => {
    bloquerEcriture(COMPTES_RENDUS);
    await analyser([creation], { texte: 'Mon texte' });
    expect(cartes()).toHaveLength(1);
    expect(panneau().querySelector('.erreurs-compte-rendu').textContent).toBe(MESSAGE_NON_GARDE);
    expect(document.getElementById('champ-compte-rendu').value).toBe('Mon texte');
  });
});
