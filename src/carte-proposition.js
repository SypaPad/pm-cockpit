// Une proposition de l'IA à l'écran : ses valeurs, son extrait, et de quoi l'accepter, la corriger ou la rejeter.
// La carte ne décide rien : elle prévient l'application, qui renvoie les messages d'erreur éventuels.
// Tout le texte est posé avec textContent : du HTML dans une réponse de l'IA reste du texte.
import { STATUTS_PERMIS } from './contrat-ia.js';
import { formaterDate } from './projets.js';
import { LIBELLES_STATUT, LIBELLES_TYPE, NOTES } from './raid.js';

const LIBELLES = { intitule: 'Intitulé', porteur: 'Porteur', echeance: 'Échéance', statut: 'Statut' };

// cle : texte unique dans la page, pour relier chaque champ à son étiquette.
// onAccepter(corrections) et onRejeter() renvoient la liste des messages d'erreur (vide = c'est fait).
export function creerCarteProposition({ cle, proposition, onAccepter, onRejeter }) {
  const { operation, type } = proposition;
  const carte = element('li', 'proposition');
  carte.tabIndex = -1; // peut recevoir le focus quand ses boutons disparaissent
  const infos = element('div', 'proposition-infos');
  const traitement = element('div', 'proposition-traitement');
  carte.append(infos, traitement);

  const correction = operation === 'clore' ? null : creerCorrection(cle, proposition);
  const evaluation = operation === 'creer' && type === 'risque' ? creerEvaluation(cle) : null;
  const erreurs = element('div', 'erreurs-proposition');
  erreurs.setAttribute('role', 'alert');

  const nom = proposition.intitule ?? proposition.id;
  const boutonAccepter = bouton('Accepter', 'bouton-accepter', nom);
  const boutonCorriger = bouton('Corriger', 'bouton-corriger', nom);
  const boutonRejeter = bouton('Rejeter', 'bouton-rejeter', nom);
  const actions = element('div', 'actions');
  actions.append(boutonAccepter, ...(correction ? [boutonCorriger] : []), boutonRejeter);
  traitement.append(...[correction?.element, evaluation?.element, erreurs, actions].filter(Boolean));

  boutonAccepter.addEventListener('click', () => {
    const corrections = correction && !correction.element.hidden ? correction.lire() : {};
    traiter(() => onAccepter({ ...corrections, ...evaluation?.lire() }));
  });
  boutonRejeter.addEventListener('click', () => traiter(onRejeter));
  boutonCorriger.addEventListener('click', () => {
    const ouvrir = correction.element.hidden;
    correction.remplir(); // à l'ouverture comme à l'annulation, on repart des valeurs de l'IA
    correction.element.hidden = !ouvrir;
    boutonCorriger.textContent = ouvrir ? 'Annuler la correction' : 'Corriger';
    boutonCorriger.setAttribute('aria-label', `${boutonCorriger.textContent} : ${nom}`);
    afficherErreurs([]);
    if (ouvrir) correction.placerFocus();
  });

  function traiter(action) {
    const messages = action();
    afficherErreurs(messages);
    if (messages.length === 0) carte.focus();
  }

  function afficherErreurs(messages) {
    erreurs.replaceChildren(...messages.map((message) => element('p', '', message)));
  }

  return {
    element: carte,

    // Met à jour le texte sans toucher à une correction en cours.
    afficher(entree, elements) {
      const enAttente = entree.sort === 'en-attente';
      const vise = elements.find((candidat) => candidat.id === proposition.id);
      infos.replaceChildren(...lignes(proposition, vise, enAttente));
      if (!enAttente) {
        infos.append(element('p', 'proposition-sort', texteSort(entree)));
        traitement.remove();
      }
    },
  };
}

