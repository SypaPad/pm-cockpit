// Lecture et écriture des projets dans le localStorage du navigateur
// (un petit espace de stockage propre au site, qui survit au rechargement de la page).
import { validerProjet } from './projets.js';

export const CLE = 'pm-cockpit.projets';
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function enregistrer(projets) {
  localStorage.setItem(CLE, JSON.stringify(projets));
}

// Renvoie { projets, ecartes } : ecartes = nombre de projets illisibles mis de côté.
// Un contenu absent, corrompu ou qui n'est pas une liste donne une liste vide.
// Dans une liste, chaque projet illisible est écarté seul : les autres sont gardés.
export function charger() {
  let donnees;
  try {
    donnees = JSON.parse(localStorage.getItem(CLE));
  } catch {
    return { projets: [], ecartes: 0 };
  }
  if (!Array.isArray(donnees)) return { projets: [], ecartes: 0 };

  const projets = donnees.filter(estProjetLisible);
  return { projets, ecartes: donnees.length - projets.length };
}

// Contrôle strict : rien n'est corrigé en silence, un projet douteux est écarté.
export function estProjetLisible(projet) {
  if (typeof projet !== 'object' || projet === null || Array.isArray(projet)) return false;
  if (typeof projet.id !== 'string' || projet.id === '') return false;
  if (typeof projet.titre !== 'string' || typeof projet.pm !== 'string') return false;
  if (typeof projet.debut !== 'string' || !DATE_ISO.test(projet.debut)) return false;
  if (projet.fin !== null && !(typeof projet.fin === 'string' && DATE_ISO.test(projet.fin))) return false;

  // Mêmes règles qu'à la saisie : champs obligatoires, fin ≥ début, météo connue.
  return validerProjet({ ...projet, titre: projet.titre.trim(), pm: projet.pm.trim() }).length === 0;
}
