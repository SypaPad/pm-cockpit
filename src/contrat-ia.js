// Contrat de la réponse de l'IA (issue #18) : le seul endroit où sa forme est écrite.
// SCHEMA_REPONSE est envoyé à l'API pour guider le modèle ; CHAMPS_PAR_OPERATION et STATUTS_PERMIS
// servent au contrôle de la réponse (verifier-reponse.js), qui ne fait jamais confiance au schéma seul.
import { TYPES } from './raid.js';

// Ce que chaque opération attend dans chaque champ :
// - 'obligatoire' : un texte non vide ;
// - 'facultatif' : un texte, ou null (création : absent ; mise à jour : inchangé, jamais « à effacer ») ;
// - 'null' : toujours null.
export const CHAMPS_PAR_OPERATION = {
  creer: {
    id: 'null',
    type: 'obligatoire',
    extrait: 'obligatoire',
    intitule: 'obligatoire',
    porteur: 'facultatif',
    echeance: 'facultatif',
    statut: 'obligatoire',
  },
  mettre_a_jour: {
    id: 'obligatoire',
    type: 'null',
    extrait: 'obligatoire',
    intitule: 'facultatif',
    porteur: 'facultatif',
    echeance: 'facultatif',
    statut: 'facultatif',
  },
  clore: {
    id: 'obligatoire',
    type: 'null',
    extrait: 'obligatoire',
    intitule: 'null',
    porteur: 'null',
    echeance: 'null',
    statut: 'null',
  },
};
export const OPERATIONS = Object.keys(CHAMPS_PAR_OPERATION);

// À la création, « clos » n'est permis que pour une décision déjà prise (voir verifier-reponse.js).
export const STATUTS_PERMIS = { creer: ['ouvert', 'clos'], mettre_a_jour: ['en-cours'], clore: [] };

const ouNull = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const texteOuNull = { type: ['string', 'null'] };

// L'ordre compte : le modèle écrit les champs dans cet ordre. L'extrait vient tôt, et un champ court
// est en dernier : la documentation signale qu'un long texte final peut arrêter la liste trop tôt.
const PROPRIETES = {
  operation: { type: 'string', enum: OPERATIONS },
  id: texteOuNull,
  type: ouNull({ type: 'string', enum: TYPES }),
  extrait: { type: 'string' },
  intitule: texteOuNull,
  porteur: texteOuNull,
  echeance: ouNull({ type: 'string', format: 'date' }),
  statut: ouNull({ type: 'string', enum: [...new Set(Object.values(STATUTS_PERMIS).flat())] }),
};
export const CHAMPS = Object.keys(PROPRIETES);

export const SCHEMA_REPONSE = {
  type: 'object',
  properties: {
    propositions: {
      type: 'array',
      items: { type: 'object', properties: PROPRIETES, required: CHAMPS, additionalProperties: false },
    },
  },
  required: ['propositions'],
  additionalProperties: false,
};
