// Règles métier du registre RAID d'un projet (Actions, Risques, Problèmes, Décisions),
// sans aucun accès à la page ni au stockage : chaque fonction reçoit la liste des éléments
// d'un projet et renvoie une nouvelle liste (l'ancienne n'est jamais modifiée).
// Un élément : { id, type, intitule, porteur, echeance, statut, source, historique },
// echeance au format AAAA-MM-JJ ou null ; historique = [{ date: 'AAAA-MM-JJ', texte }].
// Il n'y a pas de suppression d'un élément : on le clôt, et le registre en garde la trace.
import { dateDuJour, formaterDate } from './projets.js';

export const TYPES = ['action', 'risque', 'probleme', 'decision'];
export const PREFIXES = { action: 'ACT', risque: 'RSK', probleme: 'PB', decision: 'DEC' };
export const LIBELLES_TYPE = { action: 'Action', risque: 'Risque', probleme: 'Problème', decision: 'Décision' };

// La même liste pour les quatre types (pour une décision : Ouvert = à prendre, Clos = prise).
export const STATUTS = ['ouvert', 'en-cours', 'clos'];
export const LIBELLES_STATUT = { ouvert: 'Ouvert', 'en-cours': 'En cours', clos: 'Clos' };

export const SOURCE_MANUELLE = 'saisie manuelle';

// Seuils de criticité d'un risque (probabilité × impact) : le seul endroit où ils sont écrits.
// Haute à partir de 15, Moyenne à partir de 8, Basse en dessous.
export const SEUILS_CRITICITE = { haute: 15, moyenne: 8 };

const OBLIGATOIRES = { type: 'Type', intitule: 'Intitulé' };
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Id du prochain élément de ce type : préfixe du type + (plus grand numéro existant de ce type + 1).
// On part du plus grand numéro plutôt que du nombre d'éléments : ainsi, un id n'est jamais donné deux fois.
export function prochainId(elements, type) {
  const prefixe = PREFIXES[type];
  const numeros = elements
    .filter((element) => element.type === type)
    .map((element) => Number(element.id.slice(prefixe.length + 1)));
  return `${prefixe}-${Math.max(0, ...numeros) + 1}`;
}

// Criticité d'un risque, calculée à chaque affichage et jamais enregistrée.
// Un risque saisi avant l'évaluation (sans probabilité ni impact) est « Non évaluée ».
// Une action, un problème ou une décision n'a pas de criticité : null.
export function criticite(element) {
  if (element.type !== 'risque') return null;
  if (element.probabilite == null || element.impact == null) return 'Non évaluée';

  const produit = element.probabilite * element.impact;
  if (produit >= SEUILS_CRITICITE.haute) return 'Haute';
  if (produit >= SEUILS_CRITICITE.moyenne) return 'Moyenne';
  return 'Basse';
}

// Renvoie la liste des messages d'erreur ; une liste vide veut dire que l'élément est valide.
export function validerElement(element) {
  const erreurs = [];

  const manquants = Object.keys(OBLIGATOIRES).filter((champ) => !String(element[champ] ?? '').trim());
  if (manquants.length > 0) {
    erreurs.push(`Champs obligatoires à remplir : ${manquants.map((champ) => OBLIGATOIRES[champ]).join(', ')}.`);
  }

  if (element.type && !TYPES.includes(element.type)) {
    erreurs.push(`Type invalide : choisir parmi ${TYPES.map((type) => LIBELLES_TYPE[type]).join(', ')}.`);
  }

  if (element.echeance !== null && !DATE_ISO.test(element.echeance)) {
    erreurs.push('Échéance invalide : format attendu AAAA-MM-JJ.');
  }

  if (!STATUTS.includes(element.statut)) {
    erreurs.push(`Statut invalide : choisir parmi ${STATUTS.map((statut) => LIBELLES_STATUT[statut]).join(', ')}.`);
  }

  return erreurs;
}

// Met les champs modifiables reçus (d'un formulaire, par exemple) dans la forme d'un élément.
function normaliser(donnees) {
  return {
    intitule: String(donnees.intitule ?? '').trim(),
    porteur: String(donnees.porteur ?? '').trim(),
    echeance: donnees.echeance ? donnees.echeance : null,
    statut: donnees.statut,
  };
}

