// Remplace toutes les données enregistrées par celles d'une sauvegarde. Les réglages (clé API, modèle)
// ont leur propre entrée dans le localStorage : ils ne sont ni lus ni écrits ici.
import { CLE as CLE_PROJETS } from './stockage.js';
import { CLE as CLE_COMPTES_RENDUS } from './stockage-comptes-rendus.js';
import { CLE as CLE_REGISTRES } from './stockage-raid.js';

// Tout ou rien : si une écriture échoue, celles déjà faites sont annulées, puis l'erreur est relancée.
export function remplacerTout({ projets, registres, comptesRendus }) {
  const ecritures = [
    [CLE_PROJETS, projets],
    [CLE_REGISTRES, registres],
    [CLE_COMPTES_RENDUS, comptesRendus],
  ];
  const faites = []; // [clé, ancien texte], la dernière d'abord
  try {
    for (const [cle, valeur] of ecritures) {
      const ancien = localStorage.getItem(cle);
      localStorage.setItem(cle, JSON.stringify(valeur)); // en cas d'échec, l'ancien texte reste en place
      faites.unshift([cle, ancien]);
    }
  } catch (erreur) {
    // En sens inverse : on repasse par des états qui tenaient déjà dans le stockage.
    for (const [cle, ancien] of faites) {
      if (ancien === null) localStorage.removeItem(cle);
      else localStorage.setItem(cle, ancien);
    }
    throw erreur;
  }
}
