// Export et contrôle d'un fichier importé : fonctions pures, sans page ni stockage.
import { describe, expect, test } from 'vitest';
import { compter, construireExport, FORMAT, lireSauvegarde, MESSAGES_IMPORT } from '../src/sauvegarde.js';

const projet = (id, titre) => ({ id, titre, pm: 'Alice', debut: '2026-12-01', fin: null, meteo: 'vert' });
const element = (id, plus = {}) => ({
  id, type: 'action', intitule: 'Valider le budget', porteur: 'A. Martin', echeance: '2027-01-15', statut: 'ouvert',
  source: 'saisie manuelle', historique: [{ date: '2026-12-21', texte: 'créé' }], ...plus,
});
const risque = element('RSK-1', { type: 'risque', probabilite: 4, impact: 5, source: 'IA validée', echeance: null });
const proposition = {
  operation: 'creer', id: null, type: 'action', extrait: 'S. Roux relance.', intitule: 'Relancer', porteur: 'S. Roux',
  echeance: null, statut: 'ouvert',
};
const compteRendu = (id) => ({
  id, date: '2027-01-05', texte: 'Ligne 1\n« Ligne 2 » <b>',
  propositions: [
    { proposition, sort: 'acceptee', idElement: 'ACT-1', corrigee: true },
    { proposition, sort: 'en-attente' },
    { proposition, sort: 'rejetee' },
    { proposition: 'n’importe quoi', sort: 'refusee', motif: 'Proposition illisible.' },
  ],
});
const donnees = () => ({
  projets: [projet('a', 'Héliodore'), projet('b', 'Projet B')],
  registres: { a: [element('ACT-1'), risque] },
  comptesRendus: { a: [compteRendu('CR-1')] },
});

// Un fichier valide, dont on remplace une partie.
const fichier = (plus = {}) => JSON.stringify({ ...construireExport(donnees(), '2026-12-31'), ...plus });
const erreurDe = (texte) => {
  const { donnees: lues, erreur } = lireSauvegarde(texte);
  expect(lues).toBeNull(); // refusé en entier
  return erreur;
};

describe('construireExport', () => {
  test('contient le format, la date et les trois parties, et rien d’autre', () => {
    expect(construireExport(donnees(), '2026-12-31')).toEqual({ format: FORMAT, exporteLe: '2026-12-31', ...donnees() });
  });

  test('laisse de côté la clé API et le modèle, même s’ils sont fournis', () => {
    const texte = JSON.stringify(
      construireExport({ ...donnees(), reglages: { cle: 'cle-de-test', modele: 'claude-haiku-5-5' }, cle: 'cle-de-test' }, '2026-12-31'),
    );
    expect(texte).not.toContain('cle-de-test');
    expect(texte).not.toContain('claude-');
  });

  test('laisse de côté les registres et comptes rendus d’un projet disparu', () => {
    const avecOrphelins = donnees();
    avecOrphelins.registres.disparu = [element('ACT-1')];
    avecOrphelins.comptesRendus.disparu = [compteRendu('CR-1')];
    expect(construireExport(avecOrphelins, '2026-12-31')).toMatchObject(donnees());
    expect(JSON.stringify(construireExport(avecOrphelins, '2026-12-31'))).not.toContain('disparu');
  });
});

describe('aller-retour', () => {
  test('exporter puis relire redonne exactement les mêmes données', () => {
    expect(lireSauvegarde(fichier())).toEqual({ donnees: donnees(), erreur: null });
  });

  test('une application vide donne un fichier réimportable', () => {
    const vide = { projets: [], registres: {}, comptesRendus: {} };
    expect(lireSauvegarde(JSON.stringify(construireExport(vide, '2026-12-31')))).toEqual({ donnees: vide, erreur: null });
  });
});

