// Contrôle de la réponse de l'IA selon le contrat de l'issue #18.
// Toutes les réponses sont fictives et écrites à la main : aucun appel à l'API ici.
import { describe, expect, test } from 'vitest';
import { OPERATIONS, SCHEMA_REPONSE } from '../src/contrat-ia.js';
import { TYPES } from '../src/raid.js';
import { MESSAGES_REPONSE, MOTIFS, verifierReponse } from '../src/verifier-reponse.js';

const element = (id, type, plus = {}) => ({
  id,
  type,
  intitule: `Intitulé de ${id}`,
  porteur: 'A. Martin',
  echeance: '2027-01-15',
  statut: 'ouvert',
  source: 'saisie manuelle',
  historique: [{ date: '2026-12-21', texte: 'créé' }],
  ...plus,
});
const registre = [
  element('ACT-1', 'action'),
  element('RSK-1', 'risque', { probabilite: 3, impact: 4 }),
  element('ACT-2', 'action', { statut: 'clos' }),
  element('DEC-1', 'decision', { statut: 'en-cours' }),
];

const creation = {
  operation: 'creer',
  id: null,
  type: 'action',
  extrait: 'S. Roux relance le fournisseur avant vendredi.',
  intitule: 'Relancer le fournisseur',
  porteur: 'S. Roux',
  echeance: null,
  statut: 'ouvert',
};
const miseAJour = {
  operation: 'mettre_a_jour',
  id: 'ACT-1',
  type: null,
  extrait: 'La validation est repoussée au 20 janvier.',
  intitule: null,
  porteur: null,
  echeance: '2027-01-20',
  statut: null,
};
const cloture = {
  operation: 'clore',
  id: 'RSK-1',
  type: null,
  extrait: 'Le risque fournisseur est levé.',
  intitule: null,
  porteur: null,
  echeance: null,
  statut: null,
};

// Une réponse telle que l'API la renvoie : le texte JSON est dans un bloc de type « text ».
const reponseTexte = (text, plus = {}) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }], ...plus });
const reponse = (...propositions) => reponseTexte(JSON.stringify({ propositions }));
const verifier = (...propositions) => verifierReponse(reponse(...propositions), registre);

// La proposition est refusée, seule, avec ce motif.
function attendreRefus(proposition, motif) {
  const resultat = verifier(proposition);
  expect(resultat.erreur).toBeNull();
  expect(resultat.propositions).toEqual([]);
  expect(resultat.refusees).toEqual([{ proposition, motif }]);
}

describe('réponses acceptées', () => {
  test.each([
    ['une création', creation],
    ['une création avec échéance', { ...creation, echeance: '2028-02-29' }],
    ['une création sans porteur', { ...creation, porteur: null }],
    ['une décision déjà prise', { ...creation, type: 'decision', statut: 'clos' }],
    ['une mise à jour', miseAJour],
    ['un passage en cours', { ...miseAJour, echeance: null, statut: 'en-cours' }],
    ['une clôture', cloture],
  ])('%s', (_nom, proposition) => {
    expect(verifier(proposition)).toEqual({ propositions: [proposition], refusees: [], erreur: null });
  });

  test('une liste vide n’est pas une erreur', () => {
    expect(verifier()).toEqual({ propositions: [], refusees: [], erreur: null });
  });

  test('le JSON est trouvé même après un bloc de réflexion', () => {
    const { content } = reponse(creation);
    const resultat = verifierReponse(
      { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '…' }, ...content] },
      registre,
    );
    expect(resultat.propositions).toEqual([creation]);
  });

  test('majuscules des valeurs fixes et espaces autour des textes sont corrigés', () => {
    const recue = { ...creation, operation: 'Creer', type: 'Action', statut: 'OUVERT', intitule: '  Relancer le fournisseur ' };
    expect(verifier(recue).propositions).toEqual([creation]);
  });

  test('un texte facultatif vide compte comme null : absent, ou inchangé', () => {
    expect(verifier({ ...creation, porteur: ' ' }).propositions[0].porteur).toBeNull();
    expect(verifier({ ...miseAJour, porteur: '' }).propositions[0].porteur).toBeNull();
  });
});

