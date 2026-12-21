// Tri et filtres de la liste affichée, sans aucun accès à la page ni au stockage.
// Ces fonctions ne changent que ce qu'on montre : la liste enregistrée garde son ordre d'ajout.
import { METEOS } from './projets.js';

export const TRIS = ['meteo', 'fin'];
export const LIBELLES_TRI = { meteo: 'Météo (rouge d’abord)', fin: 'Date de fin (la plus proche d’abord)' };
export const TRI_PAR_DEFAUT = 'meteo';

// METEOS va du vert au rouge : on l'inverse pour mettre les projets à problème en haut.
const RANG_METEO = Object.fromEntries([...METEOS].reverse().map((meteo, rang) => [meteo, rang]));

// Une « fonction de comparaison » reçoit deux projets et renvoie un nombre :
// négatif = a avant b, positif = b avant a, 0 = égalité (l'ordre d'ajout est alors conservé).
const COMPARAISONS = {
  meteo: (a, b) => RANG_METEO[a.meteo] - RANG_METEO[b.meteo],
  // Les dates AAAA-MM-JJ se comparent comme du texte ; sans date de fin, le projet va en bas.
  fin: (a, b) => {
    if (a.fin === b.fin) return 0;
    if (!a.fin) return 1;
    if (!b.fin) return -1;
    return a.fin < b.fin ? -1 : 1;
  },
};

// Renvoie une nouvelle liste triée ; sort() modifierait la liste d'origine, d'où la copie [...projets].
// Un critère inconnu revient au tri par défaut.
export function trierProjets(projets, critere = TRI_PAR_DEFAUT) {
  const comparer = COMPARAISONS[critere] ?? COMPARAISONS[TRI_PAR_DEFAUT];
  return [...projets].sort(comparer);
}

// Les filtres se cumulent ; une valeur vide ('') veut dire « tous ».
export function filtrerProjets(projets, { meteo = '', pm = '' } = {}) {
  return projets.filter((projet) => (!meteo || projet.meteo === meteo) && (!pm || projet.pm === pm));
}

// Noms des PM présents, sans doublon, dans l'ordre alphabétique (localeCompare range « É » avec les « E »).
export function listePms(projets) {
  return [...new Set(projets.map((projet) => projet.pm))].sort((a, b) => a.localeCompare(b, 'fr'));
}
