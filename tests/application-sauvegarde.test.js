// @vitest-environment jsdom
// Export et import « comme un utilisateur ». fetch est un faux : la vraie API n'est jamais appelée.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { demarrerApplication } from '../src/application.js';
import { MESSAGE_STOCKAGE } from '../src/formulaire.js';
import { MESSAGE_IMPORTE, MESSAGE_LECTURE } from '../src/panneau-sauvegarde.js';
import { dateDuJour } from '../src/projets.js';
import { construireExport, MESSAGES_IMPORT } from '../src/sauvegarde.js';

const projet = (id, titre) => ({ id, titre, pm: 'Alice', debut: '2026-12-01', fin: null, meteo: 'vert' });
const action = (id, intitule = 'Valider le budget') => ({
  id, type: 'action', intitule, porteur: '', echeance: null, statut: 'ouvert',
  source: 'saisie manuelle', historique: [{ date: '2026-12-21', texte: 'créé' }],
});
const compteRendu = { id: 'CR-1', date: '2027-01-05', texte: 'Réunion', propositions: [] };
const anciennes = { projets: [projet('a', 'Ancien')], registres: { a: [action('ACT-1')] }, comptesRendus: {} };
const nouvelles = {
  projets: [projet('a', 'Importé 1'), projet('n', 'Importé 2')],
  registres: { a: [action('ACT-1', 'Action importée'), action('ACT-2')], n: [action('ACT-1')] },
  comptesRendus: { n: [compteRendu, { ...compteRendu, id: 'CR-2' }] },
};
const reglages = JSON.stringify({ cle: 'cle-de-test', modele: 'claude-haiku-5-5' });
const enFichier = (donnees) => JSON.stringify(construireExport(donnees, '2026-12-31'));

const $ = (selecteur) => document.querySelector(selecteur);
const titres = () => [...document.querySelectorAll('.projet-titre')].map((titre) => titre.textContent);
const confirmation = () => $('.confirmation-import');
const erreur = () => $('.erreurs-sauvegarde').textContent;
const etat = () => $('.etat-sauvegarde').textContent;
const stockees = () => ({
  projets: JSON.parse(localStorage.getItem('pm-cockpit.projets')),
  registres: JSON.parse(localStorage.getItem('pm-cockpit.raid')),
  comptesRendus: JSON.parse(localStorage.getItem('pm-cockpit.comptes-rendus') ?? '{}'),
});

function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  demarrerApplication($('#app'));
}

// Le navigateur ne laisse pas un script remplir un champ fichier : on fournit la liste nous-mêmes.
function choisir(fichier) {
  const champ = $('#champ-fichier-sauvegarde');
  Object.defineProperty(champ, 'files', { configurable: true, value: [fichier] });
  champ.dispatchEvent(new Event('change'));
}

async function importer(texte) {
  choisir({ text: async () => texte });
  await vi.waitFor(() => expect(confirmation().hidden && erreur() === '').toBe(false));
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('pm-cockpit.projets', JSON.stringify(anciennes.projets));
  localStorage.setItem('pm-cockpit.raid', JSON.stringify(anciennes.registres));
  localStorage.setItem('pm-cockpit.reglages', reglages);
  ouvrirLaPage();
  $('.bouton-reglages').click();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('Exporter télécharge un fichier daté, sans la clé ni le modèle', async () => {
  let blob;
  let nom;
  URL.createObjectURL = (recu) => { blob = recu; return 'blob:test'; };
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { nom = this.download; });

  $('.bouton-exporter').click();

  expect(nom).toBe(`pm-cockpit-${dateDuJour()}.json`);
  const texte = await new Promise((resolve) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result);
    lecteur.readAsText(blob);
  });
  expect(JSON.parse(texte)).toEqual(construireExport(anciennes, dateDuJour()));
  expect(texte).not.toContain('cle-de-test');
  expect(texte).not.toContain('claude-');
});

test('Importer ouvre le choix du fichier', () => {
  const ouvert = vi.spyOn($('#champ-fichier-sauvegarde'), 'click').mockImplementation(() => {});
  $('.bouton-importer').click();
  expect(ouvert).toHaveBeenCalledOnce();
});

