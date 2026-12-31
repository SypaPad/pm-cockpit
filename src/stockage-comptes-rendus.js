// Lecture et écriture des comptes rendus dans le localStorage, sous leur propre clé :
// les projets, les registres et les réglages ne sont jamais lus ni réécrits ici.
import { estVraieDate, motifDeForme } from './verifier-reponse.js';

export const CLE = 'pm-cockpit.comptes-rendus';

// comptesRendus = { [id du projet]: [compte rendu, …] }
export function enregistrerComptesRendus(comptesRendus) {
  localStorage.setItem(CLE, JSON.stringify(comptesRendus));
}

// Un contenu absent ou corrompu donne {} ; un compte rendu illisible est écarté seul, sans message.
export function chargerComptesRendus() {
  let donnees;
  try {
    donnees = JSON.parse(localStorage.getItem(CLE));
  } catch {
    return {};
  }
  if (!estObjet(donnees)) return {};

  const comptesRendus = {};
  for (const [idProjet, liste] of Object.entries(donnees)) {
    if (Array.isArray(liste)) comptesRendus[idProjet] = liste.filter(estCompteRenduLisible);
  }
  return comptesRendus;
}

function estObjet(valeur) {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

export function estCompteRenduLisible(compteRendu) {
  if (!estObjet(compteRendu)) return false;
  const { id, date, texte, propositions } = compteRendu;
  return (
    typeof id === 'string' && /^CR-\d+$/.test(id) &&
    typeof date === 'string' && estVraieDate(date) &&
    typeof texte === 'string' &&
    Array.isArray(propositions) && propositions.every(estEntreeLisible)
  );
}

// Une proposition refusée peut avoir n'importe quelle forme ; les autres doivent respecter le contrat.
function estEntreeLisible(entree) {
  if (!estObjet(entree)) return false;
  if (entree.sort === 'refusee') return typeof entree.motif === 'string';
  if (motifDeForme(entree.proposition) !== null) return false;
  if (entree.sort === 'acceptee') return typeof entree.idElement === 'string' && typeof entree.corrigee === 'boolean';
  return entree.sort === 'en-attente' || entree.sort === 'rejetee';
}
