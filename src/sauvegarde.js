// Sauvegarde des données dans un fichier : construction de l'export et contrôle d'un fichier importé.
// Fonctions pures : ni page, ni stockage. La clé API et le modèle ne passent jamais par ici.
// Au chargement de la page, une donnée illisible est écartée seule ; à l'import, elle fait refuser le
// fichier entier : sinon, des données seraient perdues sans que l'utilisateur le sache.
import { estProjetLisible } from './stockage.js';
import { estCompteRenduLisible } from './stockage-comptes-rendus.js';
import { estElementLisible } from './stockage-raid.js';

// À augmenter si la forme du fichier change : un fichier d'un autre format est refusé.
export const FORMAT = 1;

export const MESSAGES_IMPORT = {
  pasJson: 'Ce fichier est illisible (JSON attendu).',
  format: 'Ce fichier n’est pas une sauvegarde PM Cockpit, ou vient d’une version inconnue.',
  partie: (nom) => `Sauvegarde incomplète ou abîmée : la partie « ${nom} » est absente ou illisible.`,
  projet: (numero) => `Le projet n° ${numero} du fichier est mal formé.`,
  element: (numero, titre) => `L’élément n° ${numero} du registre du projet « ${titre} » est mal formé.`,
  compteRendu: (numero, titre) => `Le compte rendu n° ${numero} du projet « ${titre} » est mal formé.`,
  double: (id) => `L’identifiant ${id} est présent deux fois.`,
  orphelin: 'Le fichier contient des données d’un projet qui n’y figure pas.',
};

// Les trois parties sont nommées une à une : rien d'autre ne peut se glisser dans le fichier.
export function construireExport({ projets, registres, comptesRendus }, date) {
  const ids = new Set(projets.map((projet) => projet.id));
  // Un projet supprimé peut laisser un registre orphelin dans le stockage (voir application.js).
  const sansOrphelins = (partie) => Object.fromEntries(Object.entries(partie).filter(([idProjet]) => ids.has(idProjet)));
  return {
    format: FORMAT,
    exporteLe: date,
    projets,
    registres: sansOrphelins(registres),
    comptesRendus: sansOrphelins(comptesRendus),
  };
}

// texte : le contenu du fichier choisi. Renvoie { donnees, erreur } : l'un des deux est null.
export function lireSauvegarde(texte) {
  let fichier;
  try {
    fichier = JSON.parse(texte);
  } catch {
    return { donnees: null, erreur: MESSAGES_IMPORT.pasJson };
  }
  const erreur = trouverErreur(fichier);
  if (erreur) return { donnees: null, erreur };
  const { projets, registres, comptesRendus } = fichier;
  return { donnees: { projets, registres, comptesRendus }, erreur: null };
}

// Pour le résumé affiché avant d'écraser.
export function compter({ projets, registres, comptesRendus }) {
  const total = (partie) => Object.values(partie).reduce((somme, liste) => somme + liste.length, 0);
  return { projets: projets.length, elements: total(registres), comptesRendus: total(comptesRendus) };
}

function trouverErreur(fichier) {
  if (!estObjet(fichier) || fichier.format !== FORMAT) return MESSAGES_IMPORT.format;
  const { projets, registres, comptesRendus } = fichier;

  if (!Array.isArray(projets)) return MESSAGES_IMPORT.partie('projets');
  if (!estObjetDeListes(registres)) return MESSAGES_IMPORT.partie('registres');
  if (!estObjetDeListes(comptesRendus)) return MESSAGES_IMPORT.partie('comptesRendus');

  // « __proto__ » a un sens spécial en JavaScript : il ne peut pas servir de clé pour ranger un registre.
  const mauvaisProjet = projets.findIndex((projet) => !estProjetLisible(projet) || projet.id === '__proto__');
  if (mauvaisProjet !== -1) return MESSAGES_IMPORT.projet(mauvaisProjet + 1);

  const titres = new Map(projets.map((projet) => [projet.id, projet.titre]));
  return (
    trouverDouble(projets) ??
    erreurDansPartie(registres, titres, estElementLisible, MESSAGES_IMPORT.element) ??
    erreurDansPartie(comptesRendus, titres, estCompteRenduLisible, MESSAGES_IMPORT.compteRendu)
  );
}

// partie = { [id du projet]: liste } ; estLisible : la règle de forme utilisée aussi au chargement.
function erreurDansPartie(partie, titres, estLisible, messageMalForme) {
  for (const [idProjet, liste] of Object.entries(partie)) {
    if (!titres.has(idProjet)) return MESSAGES_IMPORT.orphelin;
    const position = liste.findIndex((entree) => !estLisible(entree));
    if (position !== -1) return messageMalForme(position + 1, titres.get(idProjet));
    const double = trouverDouble(liste);
    if (double) return double;
  }
  return null;
}

function trouverDouble(liste) {
  const vus = new Set();
  for (const { id } of liste) {
    if (vus.has(id)) return MESSAGES_IMPORT.double(id);
    vus.add(id);
  }
  return null;
}

function estObjet(valeur) {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

function estObjetDeListes(valeur) {
  return estObjet(valeur) && Object.values(valeur).every(Array.isArray);
}
