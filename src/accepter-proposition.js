// Écriture d'une proposition de l'IA dans le registre, après accord de l'utilisateur.
// Fonction pure : ni page, ni stockage ; le registre et la proposition reçus ne sont jamais modifiés.
import { dateDuJour } from './projets.js';
import { ajouterElement, clore, modifierElement, SOURCE_IA } from './raid.js';
import { motifDeRefus } from './verifier-reponse.js';

// Le type, l'id et l'opération n'y sont pas : ils ne se corrigent pas.
export const CHAMPS_CORRIGIBLES = ['intitule', 'porteur', 'echeance', 'statut'];

// corrections : valeurs saisies par l'utilisateur ; un champ absent garde la valeur de l'IA, un champ vidé
// devient null (création : absent ; mise à jour : inchangé). probabilite et impact : pour un nouveau risque.
// Renvoie { elements, id, corrigee, erreurs } ; en cas d'erreur, le registre est rendu tel quel et id = null.
export function accepterProposition(elements, proposition, corrections = {}, aujourdHui = dateDuJour()) {
  const refus = (erreurs) => ({ elements, id: null, corrigee: false, erreurs });

  const finale = { ...proposition };
  for (const champ of CHAMPS_CORRIGIBLES) {
    if (Object.hasOwn(corrections, champ)) finale[champ] = String(corrections[champ] ?? '').trim() || null;
  }

  // Même contrôle qu'à la réception : l'élément visé a pu changer, et une correction peut sortir du contrat.
  const motif = motifDeRefus(finale, elements);
  if (motif) return refus([motif]);

  const resultat = ecrire(elements, finale, corrections, aujourdHui);
  if (resultat.erreurs.length > 0) return refus(resultat.erreurs);
  const corrigee = CHAMPS_CORRIGIBLES.some((champ) => finale[champ] !== proposition[champ]);
  return { ...resultat, corrigee };
}

function ecrire(elements, proposition, { probabilite, impact }, aujourdHui) {
  const { operation, id, type, intitule, porteur, echeance, statut } = proposition;
  if (operation === 'clore') return { ...clore(elements, id, aujourdHui), id };

  if (operation === 'mettre_a_jour') {
    // null veut dire « inchangé » : seuls les champs remplis sont transmis.
    const remplis = CHAMPS_CORRIGIBLES.filter((champ) => proposition[champ] !== null);
    const changements = Object.fromEntries(remplis.map((champ) => [champ, proposition[champ]]));
    return { ...modifierElement(elements, id, changements, aujourdHui), id };
  }

  const creation = ajouterElement(elements, { type, intitule, porteur, echeance, probabilite, impact }, aujourdHui, SOURCE_IA);
  if (creation.erreurs.length > 0) return creation;
  const nouveau = creation.elements.at(-1).id;
  // Une décision déjà prise : créée, puis close, pour garder les deux lignes d'historique.
  if (statut === 'clos') return { ...clore(creation.elements, nouveau, aujourdHui), id: nouveau };
  return { ...creation, id: nouveau };
}
