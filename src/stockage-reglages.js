// Lecture et écriture des réglages (clé API et modèle) dans le localStorage, sous leur propre clé
// de stockage : la clé API n'est jamais mêlée aux projets ni aux registres.
// La clé API est un secret : ne jamais l'écrire dans la console ni dans un message d'erreur.
const CLE_STOCKAGE = 'pm-cockpit.reglages';

// Modèles proposés : le seul endroit où ils sont écrits.
export const MODELES = [
  { id: 'claude-haiku-5-5', libelle: 'Haiku 5.5' },
  { id: 'claude-sonnet-5-6', libelle: 'Sonnet 5.6' },
];
export const MODELE_PAR_DEFAUT = MODELES[0].id;

export const MESSAGE_CLE_VIDE = 'Clé API vide : coller la clé avant de l’enregistrer.';

// Renvoie { cle, modele } ; cle = null si elle est absente ou illisible.
// Un contenu corrompu ou un modèle inconnu redonne les valeurs par défaut, sans bloquer l'application.
export function chargerReglages() {
  let donnees;
  try {
    donnees = JSON.parse(localStorage.getItem(CLE_STOCKAGE));
  } catch {
    donnees = null;
  }
  const cle = typeof donnees?.cle === 'string' ? donnees.cle.trim() : '';
  const modeleConnu = MODELES.some((modele) => modele.id === donnees?.modele);
  return { cle: cle || null, modele: modeleConnu ? donnees.modele : MODELE_PAR_DEFAUT };
}

// Renvoie la liste des messages d'erreur ; une liste vide veut dire que la clé est enregistrée.
export function enregistrerCle(saisie) {
  const cle = saisie.trim();
  if (cle === '') return [MESSAGE_CLE_VIDE];
  ecrire({ ...chargerReglages(), cle });
  return [];
}

export function effacerCle() {
  ecrire({ ...chargerReglages(), cle: null });
}

export function enregistrerModele(modele) {
  ecrire({ ...chargerReglages(), modele });
}

function ecrire(reglages) {
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(reglages));
}