function lignes(proposition, vise, enAttente) {
  const { operation, id, type, extrait } = proposition;
  const cible = vise ? `${id} · ${vise.intitule}` : id;
  const entetes = {
    creer: `Créer · ${LIBELLES_TYPE[type]}`,
    mettre_a_jour: `Mettre à jour ${cible}`,
    clore: `Clore ${cible}`,
  };
  // L'ancienne valeur n'a de sens que tant que la mise à jour n'est pas faite.
  const comparer = operation === 'mettre_a_jour' && enAttente && vise;

  const resultat = [element('p', 'proposition-entete', entetes[operation])];
  for (const [champ, libelle] of Object.entries(LIBELLES)) {
    if (proposition[champ] === null) continue;
    const ancien = comparer ? `${enTexte(champ, vise[champ])} → ` : '';
    resultat.push(element('p', '', `${libelle} : ${ancien}${enTexte(champ, proposition[champ])}`));
  }
  resultat.push(element('p', 'proposition-extrait', `« ${extrait} »`));
  return resultat;
}

function enTexte(champ, valeur) {
  if (!valeur) return '(vide)';
  if (champ === 'echeance') return formaterDate(valeur);
  if (champ === 'statut') return LIBELLES_STATUT[valeur];
  return valeur;
}

function texteSort({ sort, idElement, corrigee }) {
  if (sort === 'rejetee') return 'Rejetée';
  return `${corrigee ? 'Acceptée après correction' : 'Acceptée'} : ${idElement}`;
}

// Les champs que le contrat permet de changer, cachés tant qu'on ne clique pas sur « Corriger ».
function creerCorrection(cle, proposition) {
  const zone = element('div', 'proposition-correction');
  zone.hidden = true;
  const champs = { intitule: saisie('text'), porteur: saisie('text'), echeance: saisie('date') };
  const statuts = statutsPossibles(proposition);
  if (statuts.length > 1) champs.statut = liste(statuts);

  if (proposition.operation === 'mettre_a_jour') {
    zone.append(element('p', 'mention', 'Un champ vide reste inchangé dans le registre.'));
  }
  for (const [nom, champ] of Object.entries(champs)) zone.append(ligne(champ, nom, cle, LIBELLES[nom]));

  return {
    element: zone,
    lire: () => lireChamps(champs),
    remplir() {
      for (const [nom, champ] of Object.entries(champs)) champ.value = proposition[nom] ?? '';
    },
    placerFocus: () => champs.intitule.focus(),
  };
}

// Seule une décision peut être créée close ; une mise à jour peut seulement passer « En cours ».
function statutsPossibles({ operation, type }) {
  const permis = STATUTS_PERMIS[operation].filter((statut) => operation !== 'creer' || statut !== 'clos' || type === 'decision');
  const options = permis.map((statut) => [statut, LIBELLES_STATUT[statut]]);
  return operation === 'mettre_a_jour' ? [['', 'Inchangé'], ...options] : options;
}

// L'IA ne propose jamais d'évaluation : c'est à l'utilisateur de la donner pour un nouveau risque.
function creerEvaluation(cle) {
  const zone = element('div', 'proposition-evaluation');
  const notes = [['', '—'], ...NOTES.map((note) => [String(note), String(note)])];
  const champs = { probabilite: liste(notes), impact: liste(notes) };
  zone.append(
    ligne(champs.probabilite, 'probabilite', cle, 'Probabilité *'),
    ligne(champs.impact, 'impact', cle, 'Impact *'),
  );
  return { element: zone, lire: () => lireChamps(champs) };
}

function lireChamps(champs) {
  return Object.fromEntries(Object.entries(champs).map(([nom, champ]) => [nom, champ.value]));
}

function saisie(type) {
  const champ = document.createElement('input');
  champ.type = type;
  return champ;
}

function liste(options) {
  const select = document.createElement('select');
  for (const [valeur, libelle] of options) {
    const option = element('option', '', libelle);
    option.value = valeur;
    select.append(option);
  }
  return select;
}

function ligne(champ, nom, cle, libelle) {
  champ.name = nom;
  champ.id = `${cle}-${nom}`;
  const etiquette = element('label', '', libelle);
  etiquette.htmlFor = champ.id;
  const conteneur = element('div', 'champ-compte-rendu');
  conteneur.append(etiquette, champ);
  return conteneur;
}

// L'aria-label dit aux lecteurs d'écran quelle proposition est visée.
function bouton(libelle, classe, nom) {
  const b = element('button', classe, libelle);
  b.type = 'button';
  b.setAttribute('aria-label', `${libelle} : ${nom}`);
  return b;
}

function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  el.textContent = texte;
  return el;
}