// Renvoie { elements, erreurs } : en cas d'erreur, la liste est rendue telle quelle.
// Un élément est toujours créé au statut Ouvert, quel que soit le statut reçu.
export function ajouterElement(elements, donnees, aujourdHui = dateDuJour()) {
  const element = { type: donnees.type ?? '', ...normaliser({ ...donnees, statut: 'ouvert' }) };
  const erreurs = validerElement(element);
  if (erreurs.length > 0) return { elements, erreurs };

  const nouveau = {
    id: prochainId(elements, element.type),
    ...element,
    source: SOURCE_MANUELLE,
    historique: [{ date: aujourdHui, texte: 'créé' }],
  };
  return { elements: [...elements, nouveau], erreurs: [] };
}

// Modifie l'intitulé, le porteur, l'échéance et le statut ; l'id, le type, la source et l'historique
// passés dans les changements sont ignorés. Chaque champ changé ajoute une ligne datée à l'historique.
export function modifierElement(elements, id, changements, aujourdHui = dateDuJour()) {
  const ancien = elements.find((element) => element.id === id);
  if (!ancien) return { elements, erreurs: ['Élément introuvable.'] };

  const { id: _id, type: _type, source: _source, historique: _historique, ...modifiables } = changements;
  const element = { ...ancien, ...normaliser({ ...ancien, ...modifiables }) };
  const erreurs = validerElement(element);
  if (erreurs.length > 0) return { elements, erreurs };

  const lignes = lignesHistorique(ancien, element);
  if (lignes.length === 0) return { elements, erreurs: [] };

  element.historique = [...ancien.historique, ...lignes.map((texte) => ({ date: aujourdHui, texte }))];
  return { elements: elements.map((e) => (e.id === id ? element : e)), erreurs: [] };
}

// Textes des lignes d'historique pour ce qui a changé entre deux versions d'un élément.
function lignesHistorique(ancien, nouveau) {
  const lignes = [];
  if (nouveau.intitule !== ancien.intitule) lignes.push('intitulé modifié');
  if (nouveau.porteur !== ancien.porteur) lignes.push('porteur modifié');
  if (nouveau.echeance !== ancien.echeance) lignes.push('échéance modifiée');
  if (nouveau.statut !== ancien.statut) {
    lignes.push(nouveau.statut === 'clos' ? 'clos' : `statut ${LIBELLES_STATUT[nouveau.statut]}`);
  }
  return lignes;
}

// Bouton « Clore » : passe l'élément au statut Clos ; il reste dans le registre.
export function clore(elements, id, aujourdHui = dateDuJour()) {
  return modifierElement(elements, id, { statut: 'clos' }, aujourdHui);
}

// { date: '2026-12-21', texte: 'créé' } → '21/12/2026 : créé'
export function texteHistorique(ligne) {
  return `${formaterDate(ligne.date)} : ${ligne.texte}`;
}

// Les registres de tous les projets : { [id du projet]: [élément, …] }.
// Un projet absent de l'objet (créé avant le registre RAID, par exemple) a un registre vide.
// Object.hasOwn ignore les propriétés que tout objet hérite de JavaScript (« constructor »…).
export function registreDuProjet(registres, idProjet) {
  return Object.hasOwn(registres, idProjet) ? registres[idProjet] : [];
}

export function remplacerRegistre(registres, idProjet, elements) {
  return { ...registres, [idProjet]: elements };
}

// « Décomposition » : on sort la clé du projet, et « reste » reçoit toutes les autres.
export function supprimerRegistre(registres, idProjet) {
  const { [idProjet]: _supprime, ...reste } = registres;
  return reste;
}

// Filtres de l'affichage du registre : ils ne changent que ce qu'on montre, jamais le registre enregistré.
// Les filtres se cumulent ; une valeur vide ('') veut dire « Tous ».
// Un élément sans porteur n'apparaît donc qu'avec le filtre porteur sur « Tous ».
export function filtrerElements(elements, { type = '', porteur = '', statut = '' } = {}) {
  return elements.filter(
    (element) =>
      (!type || element.type === type) && (!porteur || element.porteur === porteur) && (!statut || element.statut === statut),
  );
}

// Porteurs présents, sans doublon ni porteur vide, dans l'ordre alphabétique (« É » rangé avec les « E »).
export function listePorteurs(elements) {
  const porteurs = elements.map((element) => element.porteur).filter(Boolean);
  return [...new Set(porteurs)].sort((a, b) => a.localeCompare(b, 'fr'));
}
