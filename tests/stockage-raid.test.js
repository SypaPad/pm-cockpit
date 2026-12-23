// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { chargerRegistres, enregistrerRegistres } from '../src/stockage-raid.js';

const CLE = 'pm-cockpit.raid';
const CLE_PROJETS = 'pm-cockpit.projets';

const action = {
  id: 'ACT-1',
  type: 'action',
  intitule: 'Valider le budget',
  porteur: 'Alice Martin',
  echeance: '2027-01-15',
  statut: 'ouvert',
  source: 'saisie manuelle',
  historique: [{ date: '2026-12-21', texte: 'créé' }],
};
const risque = {
  ...action,
  id: 'RSK-1',
  type: 'risque',
  intitule: 'Retard fournisseur',
  porteur: '',
  echeance: null,
  statut: 'clos',
  historique: [
    { date: '2026-12-21', texte: 'créé' },
    { date: '2026-12-23', texte: 'clos' },
  ],
};

function stocker(valeur) {
  localStorage.setItem(CLE, typeof valeur === 'string' ? valeur : JSON.stringify(valeur));
}

beforeEach(() => {
  localStorage.clear();
});

describe('enregistrement et rechargement', () => {
  test('les registres enregistrés sont retrouvés à l’identique', () => {
    const registres = { p1: [action, risque], p2: [] };
    enregistrerRegistres(registres);

    expect(chargerRegistres()).toEqual(registres);
  });

  test('un risque évalué est retrouvé avec sa probabilité et son impact', () => {
    const risqueEvalue = { ...risque, id: 'RSK-2', probabilite: 3, impact: 5 };
    enregistrerRegistres({ p1: [risqueEvalue] });

    expect(chargerRegistres()).toEqual({ p1: [risqueEvalue] });
  });

  // Format écrit par la version précédente : aucun élément n'a de probabilité ni d'impact.
  test('données à l’ancien format : aucun élément n’est écarté, rien n’est ajouté', () => {
    const anciennes = {
      p1: [
        action,
        risque,
        { ...action, id: 'PB-1', type: 'probleme' },
        { ...action, id: 'DEC-1', type: 'decision' },
      ],
      p2: [{ ...risque, id: 'RSK-3', statut: 'ouvert' }],
    };
    stocker(anciennes);

    expect(chargerRegistres()).toEqual(anciennes);
  });

  test('les registres sont écrits en JSON sous leur propre clé, pm-cockpit.raid', () => {
    enregistrerRegistres({ p1: [action] });

    expect(JSON.parse(localStorage.getItem(CLE))).toEqual({ p1: [action] });
  });

  test('les projets déjà enregistrés ne sont pas touchés, au caractère près', () => {
    const projetsAvant = '[{"id":"p1","titre":"Migration CRM","pm":"Alice Martin","debut":"2026-12-01","fin":null,"meteo":"vert"}]';
    localStorage.setItem(CLE_PROJETS, projetsAvant);

    enregistrerRegistres({ p1: [action] });
    chargerRegistres();

    expect(localStorage.getItem(CLE_PROJETS)).toBe(projetsAvant);
  });
});

describe('contenu inutilisable → aucun registre', () => {
  test('rien d’enregistré (cas des projets créés avant le registre RAID)', () => {
    expect(chargerRegistres()).toEqual({});
  });

  test('JSON corrompu', () => {
    stocker('{"p1": [{"id": ');
    expect(chargerRegistres()).toEqual({});
  });

  test.each([
    ['une liste', [action]],
    ['un texte', 'texte'],
    ['null', null],
    ['un nombre', 42],
  ])('contenu qui n’est pas un objet : %s', (_nom, contenu) => {
    stocker(JSON.stringify(contenu));
    expect(chargerRegistres()).toEqual({});
  });
});

describe('élément illisible → écarté seul, sans message', () => {
  test('un registre qui n’est pas une liste est écarté, les autres projets sont gardés', () => {
    stocker({ p1: [action], p2: 'pas une liste' });

    expect(chargerRegistres()).toEqual({ p1: [action] });
  });

  const { historique: _h, ...sansHistorique } = action;
  const { echeance: _e, ...sansEcheance } = action;

  test.each([
    ['élément null', null],
    ['élément texte', 'Valider le budget'],
    ['id absent', { ...action, id: undefined }],
    ['id qui ne correspond pas au type', { ...action, id: 'RSK-2' }],
    ['id sans numéro', { ...action, id: 'ACT-' }],
    ['type inconnu', { ...action, type: 'opportunite', id: 'OPP-1' }],
    ['intitulé fait d’espaces', { ...action, intitule: '   ' }],
    ['porteur qui n’est pas un texte', { ...action, porteur: 42 }],
    ['statut inconnu', { ...action, statut: 'annule' }],
    ['échéance au mauvais format', { ...action, echeance: '15/01/2027' }],
    ['échéance absente au lieu de null', sansEcheance],
    ['source absente', { ...action, source: undefined }],
    ['historique absent', sansHistorique],
    ['ligne d’historique sans date valide', { ...action, historique: [{ date: '21/12/2026', texte: 'créé' }] }],
    ['ligne d’historique sans texte', { ...action, historique: [{ date: '2026-12-21' }] }],
    ['risque de probabilité 7', { ...risque, id: 'RSK-2', probabilite: 7, impact: 4 }],
    ['risque de probabilité en texte', { ...risque, id: 'RSK-2', probabilite: '3', impact: 4 }],
    ['risque évalué à moitié', { ...risque, id: 'RSK-2', impact: 4 }],
    ['action avec une probabilité et un impact', { ...action, id: 'ACT-2', probabilite: 3, impact: 4 }],
  ])('%s', (_nom, illisible) => {
    stocker({ p1: [action, illisible, risque] });

    expect(chargerRegistres()).toEqual({ p1: [action, risque] });
  });
});