describe('avant de confirmer', () => {
  test('le résumé compte ce qui part et ce qui arrive, et rien n’est écrit', async () => {
    await importer(enFichier(nouvelles));
    expect(confirmation().textContent).toContain(
      '1 projet, 1 élément, 0 compte rendu seront remplacés par 2 projets, 3 éléments, 2 comptes rendus.',
    );
    expect(document.activeElement).toBe($('.bouton-annuler-import')); // Entrée ne doit pas écraser par réflexe
    expect(stockees()).toEqual(anciennes);
    expect(titres()).toEqual(['Ancien']);
  });

  test('Annuler ne modifie rien', async () => {
    await importer(enFichier(nouvelles));
    $('.bouton-annuler-import').click();
    expect(confirmation().hidden).toBe(true);
    expect(stockees()).toEqual(anciennes);
    expect(titres()).toEqual(['Ancien']);
  });

  test('quitter les réglages annule l’import en attente', async () => {
    await importer(enFichier(nouvelles));
    $('.bouton-retour').click();
    $('.bouton-reglages').click();
    expect(confirmation().hidden).toBe(true);
    $('.bouton-confirmer-import').click(); // même forcé, il n'y a plus rien à importer
    expect(stockees()).toEqual(anciennes);
  });

  test('un fichier invalide affiche son erreur, sans confirmation ni écriture', async () => {
    await importer('pas du JSON');
    expect(erreur()).toBe(MESSAGES_IMPORT.pasJson);
    expect(confirmation().hidden).toBe(true);
    expect(stockees()).toEqual(anciennes);
  });

  test('un fichier invalide remplace une confirmation déjà affichée', async () => {
    await importer(enFichier(nouvelles));
    choisir({ text: async () => 'pas du JSON' });
    await vi.waitFor(() => expect(erreur()).toBe(MESSAGES_IMPORT.pasJson));
    expect(confirmation().hidden).toBe(true);
    $('.bouton-confirmer-import').click();
    expect(stockees()).toEqual(anciennes);
  });

  test('un fichier que le navigateur ne peut pas lire donne un message', async () => {
    choisir({ text: async () => { throw new Error('illisible'); } });
    await vi.waitFor(() => expect(erreur()).toBe(MESSAGE_LECTURE));
    expect(stockees()).toEqual(anciennes);
  });

  test('le même fichier peut être choisi deux fois de suite', async () => {
    const vider = vi.spyOn($('#champ-fichier-sauvegarde'), 'value', 'set');
    await importer(enFichier(nouvelles));
    expect(vider).toHaveBeenCalledWith(''); // sinon le navigateur ne signale pas le deuxième choix
  });
});

describe('après Confirmer', () => {
  async function importerEtConfirmer(donnees = nouvelles) {
    await importer(enFichier(donnees));
    $('.bouton-confirmer-import').click();
  }

  test('tout est remplacé, affiché, et toujours là après un rechargement', async () => {
    await importerEtConfirmer();
    expect(etat()).toBe(MESSAGE_IMPORTE);
    expect(confirmation().hidden).toBe(true);
    expect(stockees()).toEqual(nouvelles);
    expect(titres().toSorted()).toEqual(['Importé 1', 'Importé 2']);
    ouvrirLaPage();
    expect(titres().toSorted()).toEqual(['Importé 1', 'Importé 2']);
  });

  test('la clé API et le modèle restent inchangés', async () => {
    await importerEtConfirmer();
    expect(localStorage.getItem('pm-cockpit.reglages')).toBe(reglages);
  });

  test('stockage plein : message, et anciennes données gardées partout', async () => {
    await importer(enFichier(nouvelles));
    const vraie = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (cle, valeur) {
      if (cle === 'pm-cockpit.comptes-rendus') throw new Error('plein');
      vraie.call(this, cle, valeur);
    });
    $('.bouton-confirmer-import').click();
    expect(erreur()).toBe(MESSAGE_STOCKAGE);
    expect(stockees()).toEqual(anciennes);
    expect(titres()).toEqual(['Ancien']);
  });

  test('le formulaire et les panneaux ouverts sur un ancien projet sont refermés', async () => {
    $('.bouton-retour').click();
    $('.bouton-modifier').click();
    $('.bouton-registre').click();
    expect($('.registre-raid')).not.toBeNull();
    $('.bouton-reglages').click();
    await importerEtConfirmer();
    expect($('.registre-raid')).toBeNull();
    expect($('#app [name="titre"]').value).toBe('');
  });

  test('du HTML dans un titre importé est affiché comme du texte', async () => {
    const piege = '<img src=x onerror=alert(1)>';
    await importerEtConfirmer({ projets: [projet('p', piege)], registres: {}, comptesRendus: {} });
    expect(titres()).toEqual([piege]);
    expect($('#app img')).toBeNull();
  });

  test('du HTML dans un message d’erreur est affiché comme du texte', async () => {
    const piege = '<img src=x onerror=alert(1)>';
    await importer(enFichier({ projets: [projet('p', piege)], registres: { p: [{}] }, comptesRendus: {} }));
    expect(erreur()).toContain(piege);
    expect($('#app img')).toBeNull();
  });

  test('une analyse lancée avant l’import n’écrit rien dans les données importées', async () => {
    let repondre;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { repondre = resolve; })));
    $('.bouton-retour').click();
    $('.bouton-compte-rendu').click();
    $('#champ-compte-rendu').value = 'Compte rendu fictif';
    $('#champ-date-compte-rendu').value = '2027-01-05';
    $('.bouton-analyser').click();
    await vi.waitFor(() => expect(repondre).toBeDefined());

    $('.bouton-reglages').click();
    await importerEtConfirmer(); // le projet « a » existe aussi dans le fichier
    repondre(new Response(JSON.stringify({
      stop_reason: 'end_turn', content: [{ type: 'text', text: '{"propositions":[]}' }],
      usage: { input_tokens: 10, output_tokens: 10 },
    })));
    await new Promise((resolve) => setTimeout(resolve, 20)); // laisse la réponse être traitée
    expect(stockees()).toEqual(nouvelles);
  });
});