describe('toute la réponse est refusée', () => {
  test.each([
    ['coupée', reponseTexte('{"propositions": [{"oper', { stop_reason: 'max_tokens' }), 'coupee'],
    ['coupée, même si son JSON est lisible', { ...reponse(creation), stop_reason: 'max_tokens' }, 'coupee'],
    ['refusée par le modèle', { ...reponse(creation), stop_reason: 'refusal' }, 'refus'],
    ['hors schéma', { ...reponse(creation), stop_reason: 'schema_enforcement_failed' }, 'inachevee'],
    ['sans raison d’arrêt', { ...reponse(creation), stop_reason: undefined }, 'inachevee'],
    ['absente', null, 'vide'],
    ['sans contenu', { stop_reason: 'end_turn', content: [] }, 'vide'],
    ['au contenu illisible', { stop_reason: 'end_turn' }, 'vide'],
    ['au texte vide', reponseTexte('  '), 'vide'],
    ['pas en JSON', reponseTexte('Voici mes propositions :'), 'pasJson'],
    ['sans propositions', reponseTexte('{}'), 'sansListe'],
    ['égale à null', reponseTexte('null'), 'sansListe'],
    ['avec des propositions qui ne sont pas une liste', reponseTexte('{"propositions": {}}'), 'sansListe'],
  ])('%s', (_nom, recue, message) => {
    expect(verifierReponse(recue, registre)).toEqual({
      propositions: [],
      refusees: [],
      erreur: MESSAGES_REPONSE[message],
    });
  });
});

describe('forme d’une proposition', () => {
  test.each([null, 'clore ACT-1', [creation]])('ce n’est pas un objet : %j', (proposition) => {
    attendreRefus(proposition, MOTIFS.pasObjet);
  });

  test.each(Object.keys(creation))('champ manquant : %s', (champ) => {
    const { [champ]: _retire, ...incomplete } = creation;
    attendreRefus(incomplete, MOTIFS.champManquant(champ));
  });

  test.each([['meteo', 'vert'], ['probabilite', 3], ['impact', null]])('champ inconnu : %s', (champ, valeur) => {
    attendreRefus({ ...creation, [champ]: valeur }, MOTIFS.champInconnu(champ));
  });

  test.each(['supprimer', 'constructor', null, 3])('opération inconnue : %j', (operation) => {
    attendreRefus({ ...creation, operation }, MOTIFS.operation);
  });

  test.each(['type', 'intitule', 'porteur', 'echeance', 'statut', 'extrait'])('%s n’est pas un texte', (champ) => {
    attendreRefus({ ...creation, [champ]: 42 }, MOTIFS.pasTexte(champ));
  });

  test.each([
    ['type', creation],
    ['intitule', creation],
    ['statut', creation],
    ['extrait', creation],
    ['id', miseAJour],
    ['extrait', miseAJour],
    ['id', cloture],
    ['extrait', cloture],
  ])('%s est obligatoire (cas %#)', (champ, proposition) => {
    attendreRefus({ ...proposition, [champ]: null }, MOTIFS.obligatoire(champ));
    attendreRefus({ ...proposition, [champ]: '   ' }, MOTIFS.obligatoire(champ));
  });

  test.each([
    ['id', 'ACT-9', creation],
    ['type', 'risque', miseAJour],
    ['type', 'risque', cloture],
    ['intitule', 'Autre', cloture],
    ['porteur', 'Autre', cloture],
    ['echeance', '2027-02-01', cloture],
    ['statut', 'clos', cloture],
  ])('%s doit rester null (cas %#)', (champ, valeur, proposition) => {
    attendreRefus({ ...proposition, [champ]: valeur }, MOTIFS.doitEtreNull(champ));
  });

  test('type inconnu', () => {
    attendreRefus({ ...creation, type: 'problème' }, MOTIFS.type);
  });

  test.each([
    ['en-cours', creation],
    ['fini', creation],
    ['clos', miseAJour],
    ['ouvert', miseAJour],
  ])('statut « %s » non permis (cas %#)', (statut, proposition) => {
    attendreRefus({ ...proposition, statut }, MOTIFS.statut);
  });
});

