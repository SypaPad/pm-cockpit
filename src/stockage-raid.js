// Lecture et écriture des registres RAID dans le localStorage, sous leur propre clé :
// la clé des projets (pm-cockpit.projets) n'est jamais lue ni réécrite ici, donc les projets
// enregistrés avant le registre RAID restent tels quels, avec un registre vide.
import { PREFIXES, validerElement } from './raid.js';

export const CLE = 'pm-cockpit.raid';
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

// registres = { [id du projet]: [élément, …] }
export function enregistrerRegistres(registres) {
  localStorage.setItem(CLE, JSON.stringify(registres));
}

// Un contenu absent, corrompu ou qui n'est pas un objet donne {} (aucun registre).
// Un registre qui n'est pas une liste, ou un élément illisible, est écarté seul, sans message.
export function chargerRegistres() {
  let donnees;
  try {
    donnees = JSON.parse(localStorage.getItem(CLE));
  } catch {
    return {};
  }
  if (!estObjet(donnees)) return {};

  const registres = {};
  for (const [idProjet, elements] of Object.entries(donnees)) {
    if (Array.isArray(elements)) registres[idProjet] = elements.filter(estElementLisible);
  }
  return registres;
}

function estObjet(valeur) {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

// Contrôle strict : rien n'est corrigé en silence, un élément douteux est écarté.
export function estElementLisible(element) {
  if (!estObjet(element)) return false;
  if (typeof element.intitule !== 'string' || typeof element.porteur !== 'string') return false;
  if (typeof element.source !== 'string' || element.source === '') return false;
  if (element.echeance === undefined) return false;

  // L'id doit commencer par le préfixe de son type : ACT-1 pour une action, RSK-1 pour un risque…
  const prefixe = PREFIXES[element.type];
  if (!prefixe || typeof element.id !== 'string' || !new RegExp(`^${prefixe}-\\d+$`).test(element.id)) return false;

  if (!Array.isArray(element.historique) || !element.historique.every(estLigneLisible)) return false;

  // Mêmes règles qu'à la saisie : type et intitulé obligatoires, échéance et statut valides.
  return validerElement(element).length === 0;
}

function estLigneLisible(ligne) {
  return estObjet(ligne) && typeof ligne.date === 'string' && DATE_ISO.test(ligne.date) && typeof ligne.texte === 'string';
}
