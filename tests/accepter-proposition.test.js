// Écriture d'une proposition validée dans le registre : fonction pure, date fixe, données fictives.
import { describe, expect, test } from 'vitest';
import { accepterProposition } from '../src/accepter-proposition.js';
import { MOTIFS } from '../src/verifier-reponse.js';

const JOUR = '2027-01-06';
const element = (id, type, plus = {}) => ({
  id, type, intitule: `Intitulé de ${id}`, porteur: 'A. Martin', echeance: '2027-01-15', statut: 'ouvert',
  source: 'saisie manuelle', historique: [{ date: '2026-12-21', texte: 'créé' }], ...plus,
});
const registre = [
  element('ACT-1', 'action'),
  element('ACT-4', 'action', { statut: 'clos' }),
  element('RSK-1', 'risque', { probabilite: 3, impact: 4 }),
];
const vide = { id: null, type: null, intitule: null, porteur: null, echeance: null, statut: null };
const creation = {
  ...vide, operation: 'creer', type: 'action', extrait: 'S. Roux relance.', intitule: 'Relancer', porteur: 'S. Roux',
  echeance: '2027-01-20', statut: 'ouvert',
};
const miseAJour = { ...vide, operation: 'mettre_a_jour', id: 'ACT-1', extrait: 'Repoussé.', echeance: '2027-02-01' };
const cloture = { ...vide, operation: 'clore', id: 'ACT-1', extrait: 'Le budget est validé.' };

const accepter = (proposition, corrections, elements = registre) => accepterProposition(elements, proposition, corrections, JOUR);
const trouver = (resultat, id = resultat.id) => resultat.elements.find((e) => e.id === id);

function attendreRefus(resultat, message, elements = registre) {
  expect(resultat.erreurs.join(' ')).toContain(message);
  expect(resultat.elements).toBe(elements);
  expect(resultat.id).toBeNull();
}

describe('création', () => {
  test('id suivant de son type, source « IA validée », historique à la date d’acceptation', () => {
    const resultat = accepter(creation);
    expect(resultat.erreurs).toEqual([]);
    expect(trouver(resultat)).toEqual({
      id: 'ACT-5', type: 'action', intitule: 'Relancer', porteur: 'S. Roux', echeance: '2027-01-20', statut: 'ouvert',
      source: 'IA validée', historique: [{ date: JOUR, texte: 'créé' }],
    });
    expect(resultat.elements).toHaveLength(4);
    expect(resultat.corrigee).toBe(false);
  });

  test('sans échéance ni porteur : acceptée telle quelle', () => {
    expect(trouver(accepter({ ...creation, porteur: null, echeance: null }))).toMatchObject({ porteur: '', echeance: null });
  });

  test('une décision déjà prise est close, avec deux lignes d’historique', () => {
    expect(trouver(accepter({ ...creation, type: 'decision', statut: 'clos' }))).toMatchObject({
      id: 'DEC-1', statut: 'clos', source: 'IA validée',
      historique: [{ date: JOUR, texte: 'créé' }, { date: JOUR, texte: 'clos' }],
    });
  });

  test('un risque exige la probabilité et l’impact', () => {
    const risque = { ...creation, type: 'risque' };
    attendreRefus(accepter(risque), 'Probabilité, Impact');
    attendreRefus(accepter(risque, { probabilite: '3', impact: '' }), 'Impact');
    attendreRefus(accepter(risque, { probabilite: '6', impact: '2' }), 'entier de 1 à 5');
    const resultat = accepter(risque, { probabilite: '3', impact: '5' });
    expect(trouver(resultat)).toMatchObject({ id: 'RSK-2', probabilite: 3, impact: 5 });
    expect(resultat.corrigee).toBe(false); // une évaluation demandée n'est pas une correction
  });
});

describe('mise à jour et clôture', () => {
  test('seuls les champs proposés changent ; source et évaluation gardées', () => {
    const avant = registre[0];
    expect(trouver(accepter(miseAJour))).toEqual({
      ...avant, echeance: '2027-02-01', historique: [...avant.historique, { date: JOUR, texte: 'échéance modifiée' }],
    });
    expect(trouver(accepter({ ...miseAJour, id: 'RSK-1' }))).toMatchObject({ probabilite: 3, impact: 4, source: 'saisie manuelle' });
  });

  test('clôture : source gardée, ligne « clos »', () => {
    const element = trouver(accepter(cloture));
    expect(element).toMatchObject({ statut: 'clos', source: 'saisie manuelle' });
    expect(element.historique.at(-1)).toEqual({ date: JOUR, texte: 'clos' });
  });
});

describe('corrections', () => {
  test('les valeurs corrigées remplacent celles de l’IA', () => {
    const resultat = accepter(creation, { intitule: ' Appeler ', porteur: '', echeance: '2027-01-19' });
    expect(trouver(resultat)).toMatchObject({ intitule: 'Appeler', porteur: '', echeance: '2027-01-19' });
    expect(resultat.corrigee).toBe(true);
  });

  test('des valeurs identiques ne comptent pas comme une correction', () => {
    const { intitule, porteur, echeance, statut } = creation;
    expect(accepter(creation, { intitule, porteur, echeance, statut }).corrigee).toBe(false);
  });

  test('dans une mise à jour, un champ vidé veut dire « inchangé »', () => {
    expect(trouver(accepter(miseAJour, { echeance: '', porteur: 'L. Petit' }))).toMatchObject({
      echeance: '2027-01-15', porteur: 'L. Petit',
    });
    attendreRefus(accepter(miseAJour, { echeance: '' }), MOTIFS.sansChangement);
  });

  test('type, id, opération et source ne se corrigent pas', () => {
    const resultat = accepter(creation, { type: 'risque', id: 'ACT-1', operation: 'clore', source: 'x' });
    expect(trouver(resultat)).toMatchObject({ id: 'ACT-5', type: 'action', source: 'IA validée' });
  });

  test('les limites du contrat restent vraies', () => {
    attendreRefus(accepter(creation, { statut: 'clos' }), MOTIFS.creationClose);
    attendreRefus(accepter(creation, { intitule: ' ' }), MOTIFS.obligatoire('intitule'));
    attendreRefus(accepter(creation, { echeance: '2027-02-30' }), MOTIFS.date);
    attendreRefus(accepter(miseAJour, { statut: 'clos' }), MOTIFS.statut);
  });
});

describe('nouvelle vérification au moment d’accepter', () => {
  test('élément clos ou disparu entre-temps', () => {
    const clos = [element('ACT-1', 'action', { statut: 'clos' })];
    attendreRefus(accepter(miseAJour, {}, clos), MOTIFS.dejaClos('ACT-1'), clos);
    const aucun = [];
    attendreRefus(accepter(cloture, {}, aucun), MOTIFS.idInconnu('ACT-1'), aucun);
  });

  test('le registre et la proposition reçus ne sont jamais modifiés', () => {
    const copie = structuredClone({ registre, creation, miseAJour });
    accepter(creation, { intitule: 'Autre' });
    accepter(miseAJour);
    expect({ registre, creation, miseAJour }).toEqual(copie);
  });
});