describe('règles métier', () => {
  test.each([miseAJour, cloture])('l’id n’existe pas dans le registre de ce projet (cas %#)', (proposition) => {
    attendreRefus({ ...proposition, id: 'ACT-12' }, MOTIFS.idInconnu('ACT-12'));
  });

  test.each([miseAJour, cloture])('l’élément est déjà clos (cas %#)', (proposition) => {
    attendreRefus({ ...proposition, id: 'ACT-2' }, MOTIFS.dejaClos('ACT-2'));
  });

  test.each(['2027-02-30', '2027-13-01', '2027-02-29', '20/01/2027', 'vendredi', '2027-1-5'])(
    'échéance impossible : %s',
    (echeance) => {
      attendreRefus({ ...creation, echeance }, MOTIFS.date);
      attendreRefus({ ...miseAJour, echeance }, MOTIFS.date);
    },
  );

  test.each(['action', 'risque', 'probleme'])('création au statut clos refusée pour : %s', (type) => {
    attendreRefus({ ...creation, type, statut: 'clos' }, MOTIFS.creationClose);
  });

  test('mise à jour qui ne change rien', () => {
    attendreRefus({ ...miseAJour, echeance: null }, MOTIFS.sansChangement);
    attendreRefus({ ...miseAJour, echeance: '2027-01-15', porteur: 'A. Martin' }, MOTIFS.sansChangement);
    attendreRefus({ ...miseAJour, id: 'DEC-1', echeance: null, statut: 'en-cours' }, MOTIFS.sansChangement);
  });

  test('un élément n’est visé qu’une fois : la première proposition retenue gagne', () => {
    const seconde = { ...cloture, id: 'ACT-1' };
    expect(verifier(miseAJour, seconde)).toEqual({
      propositions: [miseAJour],
      refusees: [{ proposition: seconde, motif: MOTIFS.dejaVise('ACT-1') }],
      erreur: null,
    });
  });

  test('une proposition refusée ne bloque pas la suivante sur le même élément', () => {
    const fautive = { ...miseAJour, echeance: '2027-02-30' };
    const suivante = { ...cloture, id: 'ACT-1' };
    expect(verifier(fautive, suivante).propositions).toEqual([suivante]);
  });
});

test('valides et refusées mélangées : les valides sont conservées, dans l’ordre', () => {
  const fautive = { ...cloture, id: 'ACT-12' };
  expect(verifier(creation, fautive, miseAJour, cloture)).toEqual({
    propositions: [creation, miseAJour, cloture],
    refusees: [{ proposition: fautive, motif: MOTIFS.idInconnu('ACT-12') }],
    erreur: null,
  });
});

test('le contrôle ne modifie pas le registre', () => {
  const avant = structuredClone(registre);
  verifier(creation, miseAJour, cloture);
  expect(registre).toEqual(avant);
});

describe('schéma envoyé à l’API', () => {
  const proposition = SCHEMA_REPONSE.properties.propositions.items;

  test('il demande les 8 champs, tous obligatoires, et aucun autre', () => {
    expect(Object.keys(proposition.properties).sort()).toEqual(Object.keys(creation).sort());
    expect(proposition.required).toEqual(Object.keys(proposition.properties));
    expect(proposition.additionalProperties).toBe(false);
    expect(SCHEMA_REPONSE.additionalProperties).toBe(false);
    expect(SCHEMA_REPONSE.required).toEqual(['propositions']);
  });

  test('ses opérations et ses types sont ceux de l’application', () => {
    expect(proposition.properties.operation.enum).toEqual(OPERATIONS);
    expect(proposition.properties.type.anyOf[0].enum).toEqual(TYPES);
  });

  // Conseil de la documentation : un long texte libre en dernier peut arrêter la liste au premier élément.
  test('l’extrait n’est pas le dernier champ', () => {
    expect(proposition.required.at(-1)).toBe('statut');
  });
});