describe('lireSauvegarde refuse le fichier entier', () => {
  test.each(['', 'pas du JSON', '{"format": 1'])('pas du JSON : %j', (texte) => {
    expect(erreurDe(texte)).toBe(MESSAGES_IMPORT.pasJson);
  });

  test.each(['null', '[]', '42', '{}'])('ce n’est pas une sauvegarde : %s', (texte) => {
    expect(erreurDe(texte)).toBe(MESSAGES_IMPORT.format);
  });

  test.each([2, '1', null])('format inconnu : %j', (format) => {
    expect(erreurDe(fichier({ format }))).toBe(MESSAGES_IMPORT.format);
  });

  test.each([
    ['projets', undefined], ['projets', {}],
    ['registres', undefined], ['registres', []], ['registres', null],
    ['comptesRendus', undefined], ['comptesRendus', []],
  ])('partie manquante ou de mauvaise forme : %s = %j', (partie, valeur) => {
    expect(erreurDe(fichier({ [partie]: valeur }))).toBe(MESSAGES_IMPORT.partie(partie));
  });

  test.each([null, { ...projet('b', 'B'), meteo: 'bleu' }, { ...projet('b', 'B'), debut: 'hier' }, projet('b', '')])(
    'projet mal formé : %j',
    (mauvais) => {
      expect(erreurDe(fichier({ projets: [projet('a', 'Héliodore'), mauvais] }))).toBe(MESSAGES_IMPORT.projet(2));
    },
  );

  test('un id de projet piégé (« __proto__ ») est mal formé', () => {
    const texte = fichier({ projets: [projet('__proto__', 'Piège')], registres: {}, comptesRendus: {} });
    expect(erreurDe(texte)).toBe(MESSAGES_IMPORT.projet(1));
  });

  test('élément mal formé : le message dit lequel et dans quel projet', () => {
    const registres = { a: [element('ACT-1'), element('ACT-2', { statut: 'inconnu' })] };
    expect(erreurDe(fichier({ registres }))).toBe(MESSAGES_IMPORT.element(2, 'Héliodore'));
  });

  test('compte rendu mal formé', () => {
    const comptesRendus = { a: [{ ...compteRendu('CR-1'), date: '2027-02-30' }] };
    expect(erreurDe(fichier({ comptesRendus }))).toBe(MESSAGES_IMPORT.compteRendu(1, 'Héliodore'));
  });

  test('registre ou comptes rendus qui ne sont pas une liste', () => {
    expect(erreurDe(fichier({ registres: { a: {} } }))).toBe(MESSAGES_IMPORT.partie('registres'));
    expect(erreurDe(fichier({ comptesRendus: { a: 'texte' } }))).toBe(MESSAGES_IMPORT.partie('comptesRendus'));
  });

  test('id en double : projet, élément, compte rendu', () => {
    expect(erreurDe(fichier({ projets: [projet('a', 'A'), projet('a', 'B')] }))).toBe(MESSAGES_IMPORT.double('a'));
    expect(erreurDe(fichier({ registres: { a: [element('ACT-1'), element('ACT-1')] } }))).toBe(MESSAGES_IMPORT.double('ACT-1'));
    expect(erreurDe(fichier({ comptesRendus: { a: [compteRendu('CR-1'), compteRendu('CR-1')] } }))).toBe(MESSAGES_IMPORT.double('CR-1'));
  });

  test('registre ou comptes rendus d’un projet absent du fichier', () => {
    expect(erreurDe(fichier({ registres: { z: [] } }))).toBe(MESSAGES_IMPORT.orphelin);
    expect(erreurDe(fichier({ comptesRendus: { z: [] } }))).toBe(MESSAGES_IMPORT.orphelin);
  });
});

test('compter additionne les éléments et les comptes rendus de tous les projets', () => {
  const plusieurs = donnees();
  plusieurs.registres.b = [element('ACT-1')];
  expect(compter(plusieurs)).toEqual({ projets: 2, elements: 3, comptesRendus: 1 });
});
